import React, { useCallback, useEffect, useState } from 'react';
import { onAuthStateChanged, type User } from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import {
  BarChart3,
  Briefcase,
  Calendar,
  Download,
  Film,
  LogOut,
  Menu,
  Moon,
  Shield,
  Sun,
  WifiOff,
  X,
} from 'lucide-react';
import { AiContentStudio } from './components/AiContentStudio';
import { ChannelOverview } from './components/ChannelOverview';
import { CollaborationPanel } from './components/CollaborationPanel';
import { ContentScheduler } from './components/ContentScheduler';
import { CrmHub } from './components/CrmHub';
import { PWAInstallButton } from './components/PWAInstallButton';
import { RoadmapSecurityHub } from './components/RoadmapSecurityHub';
import { useCollaborationRoom } from './hooks/useCollaborationRoom';
import { useOnlineStatus } from './hooks/useOnlineStatus';
import { computeKeyFingerprint, encryptText, sha256Hex } from './lib/crypto';
import {
  auth,
  db,
  handleFirestoreError,
  OperationType,
  signInWithGoogle,
  signOutAccount,
  testConnection,
} from './lib/firebase';
import {
  clearOfflineMutation,
  enqueueOfflineMutation,
  getOfflineMutations,
  loadOfflineSnapshot,
  saveOfflineSnapshot,
} from './lib/offlineStore';
import { exportExecutivePdfSummary } from './lib/pdfExport';
import type {
  ChannelVideoRecord,
  ContentScheduleRecord,
  CrmLeadRecord,
  EncryptedBackupRecord,
  GeneratedAssetRecord,
  ProjectMilestoneRecord,
  TrendForecastItem,
  UserAccountDoc,
  WidgetId,
  YouTubeChannelRecord,
} from './types';

type ActiveTab = 'overview' | 'ai_studio' | 'scheduler' | 'crm' | 'roadmap';

const DEFAULT_WIDGETS: WidgetId[] = [
  'kpis',
  'uploads',
  'ai_studio',
  'trends',
  'scheduler',
  'crm',
  'roadmap',
];

function sanitizeId(raw: string): string {
  return raw.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 120) || `id_${Date.now()}`;
}

