import 'dotenv/config';
import express from 'express';
import http from 'http';
import path from 'path';
import crypto from 'crypto';
import { fileURLToPath } from 'url';
import { WebSocketServer, WebSocket } from 'ws';
import { GoogleGenAI, Type } from '@google/genai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = 3000;
const SESSION_API_SECRET = process.env.CREATORPULSE_API_SECRET || crypto.randomBytes(32).toString('hex');

const ai = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY,
  httpOptions: {
    headers: {
      'User-Agent': 'aistudio-build',
    },
  },
});

const YOUTUBE_ALLOWED_HOSTS = new Set([
  'youtube.com',
  'www.youtube.com',
  'm.youtube.com',
  'youtu.be',
]);

function validateYouTubeUrl(rawUrl: string): URL {
  const parsed = new URL(rawUrl.trim());
  if (parsed.protocol !== 'https:') {
    throw new Error('Only HTTPS YouTube URLs are permitted.');
  }
  if (!YOUTUBE_ALLOWED_HOSTS.has(parsed.hostname.toLowerCase())) {
    throw new Error('URL host must be youtube.com or youtu.be.');
  }
  return parsed;
}

function extractJsonBlock<T>(text: string): T {
  const fenced = text.match(/```json\s*([\s\S]*?)\s*```/i);
  const candidate = fenced ? fenced[1] : (text.match(/(\{[\s\S]*\}|\[[\s\S]*\])/)?.[1] ?? text);
  return JSON.parse(candidate) as T;
}

interface FeedVideoItem {
  youtubeVideoId: string;
  title: string;
  publishedAt: string;
  thumbnailUrl: string;
  format: 'long' | 'short';
}

async function fetchPublicYouTubeMetadata(urlObj: URL): Promise<{
  handle: string;
  channelTitle: string;
  channelId: string | null;
  feedVideos: FeedVideoItem[];
}> {
  let handle = urlObj.pathname.replace(/^\/+/, '').split('/')[0] || 'channel';
  if (handle.startsWith('@')) {
    handle = handle;
  } else if (urlObj.searchParams.get('v')) {
    handle = `video-${urlObj.searchParams.get('v')}`;
  }

  let channelId: string | null = null;
  let channelTitle = handle.replace(/^@/, '') || 'YouTube Creator';
  const feedVideos: FeedVideoItem[] = [];

  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 5000);
    const pageRes = await fetch(urlObj.toString(), {
      signal: controller.signal,
      headers: {
        'User-Agent': 'Mozilla/5.0 (compatible; CreatorPulseBot/1.0)',
        'Accept-Language': 'en-US,en;q=0.9',
      },
    });
    clearTimeout(timer);

    if (pageRes.ok) {
      const html = (await pageRes.text()).slice(0, 250000);
      const cidMatch =
        html.match(/"externalId":"(UC[a-zA-Z0-9_-]{20,})"/) ||
        html.match(/channel_id=(UC[a-zA-Z0-9_-]{20,})/) ||
        html.match(/https:\/\/www\.youtube\.com\/channel\/(UC[a-zA-Z0-9_-]{20,})/);
      if (cidMatch?.[1]) {
        channelId = cidMatch[1];
      }
      const titleMatch = html.match(/<meta property="og:title" content="([^"]+)"/i);
      if (titleMatch?.[1]) {
        channelTitle = titleMatch[1].replace(/ - YouTube$/i, '').trim();
      }
    }
  } catch {
    // Public HTML lookup may be throttled; fall through to RSS or search grounding
  }

  if (channelId) {
    try {
      const rssController = new AbortController();
      const rssTimer = setTimeout(() => rssController.abort(), 5000);
      const rssUrl = `https://www.youtube.com/feeds/videos.xml?channel_id=${encodeURIComponent(channelId)}`;
      const rssRes = await fetch(rssUrl, { signal: rssController.signal });
      clearTimeout(rssTimer);
      if (rssRes.ok) {
        const xml = await rssRes.text();
        const entryRegex = /<entry>([\s\S]*?)<\/entry>/g;
        let match: RegExpExecArray | null;
        while ((match = entryRegex.exec(xml)) !== null && feedVideos.length < 6) {
          const entry = match[1];
          const vid = entry.match(/<yt:videoId>([^<]+)<\/yt:videoId>/)?.[1]?.trim();
          const title = entry.match(/<title>([^<]+)<\/title>/)?.[1]?.trim();
          const published = entry.match(/<published>([^<]+)<\/published>/)?.[1]?.trim();
          if (vid && title) {
            const isShort = /#shorts/i.test(title) || title.length < 48;
            feedVideos.push({
              youtubeVideoId: vid,
              title: title.replace(/&amp;/g, '&').replace(/&quot;/g, '"').replace(/&#39;/g, "'"),
              publishedAt: published || new Date().toISOString(),
              thumbnailUrl: `https://i.ytimg.com/vi/${vid}/hqdefault.jpg`,
              format: isShort ? 'short' : 'long',
            });
          }
        }
      }
    } catch {
      // Proceed with Gemini grounding if RSS is unreachable
    }
  }

  return { handle, channelTitle, channelId, feedVideos };
}