export default function App() {
  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);
  const [darkMode, setDarkMode] = useState(true);
  const [activeTab, setActiveTab] = useState<ActiveTab>('overview');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const [userProfile, setUserProfile] = useState<UserAccountDoc | null>(null);
  const [e2eePassphrase, setE2eePassphrase] = useState('');
  const [channels, setChannels] = useState<YouTubeChannelRecord[]>([]);
  const [activeChannelId, setActiveChannelId] = useState<string | null>(null);
  const [videos, setVideos] = useState<ChannelVideoRecord[]>([]);
  const [generatedAssets, setGeneratedAssets] = useState<GeneratedAssetRecord[]>([]);
  const [schedules, setSchedules] = useState<ContentScheduleRecord[]>([]);
  const [leads, setLeads] = useState<CrmLeadRecord[]>([]);
  const [milestones, setMilestones] = useState<ProjectMilestoneRecord[]>([]);
  const [backups, setBackups] = useState<EncryptedBackupRecord[]>([]);

  const [trends, setTrends] = useState<TrendForecastItem[]>([]);
  const [trendSummary, setTrendSummary] = useState('');
  const [growthStrategy, setGrowthStrategy] = useState('');

  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [analyzeError, setAnalyzeError] = useState<string | null>(null);
  const [auditingVideoId, setAuditingVideoId] = useState<string | null>(null);
  const [isForecasting, setIsForecasting] = useState(false);
  const [isPrioritizing, setIsPrioritizing] = useState(false);

  const isOnline = useOnlineStatus();
  const activeChannel = channels.find((c) => c.id === activeChannelId) || channels[0] || null;
  const roomId = activeChannel ? `channel_${activeChannel.id}` : user ? `workspace_${user.uid}` : '';
  const collab = useCollaborationRoom(
    roomId,
    user?.displayName || 'Creator',
    activeTab
  );

  // Sync Tailwind .dark class
  useEffect(() => {
    const root = document.documentElement;
    if (darkMode) root.classList.add('dark');
    else root.classList.remove('dark');
  }, [darkMode]);

  // Startup connection validation & Auth state
  useEffect(() => {
    void testConnection();
    const unsub = onAuthStateChanged(auth, async (currentUser) => {
      setUser(currentUser);
      setAuthReady(true);
      if (currentUser) {
        const userRef = doc(db, 'users', currentUser.uid);
        try {
          const snap = await getDoc(userRef);
          if (!snap.exists()) {
            const initialDoc: UserAccountDoc = {
              uid: currentUser.uid,
              displayName: (currentUser.displayName || 'Creator').slice(0, 100),
              email: currentUser.email || 'creator@creatorpulse.app',
              photoUrl: currentUser.photoURL || '/src/assets/images/creator_avatar_studio_1796403786967.jpg',
              mfaEnabled: false,
              e2eeKeyFingerprint: 'STANDARD',
              dashboardLayout: DEFAULT_WIDGETS,
              createdAt: serverTimestamp(),
              updatedAt: serverTimestamp(),
            };
            await setDoc(userRef, initialDoc);
            setUserProfile(initialDoc);
          } else {
            setUserProfile(snap.data() as UserAccountDoc);
          }
        } catch (err) {
          console.error('User profile init notice:', err);
        }
      } else {
        setUserProfile(null);
        setChannels([]);
        setVideos([]);
        setGeneratedAssets([]);
        setSchedules([]);
        setLeads([]);
        setMilestones([]);
        setBackups([]);
      }
    });
    return () => unsub();
  }, []);

  // Offline Hydration when disconnected
  useEffect(() => {
    if (!isOnline && user) {
      void (async () => {
        const cachedChannels = await loadOfflineSnapshot<YouTubeChannelRecord[]>(`channels_${user.uid}`);
        const cachedVideos = await loadOfflineSnapshot<ChannelVideoRecord[]>(`videos_${user.uid}`);
        const cachedSchedules = await loadOfflineSnapshot<ContentScheduleRecord[]>(`schedules_${user.uid}`);
        const cachedMilestones = await loadOfflineSnapshot<ProjectMilestoneRecord[]>(`milestones_${user.uid}`);
        if (cachedChannels) setChannels(cachedChannels);
        if (cachedVideos) setVideos(cachedVideos);
        if (cachedSchedules) setSchedules(cachedSchedules);
        if (cachedMilestones) setMilestones(cachedMilestones);
      })();
    }
  }, [isOnline, user]);

  // Replay pending offline mutations when returning online
  useEffect(() => {
    if (!isOnline || !user) return;
    void (async () => {
      const pending = await getOfflineMutations();
      for (const m of pending) {
        try {
          if (m.kind === 'schedule_create') {
            const scheduleId = String(m.payload.id);
            await setDoc(doc(db, 'schedules', scheduleId), {
              ...m.payload,
              createdAt: serverTimestamp(),
              updatedAt: serverTimestamp(),
            });
          }
          await clearOfflineMutation(m.id);
        } catch {
          // Leave queued if still failing
        }
      }
    })();
  }, [isOnline, user]);

  // Firestore real-time listeners (authenticated only)
  useEffect(() => {
    if (!authReady || !user) return;

    const qChannels = query(collection(db, 'channels'), where('ownerId', '==', user.uid));
    const unsubChannels = onSnapshot(
      qChannels,
      (snap) => {
        const rows = snap.docs.map((d) => d.data() as YouTubeChannelRecord);
        setChannels(rows);
        void saveOfflineSnapshot(`channels_${user.uid}`, rows);
        if (rows.length > 0) {
          setActiveChannelId((prev) => prev || rows[0].id);
        }
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'channels')
    );

    const qSchedules = query(collection(db, 'schedules'), where('ownerId', '==', user.uid));
    const unsubSchedules = onSnapshot(
      qSchedules,
      (snap) => {
        const rows = snap.docs.map((d) => d.data() as ContentScheduleRecord);
        setSchedules(rows);
        void saveOfflineSnapshot(`schedules_${user.uid}`, rows);
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'schedules')
    );

    const qLeads = query(collection(db, 'crmLeads'), where('ownerId', '==', user.uid));
    const unsubLeads = onSnapshot(
      qLeads,
      (snap) => {
        setLeads(snap.docs.map((d) => d.data() as CrmLeadRecord));
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'crmLeads')
    );

    const qMilestones = query(collection(db, 'milestones'), where('ownerId', '==', user.uid));
    const unsubMilestones = onSnapshot(
      qMilestones,
      (snap) => {
        const rows = snap.docs.map((d) => d.data() as ProjectMilestoneRecord);
        setMilestones(rows);
        void saveOfflineSnapshot(`milestones_${user.uid}`, rows);
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'milestones')
    );

    const qBackups = query(collection(db, 'backups'), where('ownerId', '==', user.uid));
    const unsubBackups = onSnapshot(
      qBackups,
      (snap) => {
        setBackups(snap.docs.map((d) => d.data() as EncryptedBackupRecord));
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'backups')
    );

    return () => {
      unsubChannels();
      unsubSchedules();
      unsubLeads();
      unsubMilestones();
      unsubBackups();
    };
  }, [authReady, user]);

  // Active channel videos + generated assets listeners
  useEffect(() => {
    if (!authReady || !user || !activeChannel?.id) {
      setVideos([]);
      setGeneratedAssets([]);
      return;
    }

    const qVideos = query(
      collection(db, 'channels', activeChannel.id, 'videos'),
      where('ownerId', '==', user.uid)
    );
    const unsubVideos = onSnapshot(
      qVideos,
      (snap) => {
        const rows = snap.docs.map((d) => d.data() as ChannelVideoRecord);
        setVideos(rows);
        void saveOfflineSnapshot(`videos_${user.uid}`, rows);
      },
      (err) =>
        handleFirestoreError(err, OperationType.LIST, `channels/${activeChannel.id}/videos`)
    );

    const qAssets = query(
      collection(db, 'channels', activeChannel.id, 'generatedAssets'),
      where('ownerId', '==', user.uid)
    );
    const unsubAssets = onSnapshot(
      qAssets,
      (snap) => {
        setGeneratedAssets(snap.docs.map((d) => d.data() as GeneratedAssetRecord));
      },
      (err) =>
        handleFirestoreError(
          err,
          OperationType.LIST,
          `channels/${activeChannel.id}/generatedAssets`
        )
    );

    return () => {
      unsubVideos();
      unsubAssets();
    };
  }, [authReady, user, activeChannel?.id]);

  const handleSignIn = async () => {
    setAuthError(null);
    try {
      await signInWithGoogle();
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'Sign-in could not be completed.');
    }
  };

  const handleAnalyzeUrl = async (youtubeUrl: string, nicheFocus: string) => {
    if (!user) return;
    setIsAnalyzing(true);
    setAnalyzeError(null);
    try {
      const res = await fetch('/api/youtube/analyze-channel', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ youtubeUrl, nicheFocus }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Unable to analyze YouTube URL.');
      }

      const channelId = sanitizeId(`ch_${data.channel.handle}_${user.uid.slice(0, 6)}`);
      const batch = writeBatch(db);

      const channelRef = doc(db, 'channels', channelId);
      const existingChannel = channels.find((c) => c.id === channelId);
      if (existingChannel) {
        batch.update(channelRef, {
          channelTitle: String(data.channel.channelTitle).slice(0, 160),
          subscriberCount: Math.max(0, Number(data.channel.subscriberCount) || 0),
          totalViews: Math.max(0, Number(data.channel.totalViews) || 0),
          videoCount: Math.max(0, Number(data.channel.videoCount) || 0),
          engagementRate: Math.min(100, Math.max(0, Number(data.channel.engagementRate) || 0)),
          updatedAt: serverTimestamp(),
        });
      } else {
        batch.set(channelRef, {
          id: channelId,
          ownerId: user.uid,
          youtubeUrl: String(data.youtubeUrl).slice(0, 300),
          handle: String(data.channel.handle).slice(0, 100),
          channelTitle: String(data.channel.channelTitle).slice(0, 160),
          subscriberCount: Math.max(0, Number(data.channel.subscriberCount) || 0),
          totalViews: Math.max(0, Number(data.channel.totalViews) || 0),
          videoCount: Math.max(0, Number(data.channel.videoCount) || 0),
          engagementRate: Math.min(100, Math.max(0, Number(data.channel.engagementRate) || 0)),
          collaboratorIds: [],
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }

      for (let i = 0; i < (data.videos || []).length; i++) {
        const v = data.videos[i];
        const vidId = sanitizeId(`vid_${v.youtubeVideoId || i}_${channelId.slice(0, 12)}`);
        const vidRef = doc(db, 'channels', channelId, 'videos', vidId);
        batch.set(vidRef, {
          id: vidId,
          channelId,
          ownerId: user.uid,
          youtubeVideoId: String(v.youtubeVideoId || `yt_${i}`).slice(0, 64),
          title: String(v.title || 'Untitled Video').slice(0, 200),
          publishedAt: String(v.publishedAt || new Date().toISOString()).slice(0, 64),
          thumbnailUrl:
            v.youtubeVideoId && /^[a-zA-Z0-9_-]{6,20}$/.test(v.youtubeVideoId)
              ? `https://i.ytimg.com/vi/${v.youtubeVideoId}/hqdefault.jpg`
              : '/src/assets/images/thumb_tech_breakdown_1796403787181.jpg',
          format: v.format === 'short' ? 'short' : 'long',
          views: Math.max(0, Number(v.views) || 0),
          likes: Math.max(0, Number(v.likes) || 0),
          comments: Math.max(0, Number(v.comments) || 0),
          retentionScore: Math.min(100, Math.max(0, Number(v.retentionScore) || 50)),
          ctrEstimate: Math.min(100, Math.max(0, Number(v.ctrEstimate) || 5)),
          optimizationSummary: String(v.optimizationSummary || '').slice(0, 2000),
          recommendedTitles: (v.recommendedTitles || []).slice(0, 5).map((t: string) => String(t).slice(0, 200)),
          growthActions: (v.growthActions || []).slice(0, 8).map((a: string) => String(a).slice(0, 300)),
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }

      for (let i = 0; i < (data.generatedAssets || []).length; i++) {
        const a = data.generatedAssets[i];
        const assetId = sanitizeId(`asset_${a.kind}_${Date.now()}_${i}`);
        const assetRef = doc(db, 'channels', channelId, 'generatedAssets', assetId);
        batch.set(assetRef, {
          id: assetId,
          channelId,
          ownerId: user.uid,
          kind: a.kind === 'short' ? 'short' : 'video',
          title: String(a.title || 'AI Concept').slice(0, 200),
          hook: String(a.hook || 'Opening hook').slice(0, 400),
          script: String(a.script || 'Script details').slice(0, 6000),
          projectedViews: Math.max(0, Number(a.projectedViews) || 0),
          projectedSubscribers: Math.max(0, Number(a.projectedSubscribers) || 0),
          storyboardSummary: String(a.storyboardSummary || '').slice(0, 2000),
          createdAt: serverTimestamp(),
        });
      }

      await batch.commit();
      setActiveChannelId(channelId);
      setGrowthStrategy(data.growthStrategy || '');
      collab.broadcastMilestoneEvent(
        `${user.displayName || 'Creator'} synced channel ${data.channel.channelTitle}`
      );
    } catch (err) {
      setAnalyzeError(err instanceof Error ? err.message : 'Channel analysis failed.');
    } finally {
      setIsAnalyzing(false);
    }
  };

  const handleReAuditVideo = async (video: ChannelVideoRecord) => {
    if (!activeChannel) return;
    setAuditingVideoId(video.id);
    try {
      const res = await fetch('/api/ai/optimize-video', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title: video.title,
          format: video.format,
          views: video.views,
          retentionScore: video.retentionScore,
          ctrEstimate: video.ctrEstimate,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Audit failed.');

      const vidRef = doc(db, 'channels', activeChannel.id, 'videos', video.id);
      await updateDoc(vidRef, {
        optimizationSummary: String(data.optimizationSummary || video.optimizationSummary).slice(0, 2000),
        recommendedTitles: (data.recommendedTitles || video.recommendedTitles).slice(0, 5),
        growthActions: (data.growthActions || video.growthActions).slice(0, 8),
        updatedAt: serverTimestamp(),
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `channels/${activeChannel.id}/videos/${video.id}`);
    } finally {
      setAuditingVideoId(null);
    }
  };

  const handleUpdateLayout = async (nextLayout: WidgetId[]) => {
    if (!user) return;
    try {
      await updateDoc(doc(db, 'users', user.uid), {
        dashboardLayout: nextLayout.slice(0, 12),
        updatedAt: serverTimestamp(),
      });
      setUserProfile((prev) => (prev ? { ...prev, dashboardLayout: nextLayout } : prev));
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `users/${user.uid}`);
    }
  };

  const handleRunTrendForecast = async () => {
    setIsForecasting(true);
    try {
      const res = await fetch('/api/ai/trend-forecast', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          channelTitle: activeChannel?.channelTitle || 'Creator Channel',
          niche: activeChannel?.handle || 'YouTube Creators & Tech',
        }),
      });
      const data = await res.json();
      if (res.ok) {
        setTrends(data.trends || []);
        setTrendSummary(data.executiveSummary || '');
      }
    } finally {
      setIsForecasting(false);
    }
  };

  const handleCreateSchedule = useCallback(
    async (input: {
      title: string;
      format: 'video' | 'short';
      scheduledFor: string;
      optimalWindow: string;
      notes: string;
    }) => {
      if (!user || !activeChannel) return;
      const scheduleId = sanitizeId(`sched_${Date.now()}`);
      const payload = {
        id: scheduleId,
        ownerId: user.uid,
        channelId: activeChannel.id,
        title: input.title.slice(0, 200),
        format: input.format,
        scheduledFor: input.scheduledFor.slice(0, 64),
        optimalWindow: input.optimalWindow.slice(0, 80),
        status: 'scheduled' as const,
        notes: input.notes.slice(0, 1000),
      };

      if (!isOnline) {
        await enqueueOfflineMutation({
          id: scheduleId,
          kind: 'schedule_create',
          payload,
          createdAt: new Date().toISOString(),
        });
        setSchedules((prev) => [...prev, payload]);
        return;
      }

      try {
        await setDoc(doc(db, 'schedules', scheduleId), {
          ...payload,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      } catch (err) {
        handleFirestoreError(err, OperationType.CREATE, `schedules/${scheduleId}`);
      }
    },
    [user, activeChannel, isOnline]
  );

  const handleUpdateScheduleStatus = async (
    schedule: ContentScheduleRecord,
    nextStatus: 'queued' | 'scheduled' | 'published'
  ) => {
    try {
      await updateDoc(doc(db, 'schedules', schedule.id), {
        status: nextStatus,
        updatedAt: serverTimestamp(),
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `schedules/${schedule.id}`);
    }
  };

  const handleDeleteSchedule = async (scheduleId: string) => {
    try {
      await deleteDoc(doc(db, 'schedules', scheduleId));
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, `schedules/${scheduleId}`);
    }
  };

  const handleCreateLead = async (input: {
    company: string;
    contactName: string;
    crmPlatform: 'HubSpot' | 'Salesforce' | 'Pipedrive' | 'Webhook';
    dealValueUsd: number;
    encryptedNotes: string;
  }) => {
    if (!user) return;
    const leadId = sanitizeId(`lead_${Date.now()}`);
    try {
      await setDoc(doc(db, 'crmLeads', leadId), {
        id: leadId,
        ownerId: user.uid,
        company: input.company.slice(0, 120),
        contactName: input.contactName.slice(0, 120),
        crmPlatform: input.crmPlatform,
        dealValueUsd: Math.max(0, input.dealValueUsd),
        aiPriorityScore: Math.min(100, Math.round(input.dealValueUsd / 120)),
        priorityTier: input.dealValueUsd >= 5000 ? 'high' : input.dealValueUsd >= 2000 ? 'medium' : 'low',
        stage: 'new',
        encryptedNotes: input.encryptedNotes.slice(0, 3000),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, `crmLeads/${leadId}`);
    }
  };

  const handleUpdateLeadStage = async (
    lead: CrmLeadRecord,
    stage: 'new' | 'qualified' | 'negotiation' | 'closed'
  ) => {
    try {
      await updateDoc(doc(db, 'crmLeads', lead.id), {
        stage,
        updatedAt: serverTimestamp(),
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `crmLeads/${lead.id}`);
    }
  };

  const handleDeleteLead = async (leadId: string) => {
    try {
      await deleteDoc(doc(db, 'crmLeads', leadId));
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, `crmLeads/${leadId}`);
    }
  };

  const handlePrioritizeLeads = async () => {
    if (leads.length === 0) return;
    setIsPrioritizing(true);
    try {
      const res = await fetch('/api/ai/prioritize-leads', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          leads: leads.map((l) => ({
            id: l.id,
            company: l.company,
            contactName: l.contactName,
            crmPlatform: l.crmPlatform,
            dealValueUsd: l.dealValueUsd,
            stage: l.stage,
          })),
        }),
      });
      const data = await res.json();
      if (res.ok && Array.isArray(data.scoredLeads)) {
        const batch = writeBatch(db);
        for (const scored of data.scoredLeads) {
          const ref = doc(db, 'crmLeads', scored.id);
          const tier = ['high', 'medium', 'low'].includes(scored.priorityTier)
            ? scored.priorityTier
            : 'medium';
          batch.update(ref, {
            aiPriorityScore: Math.min(100, Math.max(0, Number(scored.aiPriorityScore) || 50)),
            priorityTier: tier,
            updatedAt: serverTimestamp(),
          });
        }
        await batch.commit();
      }
    } finally {
      setIsPrioritizing(false);
    }
  };

  const handleSeedRoadmap = async () => {
    if (!user) return;
    const defaults: Array<Omit<ProjectMilestoneRecord, 'id' | 'ownerId'>> = [
      {
        phase: 'Design',
        title: 'UX Wireframes, Design System & Security Threat Model',
        progressPct: 100,
        budgetUsd: 14500,
        spentUsd: 14200,
        status: 'completed',
        riskSummary: 'Cross-device mobile layout truncation on small viewports',
        mitigationPlan: 'Responsive PWA grid with >=44px touch targets & single-line header contract',
        targetDate: '2026-12-22',
      },
      {
        phase: 'Alpha',
        title: 'YouTube Ingestion Pipeline, Gemini AI Audits & Offline IndexedDB',
        progressPct: 78,
        budgetUsd: 28000,
        spentUsd: 21400,
        status: 'active',
        riskSummary: 'YouTube Data API v3 rate limits during high-frequency channel polling',
        mitigationPlan: 'RSS + ETag caching, request coalescing, and exponential backoff queue',
        targetDate: '2027-01-30',
      },
      {
        phase: 'Beta',
        title: 'WebSocket Team Sync, CRM Connectors & PDF Export QA',
        progressPct: 45,
        budgetUsd: 19500,
        spentUsd: 8900,
        status: 'active',
        riskSummary: 'Concurrent WebSocket reconnect race conditions across mobile clients',
        mitigationPlan: 'Idempotent event IDs, authoritative room snapshots, and auto-reconnect',
        targetDate: '2027-02-28',
      },
      {
        phase: 'Deployment',
        title: 'SOC2 Security Audit, E2EE Backup Drill & iOS/Android PWA Launch',
        progressPct: 20,
        budgetUsd: 13000,
        spentUsd: 2400,
        status: 'planned',
        riskSummary: 'Firestore rule regressions or unverified write gaps at scale',
        mitigationPlan: 'Automated ESLint security rules CI check + Dirty Dozen payload TDD matrix',
        targetDate: '2027-03-20',
      },
    ];

    const batch = writeBatch(db);
    defaults.forEach((m, i) => {
      const id = sanitizeId(`ms_${m.phase.toLowerCase()}_${i}_${user.uid.slice(0, 6)}`);
      batch.set(doc(db, 'milestones', id), {
        id,
        ownerId: user.uid,
        ...m,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    });
    await batch.commit();
  };

  const handleUpdateMilestone = async (
    m: ProjectMilestoneRecord,
    patch: { progressPct: number; spentUsd: number; status: 'planned' | 'active' | 'blocked' | 'completed' }
  ) => {
    try {
      await updateDoc(doc(db, 'milestones', m.id), {
        progressPct: patch.progressPct,
        spentUsd: patch.spentUsd,
        status: patch.status,
        updatedAt: serverTimestamp(),
      });
      if (patch.status === 'completed' || patch.status === 'blocked') {
        collab.broadcastMilestoneEvent(
          `Milestone "${m.title}" marked ${patch.status.toUpperCase()} (${patch.progressPct}%)`
        );
      }
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `milestones/${m.id}`);
    }
  };

  const handleCreateMilestone = async (input: {
    phase: 'Design' | 'Alpha' | 'Beta' | 'Deployment';
    title: string;
    budgetUsd: number;
    targetDate: string;
    riskSummary: string;
    mitigationPlan: string;
  }) => {
    if (!user) return;
    const id = sanitizeId(`ms_${Date.now()}`);
    try {
      await setDoc(doc(db, 'milestones', id), {
        id,
        ownerId: user.uid,
        phase: input.phase,
        title: input.title.slice(0, 180),
        progressPct: 0,
        budgetUsd: input.budgetUsd,
        spentUsd: 0,
        status: 'planned',
        riskSummary: input.riskSummary.slice(0, 600),
        mitigationPlan: input.mitigationPlan.slice(0, 600),
        targetDate: input.targetDate,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, `milestones/${id}`);
    }
  };

  const handleToggleMfa = async (next: boolean) => {
    if (!user) return;
    try {
      await updateDoc(doc(db, 'users', user.uid), {
        mfaEnabled: next,
        updatedAt: serverTimestamp(),
      });
      setUserProfile((prev) => (prev ? { ...prev, mfaEnabled: next } : prev));
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `users/${user.uid}`);
    }
  };

  const handleSetE2eePassphrase = async (passphrase: string) => {
    if (!user) return;
    setE2eePassphrase(passphrase);
    const fingerprint = await computeKeyFingerprint(passphrase);
    try {
      await updateDoc(doc(db, 'users', user.uid), {
        e2eeKeyFingerprint: fingerprint,
        updatedAt: serverTimestamp(),
      });
      setUserProfile((prev) => (prev ? { ...prev, e2eeKeyFingerprint: fingerprint } : prev));
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `users/${user.uid}`);
    }
  };

  const handleCreateBackup = async (label: string) => {
    if (!user) return;
    const rawBundle = JSON.stringify({
      exportedAt: new Date().toISOString(),
      channels,
      videos,
      schedules,
      leads,
      milestones,
    });
    const encryptedBundle = await encryptText(rawBundle, e2eePassphrase || user.uid);
    const payloadHash = await sha256Hex(rawBundle);
    const id = sanitizeId(`bkp_${Date.now()}`);
    const itemCount = channels.length + videos.length + schedules.length + leads.length + milestones.length;

    try {
      await setDoc(doc(db, 'backups', id), {
        id,
        ownerId: user.uid,
        label: (label || 'Encrypted Snapshot').slice(0, 140),
        payloadHash,
        itemCount,
        encryptedBundle: encryptedBundle.slice(0, 99000),
        createdAt: serverTimestamp(),
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, `backups/${id}`);
    }
  };

  const handleDownloadBackup = (backup: EncryptedBackupRecord) => {
    const blob = new Blob([JSON.stringify(backup, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${backup.id}.encrypted.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleExportPdf = () => {
    exportExecutivePdfSummary({
      channel: activeChannel,
      videos,
      generatedAssets,
      trends,
      milestones,
      growthStrategy,
    });
  };

  const navItems: Array<{ id: ActiveTab; label: string; icon: React.ComponentType<{ className?: string }> }> = [
    { id: 'overview', label: 'Overview', icon: BarChart3 },
    { id: 'ai_studio', label: 'AI Studio', icon: Film },
    { id: 'scheduler', label: 'Scheduler', icon: Calendar },
    { id: 'crm', label: 'CRM & Leads', icon: Briefcase },
    { id: 'roadmap', label: 'Roadmap', icon: Shield },
  ];

  if (!authReady) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50 dark:bg-[#0B0F17]">
        <p className="text-sm font-mono-data text-slate-500 dark:text-slate-400">
          Initializing workspace...
        </p>
      </div>
    );
  }

  // Unauthenticated Landing & Sign-In Gate
  if (!user) {
    return (
      <div className="min-h-screen bg-slate-50 dark:bg-[#0B0F17] text-slate-900 dark:text-slate-100 flex flex-col">
        <header className="border-b border-slate-200 dark:border-slate-800/80 px-6 py-4 flex items-center justify-between gap-8">
          <span className="text-lg font-bold tracking-tight whitespace-nowrap shrink-0">
            CreatorPulse
          </span>
          <nav className="hidden md:flex items-center gap-6 text-sm font-medium text-slate-600 dark:text-slate-300">
            <a href="#analytics" className="hover:text-slate-900 dark:hover:text-white whitespace-nowrap shrink-0">
              Analytics
            </a>
            <a href="#ai-studio" className="hover:text-slate-900 dark:hover:text-white whitespace-nowrap shrink-0">
              AI Studio
            </a>
            <a href="#crm" className="hover:text-slate-900 dark:hover:text-white whitespace-nowrap shrink-0">
              CRM Sync
            </a>
            <a href="#security" className="hover:text-slate-900 dark:hover:text-white whitespace-nowrap shrink-0">
              Security
            </a>
          </nav>
          <button
            type="button"
            onClick={() => void handleSignIn()}
            className="rounded-lg bg-cyan-600 px-4 py-2 text-xs font-medium text-white hover:bg-cyan-500 transition-colors whitespace-nowrap shrink-0"
          >
            Sign in with Google
          </button>
        </header>

        <main className="flex-1 max-w-6xl w-full mx-auto px-6 py-12 md:py-16 grid grid-cols-1 lg:grid-cols-12 gap-10 items-stretch">
          <div className="lg:col-span-6 flex flex-col justify-center space-y-6">
            <h1 className="text-3xl md:text-5xl font-semibold tracking-tight text-slate-900 dark:text-slate-100 leading-tight">
              YouTube Growth Intelligence, Built for Creator Teams
            </h1>
            <p className="text-base text-slate-600 dark:text-slate-300 leading-relaxed max-w-xl">
              Connect your YouTube channel link to pull latest uploads, generate AI Video and Shorts scripts with subscriber forecasts, run per-video retention audits, export executive PDFs, and manage brand deals in an encrypted workspace.
            </p>
            <div className="flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={() => void handleSignIn()}
                className="rounded-lg bg-cyan-600 px-6 py-3 text-sm font-medium text-white hover:bg-cyan-500 transition-colors"
              >
                Continue with Google Account
              </button>
              <button
                type="button"
                onClick={() => setDarkMode((d) => !d)}
                className="rounded-lg border border-slate-300 dark:border-slate-700 px-4 py-3 text-sm font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
              >
                {darkMode ? 'Light Theme' : 'Dark Theme'}
              </button>
            </div>
            {authError && (
              <p className="text-xs font-medium text-rose-500">{authError}</p>
            )}
            <div className="pt-4 border-t border-slate-200 dark:border-slate-800 grid grid-cols-3 gap-4 text-xs">
              <div>
                <p className="font-mono-data text-lg font-semibold text-slate-900 dark:text-slate-100">AES-256</p>
                <p className="text-slate-500 dark:text-slate-400">Client-side E2EE</p>
              </div>
              <div>
                <p className="font-mono-data text-lg font-semibold text-slate-900 dark:text-slate-100">Offline</p>
                <p className="text-slate-500 dark:text-slate-400">iOS & Android PWA</p>
              </div>
              <div>
                <p className="font-mono-data text-lg font-semibold text-slate-900 dark:text-slate-100">Live WS</p>
                <p className="text-slate-500 dark:text-slate-400">Team Collaboration</p>
              </div>
            </div>
          </div>

          <div className="lg:col-span-6 grid grid-cols-12 gap-4 items-stretch">
            <div className="col-span-8 relative rounded-xl overflow-hidden border border-slate-200 dark:border-slate-800 min-h-[300px]">
              <img
                src="/src/assets/images/thumb_tech_breakdown_1796403787181.jpg"
                alt="Creator production studio monitor and cinema lens"
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/30 to-transparent p-5 flex flex-col justify-end">
                <p className="text-xs font-mono-data text-cyan-400">Real-Time Channel Audit</p>
                <p className="text-sm font-semibold text-white mt-1">
                  Per-video retention diagnosis, A/B title rewrites, and PDF executive reports
                </p>
              </div>
            </div>
            <div className="col-span-4 relative rounded-xl overflow-hidden border border-slate-200 dark:border-slate-800 min-h-[300px]">
              <img
                src="/src/assets/images/short_vertical_studio_1796403788167.jpg"
                alt="Vertical 9:16 Short filmmaking setup"
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/35 to-transparent p-4 flex flex-col justify-end">
                <p className="text-xs font-mono-data text-cyan-400">Shorts 9:16</p>
                <p className="text-xs font-medium text-white mt-1">
                  AI storyboard & loop hooks
                </p>
              </div>
            </div>
          </div>
        </main>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-[#0B0F17] text-slate-900 dark:text-slate-100 flex flex-col">
      {/* Strict 3-Zone Top Bar */}
      <header className="sticky top-0 z-30 border-b border-slate-200 dark:border-slate-800/80 bg-white/95 dark:bg-[#0B0F17]/95 backdrop-blur px-4 md:px-6 py-3 flex items-center justify-between gap-8">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => setMobileMenuOpen((o) => !o)}
            className="md:hidden p-2 rounded-lg text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
            aria-label="Toggle workspace menu"
          >
            {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
          <span className="text-lg font-bold tracking-tight whitespace-nowrap shrink-0">
            CreatorPulse
          </span>
        </div>

        <nav className="hidden md:flex items-center gap-6 text-sm font-medium text-slate-600 dark:text-slate-300">
          {navItems.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setActiveTab(item.id)}
              className={`whitespace-nowrap shrink-0 transition-colors pb-0.5 ${
                activeTab === item.id
                  ? 'text-slate-900 dark:text-white border-b-2 border-cyan-500'
                  : 'hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              {item.label}
            </button>
          ))}
        </nav>

        <button
          type="button"
          onClick={handleExportPdf}
          className="flex items-center gap-1.5 rounded-lg bg-cyan-600 px-3.5 py-2 text-xs font-medium text-white hover:bg-cyan-500 transition-colors whitespace-nowrap shrink-0"
        >
          <Download className="w-3.5 h-3.5" />
          Export PDF
        </button>
      </header>

      {/* Mobile Drawer Navigation */}
      {mobileMenuOpen && (
        <div className="md:hidden border-b border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131A26] px-4 py-3 space-y-2">
          {navItems.map((item) => {
            const Icon = item.icon;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  setActiveTab(item.id);
                  setMobileMenuOpen(false);
                }}
                className={`w-full flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium ${
                  activeTab === item.id
                    ? 'bg-cyan-50 dark:bg-cyan-950/30 text-cyan-600 dark:text-cyan-400'
                    : 'text-slate-700 dark:text-slate-300'
                }`}
              >
                <Icon className="w-4 h-4" />
                {item.label}
              </button>
            );
          })}
          <div className="pt-2 border-t border-slate-200 dark:border-slate-800 flex items-center justify-between gap-2">
            <button
              type="button"
              onClick={() => setDarkMode((d) => !d)}
              className="flex items-center gap-2 text-xs font-medium text-slate-600 dark:text-slate-300 py-2"
            >
              {darkMode ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
              {darkMode ? 'Light Mode' : 'Dark Mode'}
            </button>
            <button
              type="button"
              onClick={() => void signOutAccount()}
              className="flex items-center gap-1.5 text-xs font-medium text-rose-500 py-2"
            >
              <LogOut className="w-4 h-4" />
              Sign Out
            </button>
          </div>
          <PWAInstallButton />
        </div>
      )}

      {/* Workspace Body: Left Sidebar + Main Viewport + Live Collaboration */}
      <div className="flex-1 max-w-[1440px] w-full mx-auto px-4 md:px-6 py-6 grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left Workspace Sidebar (Desktop) */}
        <aside className="hidden lg:flex lg:col-span-2 flex-col justify-between rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131A26] p-4 space-y-6 sticky top-20">
          <div className="space-y-1">
            {navItems.map((item) => {
              const Icon = item.icon;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setActiveTab(item.id)}
                  className={`w-full flex items-center gap-2.5 rounded-lg px-3 py-2 text-xs font-medium transition-colors whitespace-nowrap ${
                    activeTab === item.id
                      ? 'bg-cyan-50 dark:bg-cyan-950/30 text-cyan-600 dark:text-cyan-400'
                      : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800/60'
                  }`}
                >
                  <Icon className="w-4 h-4 shrink-0" />
                  {item.label}
                </button>
              );
            })}
          </div>

          <div className="space-y-3 pt-4 border-t border-slate-100 dark:border-slate-800">
            <div className="flex items-center gap-2.5">
              <img
                src={user.photoURL || '/src/assets/images/creator_avatar_studio_1796403786967.jpg'}
                alt={user.displayName || 'Account avatar'}
                referrerPolicy="no-referrer"
                onError={(e) => {
                  e.currentTarget.src = '/src/assets/images/creator_avatar_studio_1796403786967.jpg';
                }}
                className="w-8 h-8 rounded-full object-cover shrink-0"
              />
              <div className="min-w-0">
                <p className="text-xs font-medium text-slate-900 dark:text-slate-100 truncate">
                  {user.displayName || 'Creator'}
                </p>
                <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                  {userProfile?.mfaEnabled ? 'MFA Verified' : 'Google Auth'}
                </p>
              </div>
            </div>

            <PWAInstallButton />

            <div className="flex items-center justify-between gap-2">
              <button
                type="button"
                onClick={() => setDarkMode((d) => !d)}
                className="flex-1 flex items-center justify-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-700 py-1.5 text-xs text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                {darkMode ? <Sun className="w-3.5 h-3.5" /> : <Moon className="w-3.5 h-3.5" />}
                Theme
              </button>
              <button
                type="button"
                onClick={() => void signOutAccount()}
                className="flex items-center justify-center rounded-lg border border-slate-200 dark:border-slate-700 px-2.5 py-1.5 text-xs text-slate-600 dark:text-slate-300 hover:text-rose-500"
                aria-label="Sign out"
              >
                <LogOut className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        </aside>

        {/* Main Content Viewport */}
        <main className="lg:col-span-7 space-y-6 min-w-0">
          {!isOnline && (
            <div className="rounded-lg border border-amber-500/40 bg-amber-50 dark:bg-amber-950/30 px-4 py-2.5 flex items-center gap-2 text-xs font-medium text-amber-900 dark:text-amber-200">
              <WifiOff className="w-4 h-4 text-amber-500 shrink-0" />
              Offline Mode — Displaying cached cloud analytics. Queued edits will sync automatically upon reconnection.
            </div>
          )}

          {activeTab === 'overview' && (
            <ChannelOverview
              channels={channels}
              activeChannel={activeChannel}
              onSelectChannel={setActiveChannelId}
              videos={videos}
              onAnalyzeUrl={handleAnalyzeUrl}
              isAnalyzing={isAnalyzing}
              analyzeError={analyzeError}
              onReAuditVideo={handleReAuditVideo}
              auditingVideoId={auditingVideoId}
              dashboardLayout={userProfile?.dashboardLayout || DEFAULT_WIDGETS}
              onUpdateLayout={handleUpdateLayout}
              isOnline={isOnline}
            />
          )}

          {activeTab === 'ai_studio' && (
            <AiContentStudio
              activeChannel={activeChannel}
              generatedAssets={generatedAssets}
              trends={trends}
              trendSummary={trendSummary}
              onRunTrendForecast={handleRunTrendForecast}
              isForecasting={isForecasting}
              onScheduleIdea={async (title, format, optimalWindow) => {
                await handleCreateSchedule({
                  title,
                  format,
                  scheduledFor: new Date(Date.now() + 86400000).toISOString().slice(0, 16),
                  optimalWindow,
                  notes: 'Queued from AI Studio',
                });
                setActiveTab('scheduler');
              }}
              isOnline={isOnline}
            />
          )}

          {activeTab === 'scheduler' && (
            <ContentScheduler
              activeChannel={activeChannel}
              schedules={schedules}
              onCreateSchedule={handleCreateSchedule}
              onUpdateStatus={handleUpdateScheduleStatus}
              onDeleteSchedule={handleDeleteSchedule}
              isOnline={isOnline}
            />
          )}

          {activeTab === 'crm' && (
            <CrmHub
              leads={leads}
              e2eePassphrase={e2eePassphrase}
              onCreateLead={handleCreateLead}
              onUpdateStage={handleUpdateLeadStage}
              onDeleteLead={handleDeleteLead}
              onPrioritizeLeads={handlePrioritizeLeads}
              isPrioritizing={isPrioritizing}
              workspaceId={user.uid}
              isOnline={isOnline}
            />
          )}

          {activeTab === 'roadmap' && (
            <RoadmapSecurityHub
              milestones={milestones}
              onSeedRoadmap={handleSeedRoadmap}
              onUpdateMilestone={handleUpdateMilestone}
              onCreateMilestone={handleCreateMilestone}
              mfaEnabled={Boolean(userProfile?.mfaEnabled)}
              onToggleMfa={handleToggleMfa}
              e2eePassphrase={e2eePassphrase}
              e2eeFingerprint={userProfile?.e2eeKeyFingerprint || 'STANDARD'}
              onSetE2eePassphrase={handleSetE2eePassphrase}
              backups={backups}
              onCreateBackup={handleCreateBackup}
              onDownloadBackup={handleDownloadBackup}
            />
          )}
        </main>

        {/* Right Collaboration Column */}
        <div className="lg:col-span-3 space-y-6">
          <CollaborationPanel
            connected={collab.connected}
            peers={collab.peers}
            comments={collab.comments}
            events={collab.events}
            onSendComment={collab.sendComment}
          />
        </div>
      </div>
    </div>
  );
}