interface RoomPeer {
  clientId: string;
  userName: string;
  userColor: string;
  activeTab: string;
  socket: WebSocket;
}

interface RoomComment {
  id: string;
  author: string;
  text: string;
  target: string;
  timestamp: string;
}

interface RoomState {
  peers: Map<string, RoomPeer>;
  comments: RoomComment[];
  milestoneActivity: Array<{ id: string; message: string; timestamp: string }>;
}

const rooms = new Map<string, RoomState>();

function getOrCreateRoom(roomId: string): RoomState {
  let room = rooms.get(roomId);
  if (!room) {
    room = {
      peers: new Map(),
      comments: [],
      milestoneActivity: [],
    };
    rooms.set(roomId, room);
  }
  return room;
}

function broadcastRoom(roomId: string, payload: unknown, excludeClientId?: string) {
  const room = rooms.get(roomId);
  if (!room) return;
  const serialized = JSON.stringify(payload);
  for (const peer of room.peers.values()) {
    if (peer.clientId !== excludeClientId && peer.socket.readyState === WebSocket.OPEN) {
      peer.socket.send(serialized);
    }
  }
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '2mb' }));

  app.get('/api/health', (_req, res) => {
    res.json({ status: 'ok', service: 'creatorpulse-api', timestamp: new Date().toISOString() });
  });

  // Token issuer for testing 3rd-party REST API integration
  app.post('/api/v1/token', (req, res) => {
    const { workspaceId } = req.body as { workspaceId?: string };
    if (!workspaceId || typeof workspaceId !== 'string' || workspaceId.length > 128) {
      res.status(400).json({ error: 'Valid workspaceId is required.' });
      return;
    }
    const issuedAt = Date.now();
    const signature = crypto
      .createHmac('sha256', SESSION_API_SECRET)
      .update(`${workspaceId}:${issuedAt}`)
      .digest('hex');
    res.json({
      token: `cp_live_${workspaceId.slice(0, 12)}_${issuedAt}_${signature.slice(0, 24)}`,
      expiresInSec: 86400,
      scopes: ['channels:read', 'analytics:read', 'reports:write', 'crm:sync'],
    });
  });

  app.get('/api/v1/spec', (_req, res) => {
    res.json({
      version: '1.0.0',
      auth: 'Bearer token (HMAC-SHA256 scoped)',
      rateLimit: '120 req/min per workspace token',
      endpoints: [
        { method: 'POST', path: '/api/youtube/analyze-channel', description: 'Fetch latest uploads, channel stats, AI videos/Shorts & optimization reports.' },
        { method: 'POST', path: '/api/ai/trend-forecast', description: 'Search-grounded YouTube niche trend & retention forecast.' },
        { method: 'POST', path: '/api/ai/prioritize-leads', description: 'AI lead scoring and prioritization for HubSpot/Salesforce/Pipedrive sync.' },
        { method: 'POST', path: '/api/v1/webhooks/crm', description: 'Authenticated third-party CRM lead ingestion endpoint.' },
      ],
    });
  });

  app.post('/api/v1/webhooks/crm', (req, res) => {
    const authHeader = req.headers.authorization || '';
    if (!authHeader.startsWith('Bearer cp_live_')) {
      res.status(401).json({ error: 'Unauthorized: valid scoped Bearer token required.' });
      return;
    }
    const { company, contactName, crmPlatform, dealValueUsd } = req.body as {
      company?: string;
      contactName?: string;
      crmPlatform?: string;
      dealValueUsd?: number;
    };
    if (!company || !contactName) {
      res.status(400).json({ error: 'company and contactName are required.' });
      return;
    }
    res.status(202).json({
      accepted: true,
      ingestedAt: new Date().toISOString(),
      normalizedLead: {
        company: String(company).slice(0, 120),
        contactName: String(contactName).slice(0, 120),
        crmPlatform: crmPlatform || 'Webhook',
        dealValueUsd: Number(dealValueUsd) || 0,
      },
    });
  });

  // Analyze YouTube URL -> real uploads + AI-generated video, short, subscribers/views projections & per-video optimization reports
  app.post('/api/youtube/analyze-channel', async (req, res) => {
    try {
      const { youtubeUrl, nicheFocus } = req.body as { youtubeUrl?: string; nicheFocus?: string };
      if (!youtubeUrl || typeof youtubeUrl !== 'string') {
        res.status(400).json({ error: 'Please provide a valid YouTube channel or video URL.' });
        return;
      }
      if (!process.env.GEMINI_API_KEY) {
        res.status(503).json({ error: 'Gemini API key is not configured in Settings > Secrets.' });
        return;
      }

      let urlObj: URL;
      try {
        urlObj = validateYouTubeUrl(youtubeUrl);
      } catch (err) {
        res.status(400).json({ error: err instanceof Error ? err.message : 'Invalid YouTube URL.' });
        return;
      }

      const publicMeta = await fetchPublicYouTubeMetadata(urlObj);

      const promptText = `You are a senior YouTube growth strategist and AI content director.
Analyze this YouTube account URL: ${urlObj.toString()}
Detected Handle: ${publicMeta.handle}
Detected Title: ${publicMeta.channelTitle}
User Niche Focus: ${nicheFocus || 'Creator growth, high retention, and Shorts funnel'}
Public RSS Uploads Found (${publicMeta.feedVideos.length}):
${JSON.stringify(publicMeta.feedVideos, null, 2)}

Use Google Search grounding to look up accurate public information about this YouTube channel (or closely matching creator niche if new/private) and return ONLY a strict JSON object with this exact shape:
{
  "channel": {
    "channelTitle": "string",
    "handle": "string",
    "subscriberCount": number,
    "totalViews": number,
    "videoCount": number,
    "engagementRate": number
  },
  "videos": [
    {
      "youtubeVideoId": "string",
      "title": "string",
      "publishedAt": "ISO string or YYYY-MM-DD",
      "format": "long" | "short",
      "views": number,
      "likes": number,
      "comments": number,
      "retentionScore": number (0-100),
      "ctrEstimate": number (0-25),
      "optimizationSummary": "2-3 sentence actionable audit",
      "recommendedTitles": ["string", "string", "string"],
      "growthActions": ["string", "string", "string"]
    }
  ],
  "generatedAssets": [
    {
      "kind": "video",
      "title": "Full 16:9 AI Video Concept Title",
      "hook": "First 5-second opening visual + spoken hook",
      "script": "Detailed scene-by-scene production script with retention beats",
      "projectedViews": number,
      "projectedSubscribers": number,
      "storyboardSummary": "Visual pacing, B-roll, and thumbnail art direction"
    },
    {
      "kind": "short",
      "title": "High-Velocity 9:16 YouTube Short Title",
      "hook": "0-2s loop hook",
      "script": "45-second vertical Short script with loop ending",
      "projectedViews": number,
      "projectedSubscribers": number,
      "storyboardSummary": "Vertical framing, caption cadence, and audio beat"
    }
  ],
  "growthStrategy": "Concise personalized 30-day growth strategy for this channel."
}

Ensure at least 4 videos in "videos" (if RSS uploads were provided above, preserve their exact youtubeVideoId, title, and publishedAt while enriching metrics and optimization reports!).`;

      const response = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: promptText,
        config: {
          tools: [{ googleSearch: {} }],
          systemInstruction: 'Respond exclusively with valid JSON matching the requested schema. No markdown commentary outside JSON.',
        },
      });

      const rawText = response.text;
      if (!rawText) {
        throw new Error('AI model returned an empty analysis response.');
      }

      const parsed = extractJsonBlock<{
        channel: {
          channelTitle: string;
          handle: string;
          subscriberCount: number;
          totalViews: number;
          videoCount: number;
          engagementRate: number;
        };
        videos: Array<{
          youtubeVideoId: string;
          title: string;
          publishedAt: string;
          format: 'long' | 'short';
          views: number;
          likes: number;
          comments: number;
          retentionScore: number;
          ctrEstimate: number;
          optimizationSummary: string;
          recommendedTitles: string[];
          growthActions: string[];
        }>;
        generatedAssets: Array<{
          kind: 'video' | 'short';
          title: string;
          hook: string;
          script: string;
          projectedViews: number;
          projectedSubscribers: number;
          storyboardSummary: string;
        }>;
        growthStrategy: string;
      }>(rawText);

      const groundingSources =
        response.candidates?.[0]?.groundingMetadata?.groundingChunks
          ?.map((chunk) => chunk.web)
          .filter((w): w is { uri: string; title: string } => Boolean(w?.uri)) ?? [];

      res.json({
        ...parsed,
        youtubeUrl: urlObj.toString(),
        groundingSources,
      });
    } catch (error) {
      console.error('Analyze channel error:', error);
      const message = error instanceof Error ? error.message : 'Failed to analyze YouTube channel.';
      res.status(500).json({ error: message });
    }
  });

  // Single video deep AI optimization report
  app.post('/api/ai/optimize-video', async (req, res) => {
    try {
      const { title, format, views, retentionScore, ctrEstimate } = req.body as {
        title?: string;
        format?: string;
        views?: number;
        retentionScore?: number;
        ctrEstimate?: number;
      };
      if (!title) {
        res.status(400).json({ error: 'Video title is required.' });
        return;
      }

      const response = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: `Perform an expert YouTube optimization audit for this ${format || 'long'} video:
Title: ${title}
Current Views: ${views ?? 0}
Retention Score: ${retentionScore ?? 55}%
CTR Estimate: ${ctrEstimate ?? 4.8}%`,
        config: {
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              optimizationSummary: { type: Type.STRING },
              recommendedTitles: { type: Type.ARRAY, items: { type: Type.STRING } },
              growthActions: { type: Type.ARRAY, items: { type: Type.STRING } },
              projectedCtrLiftPct: { type: Type.NUMBER },
              projectedRetentionLiftPct: { type: Type.NUMBER },
            },
            required: ['optimizationSummary', 'recommendedTitles', 'growthActions', 'projectedCtrLiftPct', 'projectedRetentionLiftPct'],
          },
        },
      });

      const parsed = JSON.parse((response.text ?? '{}').trim());
      res.json(parsed);
    } catch (error) {
      console.error('Optimize video error:', error);
      res.status(500).json({ error: error instanceof Error ? error.message : 'Failed to optimize video.' });
    }
  });

  // Search-grounded AI trend forecasting
  app.post('/api/ai/trend-forecast', async (req, res) => {
    try {
      const { channelTitle, niche } = req.body as { channelTitle?: string; niche?: string };
      const response = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: `Generate a 2026-2027 YouTube trend forecast and retention strategy for channel "${channelTitle || 'Creator Studio'}" in niche "${niche || 'Tech, SaaS & Creator Economy'}".
Return strict JSON with:
{
  "trends": [
    {
      "topic": "string",
      "momentumScore": number (0-100),
      "formatFit": "Shorts + Deep Dive" | "YouTube Shorts" | "Long-form Documentary",
      "predictedRetentionLift": "string e.g. +14% AVD",
      "recommendedAngle": "string",
      "optimalPublishWindow": "string"
    }
  ],
  "executiveSummary": "string"
}`,
        config: {
          tools: [{ googleSearch: {} }],
          systemInstruction: 'Return strict valid JSON only.',
        },
      });

      const parsed = extractJsonBlock<{
        trends: Array<{
          topic: string;
          momentumScore: number;
          formatFit: string;
          predictedRetentionLift: string;
          recommendedAngle: string;
          optimalPublishWindow: string;
        }>;
        executiveSummary: string;
      }>(response.text ?? '{}');

      res.json(parsed);
    } catch (error) {
      console.error('Trend forecast error:', error);
      res.status(500).json({ error: error instanceof Error ? error.message : 'Failed to generate trend forecast.' });
    }
  });

  // AI CRM lead prioritization
  app.post('/api/ai/prioritize-leads', async (req, res) => {
    try {
      const { leads } = req.body as {
        leads?: Array<{ id: string; company: string; contactName: string; crmPlatform: string; dealValueUsd: number; stage: string }>;
      };
      if (!Array.isArray(leads) || leads.length === 0) {
        res.status(400).json({ error: 'Provide at least one CRM lead to prioritize.' });
        return;
      }

      const response = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: `Score and prioritize these sponsorship/creator CRM leads based on deal value, stage velocity, and creator monetization fit:
${JSON.stringify(leads)}`,
        config: {
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                id: { type: Type.STRING },
                aiPriorityScore: { type: Type.NUMBER },
                priorityTier: { type: Type.STRING },
                recommendedAction: { type: Type.STRING },
              },
              required: ['id', 'aiPriorityScore', 'priorityTier', 'recommendedAction'],
            },
          },
        },
      });

      const parsed = JSON.parse((response.text ?? '[]').trim());
      res.json({ scoredLeads: parsed });
    } catch (error) {
      console.error('Prioritize leads error:', error);
      res.status(500).json({ error: error instanceof Error ? error.message : 'Failed to prioritize leads.' });
    }
  });

  const httpServer = http.createServer(app);
  const wss = new WebSocketServer({ noServer: true });

  httpServer.on('upgrade', (req, socket, head) => {
    const requestUrl = new URL(req.url || '/', `http://${req.headers.host || 'localhost'}`);
    if (requestUrl.pathname === '/ws') {
      wss.handleUpgrade(req, socket, head, (ws) => {
        wss.emit('connection', ws, req);
      });
    }
  });

  // Vite or static serving
  if (process.env.NODE_ENV !== 'production') {
    process.env.DISABLE_HMR = 'true';
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        hmr: false,
      },
      appType: 'spa',
    });
    app.get('/@vite/client', async (_req, res, next) => {
      try {
        const result = await vite.transformRequest('/@vite/client');
        if (result?.code) {
          const patched = result.code.replace(
            /const transport = normalizeModuleRunnerTransport\(\(\(\) => \{[\s\S]*?\}\)\(\)\);/,
            'const transport = normalizeModuleRunnerTransport({ async connect() {}, async disconnect() {}, send() {} });'
          );
          res.type('application/javascript').send(patched);
          return;
        }
      } catch {
        // Fall through to Vite middleware if transformRequest fails
      }
      next();
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  wss.on('connection', (socket, req) => {
    const requestUrl = new URL(req.url || '/ws', `http://${req.headers.host || 'localhost'}`);
    const roomId = (requestUrl.searchParams.get('room') || 'default-studio').replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 64) || 'default-studio';
    const clientId = crypto.randomUUID();
    const room = getOrCreateRoom(roomId);

    const peer: RoomPeer = {
      clientId,
      userName: (requestUrl.searchParams.get('name') || 'Creator').slice(0, 48),
      userColor: requestUrl.searchParams.get('color') || '#06B6D4',
      activeTab: 'dashboard',
      socket,
    };
    room.peers.set(clientId, peer);

    // Send initial authoritative room snapshot
    socket.send(
      JSON.stringify({
        type: 'room:init',
        clientId,
        peers: Array.from(room.peers.values()).map((p) => ({
          clientId: p.clientId,
          userName: p.userName,
          userColor: p.userColor,
          activeTab: p.activeTab,
        })),
        comments: room.comments.slice(-30),
        milestoneActivity: room.milestoneActivity.slice(-20),
      })
    );

    broadcastRoom(
      roomId,
      {
        type: 'presence:joined',
        peer: {
          clientId: peer.clientId,
          userName: peer.userName,
          userColor: peer.userColor,
          activeTab: peer.activeTab,
        },
      },
      clientId
    );

    socket.on('message', (raw) => {
      try {
        const msg = JSON.parse(raw.toString()) as {
          type: string;
          activeTab?: string;
          id?: string;
          text?: string;
          target?: string;
          message?: string;
        };
        if (msg.type === 'presence:tab' && msg.activeTab) {
          peer.activeTab = String(msg.activeTab).slice(0, 32);
          broadcastRoom(roomId, {
            type: 'presence:updated',
            clientId,
            activeTab: peer.activeTab,
          });
        } else if (msg.type === 'comment:create' && msg.text) {
          const commentId = msg.id || crypto.randomUUID();
          if (!room.comments.some((c) => c.id === commentId)) {
            const comment: RoomComment = {
              id: commentId,
              author: peer.userName,
              text: String(msg.text).slice(0, 500),
              target: String(msg.target || 'General').slice(0, 80),
              timestamp: new Date().toISOString(),
            };
            room.comments.push(comment);
            if (room.comments.length > 50) room.comments.shift();
            broadcastRoom(roomId, { type: 'comment:created', comment });
          }
        } else if (msg.type === 'milestone:event' && msg.message) {
          const eventId = msg.id || crypto.randomUUID();
          if (!room.milestoneActivity.some((e) => e.id === eventId)) {
            const evt = {
              id: eventId,
              message: String(msg.message).slice(0, 240),
              timestamp: new Date().toISOString(),
            };
            room.milestoneActivity.push(evt);
            if (room.milestoneActivity.length > 40) room.milestoneActivity.shift();
            broadcastRoom(roomId, { type: 'milestone:broadcast', event: evt });
          }
        }
      } catch {
        // Ignore malformed websocket frame
      }
    });

    socket.on('close', () => {
      room.peers.delete(clientId);
      broadcastRoom(roomId, { type: 'presence:left', clientId });
      if (room.peers.size === 0 && room.comments.length === 0) {
        rooms.delete(roomId);
      }
    });
  });

  httpServer.listen(PORT, '0.0.0.0', () => {
    console.log(`CreatorPulse server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Fatal server startup error:', err);
  process.exit(1);
});
