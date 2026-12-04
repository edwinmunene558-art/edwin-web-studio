import React, { useMemo, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  Eye,
  EyeOff,
  Link2,
  RefreshCw,
  SlidersHorizontal,
  Sparkles,
  TrendingUp,
} from 'lucide-react';
import type { ChannelVideoRecord, WidgetId, YouTubeChannelRecord } from '../types';

interface ChannelOverviewProps {
  channels: YouTubeChannelRecord[];
  activeChannel: YouTubeChannelRecord | null;
  onSelectChannel: (channelId: string) => void;
  videos: ChannelVideoRecord[];
  onAnalyzeUrl: (youtubeUrl: string, nicheFocus: string) => Promise<void>;
  isAnalyzing: boolean;
  analyzeError: string | null;
  onReAuditVideo: (video: ChannelVideoRecord) => Promise<void>;
  auditingVideoId: string | null;
  dashboardLayout: WidgetId[];
  onUpdateLayout: (nextLayout: WidgetId[]) => Promise<void>;
  isOnline: boolean;
}

const FALLBACK_IMAGES = [
  '/src/assets/images/thumb_tech_breakdown_1796403787181.jpg',
  '/src/assets/images/thumb_creator_workflow_1796403787675.jpg',
];

const WIDGET_LABELS: Record<WidgetId, string> = {
  kpis: 'Channel KPI Strip & Velocity Chart',
  uploads: 'Latest Uploads & Optimization Reports',
  ai_studio: 'AI Video & Shorts Forecast',
  trends: 'Trend Momentum Overview',
  scheduler: 'Upcoming Schedule Queue',
  crm: 'High-Priority CRM Deals',
  roadmap: 'Delivery Progress Summary',
};

export const ChannelOverview: React.FC<ChannelOverviewProps> = ({
  channels,
  activeChannel,
  onSelectChannel,
  videos,
  onAnalyzeUrl,
  isAnalyzing,
  analyzeError,
  onReAuditVideo,
  auditingVideoId,
  dashboardLayout,
  onUpdateLayout,
  isOnline,
}) => {
  const [youtubeUrl, setYoutubeUrl] = useState(
    activeChannel?.youtubeUrl || 'https://www.youtube.com/@mkbhd'
  );
  const [nicheFocus, setNicheFocus] = useState('Tech reviews, short-form hooks, and subscriber conversion');
  const [selectedVideo, setSelectedVideo] = useState<ChannelVideoRecord | null>(null);
  const [formatFilter, setFormatFilter] = useState<'all' | 'long' | 'short'>('all');
  const [searchTerm, setSearchTerm] = useState('');
  const [customizing, setCustomizing] = useState(false);

  const activeVideo = useMemo(() => {
    if (selectedVideo) {
      return videos.find((v) => v.id === selectedVideo.id) || videos[0] || null;
    }
    return videos[0] || null;
  }, [selectedVideo, videos]);

  const filteredVideos = useMemo(() => {
    return videos.filter((v) => {
      if (formatFilter !== 'all' && v.format !== formatFilter) return false;
      if (searchTerm.trim() && !v.title.toLowerCase().includes(searchTerm.toLowerCase())) return false;
      return true;
    });
  }, [videos, formatFilter, searchTerm]);

  const chartSeries = useMemo(() => {
    const source = videos.slice(0, 6).reverse();
    if (source.length === 0) {
      return [
        { label: 'W1', views: 18400, retention: 58 },
        { label: 'W2', views: 24900, retention: 62 },
        { label: 'W3', views: 31200, retention: 65 },
        { label: 'W4', views: 42800, retention: 71 },
      ];
    }
    return source.map((v, i) => ({
      label: `V${i + 1}`,
      views: Math.max(v.views, 100),
      retention: v.retentionScore,
    }));
  }, [videos]);

  const maxChartViews = Math.max(...chartSeries.map((d) => d.views), 1);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!youtubeUrl.trim()) return;
    await onAnalyzeUrl(youtubeUrl.trim(), nicheFocus.trim());
  };

  const moveWidget = (index: number, delta: -1 | 1) => {
    const target = index + delta;
    if (target < 0 || target >= dashboardLayout.length) return;
    const copy = [...dashboardLayout];
    const [item] = copy.splice(index, 1);
    copy.splice(target, 0, item);
    void onUpdateLayout(copy);
  };

  const toggleWidget = (id: WidgetId) => {
    if (dashboardLayout.includes(id)) {
      if (dashboardLayout.length <= 1) return;
      void onUpdateLayout(dashboardLayout.filter((w) => w !== id));
    } else {
      void onUpdateLayout([...dashboardLayout, id]);
    }
  };

  const allWidgetKeys: WidgetId[] = ['kpis', 'uploads', 'ai_studio', 'trends', 'scheduler', 'crm', 'roadmap'];

  return (
    <div className="space-y-6">
      {/* YouTube Link Intake & AI Agent Trigger */}
      <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131A26] p-5 md:p-6">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <h1 className="text-xl md:text-2xl font-semibold text-slate-900 dark:text-slate-100">
              YouTube Channel Intelligence & Video Optimization
            </h1>
            <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
              Paste any YouTube channel or video URL to pull latest uploads, run AI retention audits, and generate tailored Video & Shorts packages.
            </p>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            {channels.length > 1 && (
              <select
                value={activeChannel?.id || ''}
                onChange={(e) => onSelectChannel(e.target.value)}
                className="rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#0B0F17] px-3 py-2 text-xs font-medium text-slate-800 dark:text-slate-200"
                aria-label="Select linked YouTube channel"
              >
                {channels.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.channelTitle} ({c.handle})
                  </option>
                ))}
              </select>
            )}
            <button
              type="button"
              onClick={() => setCustomizing((prev) => !prev)}
              className="flex items-center gap-2 rounded-lg border border-slate-300 dark:border-slate-700 px-3 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0"
            >
              <SlidersHorizontal className="w-3.5 h-3.5" />
              {customizing ? 'Done Customizing' : 'Customize Layout'}
            </button>
          </div>
        </div>

        <form onSubmit={(e) => void handleSubmit(e)} className="mt-4 grid grid-cols-1 lg:grid-cols-12 gap-3">
          <div className="lg:col-span-5 relative">
            <Link2 className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="url"
              required
              value={youtubeUrl}
              onChange={(e) => setYoutubeUrl(e.target.value)}
              placeholder="https://www.youtube.com/@yourchannel"
              className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#0B0F17] pl-9 pr-3 py-2.5 text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-cyan-500"
            />
          </div>
          <div className="lg:col-span-5">
            <input
              type="text"
              value={nicheFocus}
              onChange={(e) => setNicheFocus(e.target.value)}
              placeholder="Growth objective (e.g. Boost Shorts-to-Long conversion)"
              className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#0B0F17] px-3 py-2.5 text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-cyan-500"
            />
          </div>
          <div className="lg:col-span-2">
            <button
              type="submit"
              disabled={isAnalyzing || !isOnline}
              className="w-full flex items-center justify-center gap-2 rounded-lg bg-cyan-600 px-4 py-2.5 text-sm font-medium text-white hover:bg-cyan-500 disabled:opacity-50 transition-colors whitespace-nowrap"
            >
              <Sparkles className="w-4 h-4" />
              {isAnalyzing ? 'Analyzing...' : 'Analyze Link'}
            </button>
          </div>
        </form>

        {analyzeError && (
          <p className="mt-3 text-xs font-medium text-rose-600 dark:text-rose-400">
            {analyzeError}
          </p>
        )}

        {customizing && (
          <div className="mt-5 pt-4 border-t border-slate-200 dark:border-slate-800">
            <p className="text-xs font-medium text-slate-600 dark:text-slate-400 mb-3">
              Toggle and reorder dashboard modules (persisted to your cloud profile across devices)
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
              {allWidgetKeys.map((widgetId) => {
                const activeIndex = dashboardLayout.indexOf(widgetId);
                const enabled = activeIndex !== -1;
                return (
                  <div
                    key={widgetId}
                    className="flex items-center justify-between rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#0B0F17] px-3 py-2"
                  >
                    <span className="text-xs font-medium text-slate-800 dark:text-slate-200 truncate pr-2">
                      {WIDGET_LABELS[widgetId]}
                    </span>
                    <div className="flex items-center gap-1 shrink-0">
                      {enabled && (
                        <>
                          <button
                            type="button"
                            onClick={() => moveWidget(activeIndex, -1)}
                            disabled={activeIndex === 0}
                            className="p-1 text-slate-500 hover:text-slate-900 dark:hover:text-white disabled:opacity-30"
                            aria-label={`Move ${WIDGET_LABELS[widgetId]} up`}
                          >
                            <ArrowUp className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => moveWidget(activeIndex, 1)}
                            disabled={activeIndex === dashboardLayout.length - 1}
                            className="p-1 text-slate-500 hover:text-slate-900 dark:hover:text-white disabled:opacity-30"
                            aria-label={`Move ${WIDGET_LABELS[widgetId]} down`}
                          >
                            <ArrowDown className="w-3.5 h-3.5" />
                          </button>
                        </>
                      )}
                      <button
                        type="button"
                        onClick={() => toggleWidget(widgetId)}
                        className="p-1 text-slate-500 hover:text-cyan-500"
                        aria-label={`Toggle ${WIDGET_LABELS[widgetId]}`}
                      >
                        {enabled ? <Eye className="w-3.5 h-3.5 text-cyan-500" /> : <EyeOff className="w-3.5 h-3.5" />}
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </section>

      {/* KPI Strip & Real-Time Velocity Chart */}
      {dashboardLayout.includes('kpis') && (
        <section className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
          <div className="lg:col-span-5 grid grid-cols-2 gap-4">
            <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131A26] p-4">
              <p className="text-xs text-slate-500 dark:text-slate-400">Subscribers</p>
              <p className="mt-2 text-2xl font-semibold font-mono-data text-slate-900 dark:text-slate-100">
                {activeChannel ? activeChannel.subscriberCount.toLocaleString() : '—'}
              </p>
              <p className="mt-1 text-xs text-emerald-600 dark:text-emerald-400">
                {activeChannel ? activeChannel.handle : 'Link a YouTube URL'}
              </p>
            </div>
            <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131A26] p-4">
              <p className="text-xs text-slate-500 dark:text-slate-400">Total Channel Views</p>
              <p className="mt-2 text-2xl font-semibold font-mono-data text-slate-900 dark:text-slate-100">
                {activeChannel ? activeChannel.totalViews.toLocaleString() : '—'}
              </p>
              <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                {activeChannel ? `${activeChannel.videoCount.toLocaleString()} uploads` : 'Awaiting sync'}
              </p>
            </div>
            <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131A26] p-4">
              <p className="text-xs text-slate-500 dark:text-slate-400">Engagement Rate</p>
              <p className="mt-2 text-2xl font-semibold font-mono-data text-slate-900 dark:text-slate-100">
                {activeChannel ? `${activeChannel.engagementRate.toFixed(1)}%` : '—'}
              </p>
              <p className="mt-1 text-xs text-cyan-600 dark:text-cyan-400">
                Likes + comments / views
              </p>
            </div>
            <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131A26] p-4">
              <p className="text-xs text-slate-500 dark:text-slate-400">Avg. Retention Score</p>
              <p className="mt-2 text-2xl font-semibold font-mono-data text-slate-900 dark:text-slate-100">
                {videos.length > 0
                  ? `${Math.round(videos.reduce((s, v) => s + v.retentionScore, 0) / videos.length)}%`
                  : '—'}
              </p>
              <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                Across {videos.length} audited videos
              </p>
            </div>
          </div>

          <div className="lg:col-span-7 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131A26] p-5 flex flex-col justify-between">
            <div className="flex items-center justify-between mb-3">
              <div>
                <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                  Recent Upload Performance & Retention Curve
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Views per recent release compared against retention benchmark
                </p>
              </div>
              <TrendingUp className="w-4 h-4 text-cyan-500" />
            </div>
            <div className="h-36 flex items-end gap-4 pt-4 border-t border-slate-100 dark:border-slate-800/80">
              {chartSeries.map((bar) => {
                const heightPct = Math.max(14, Math.round((bar.views / maxChartViews) * 100));
                return (
                  <div key={bar.label} className="flex-1 flex flex-col items-center gap-1.5 h-full justify-end">
                    <span className="text-[11px] font-mono-data text-slate-500 dark:text-slate-400">
                      {bar.views >= 1000 ? `${(bar.views / 1000).toFixed(1)}k` : bar.views}
                    </span>
                    <div className="w-full max-w-[44px] bg-slate-100 dark:bg-slate-800/70 rounded-t-md flex items-end h-20 overflow-hidden">
                      <div
                        className="w-full bg-cyan-500/85 rounded-t-md transition-all"
                        style={{ height: `${heightPct}%` }}
                      />
                    </div>
                    <div className="text-[11px] font-mono-data text-slate-600 dark:text-slate-300">
                      {bar.label} · {bar.retention}%
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </section>
      )}

      {/* Latest Uploads & Per-Video Optimization Report */}
      {dashboardLayout.includes('uploads') && (
        <section className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
          <div className="xl:col-span-7 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131A26] p-5">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4">
              <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                Latest Video Uploads
              </h2>
              <div className="flex flex-wrap items-center gap-2">
                <input
                  type="search"
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  placeholder="Filter titles..."
                  className="rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#0B0F17] px-2.5 py-1.5 text-xs text-slate-900 dark:text-slate-100 w-36"
                />
                <div className="flex items-center gap-1 p-1 bg-slate-100 dark:bg-[#0B0F17] rounded-lg">
                  {(['all', 'long', 'short'] as const).map((tab) => (
                    <button
                      key={tab}
                      type="button"
                      onClick={() => setFormatFilter(tab)}
                      className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                        formatFilter === tab
                          ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-sm'
                          : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                      }`}
                    >
                      {tab === 'all' ? 'All' : tab === 'long' ? 'Videos' : 'Shorts'}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {filteredVideos.length === 0 ? (
              <div className="py-10 text-center border border-dashed border-slate-200 dark:border-slate-800 rounded-lg">
                <p className="text-sm text-slate-600 dark:text-slate-400">
                  No video uploads loaded yet. Enter a YouTube link above to fetch uploads and generate optimization audits.
                </p>
              </div>
            ) : (
              <div className="divide-y divide-slate-100 dark:divide-slate-800">
                {filteredVideos.map((video, idx) => {
                  const isSelected = activeVideo?.id === video.id;
                  const fallbackSrc = FALLBACK_IMAGES[idx % FALLBACK_IMAGES.length];
                  return (
                    <button
                      key={video.id}
                      type="button"
                      onClick={() => setSelectedVideo(video)}
                      className={`w-full text-left py-3.5 px-2.5 rounded-lg flex items-start gap-3.5 transition-colors ${
                        isSelected
                          ? 'bg-cyan-50/70 dark:bg-cyan-950/25'
                          : 'hover:bg-slate-50 dark:hover:bg-slate-800/40'
                      }`}
                    >
                      <img
                        src={video.thumbnailUrl || fallbackSrc}
                        alt={video.title}
                        referrerPolicy="no-referrer"
                        onError={(e) => {
                          e.currentTarget.src = fallbackSrc;
                        }}
                        className="w-28 h-16 object-cover rounded-md shrink-0 bg-slate-800"
                      />
                      <div className="min-w-0 flex-1">
                        <p className="text-sm font-medium text-slate-900 dark:text-slate-100 line-clamp-2">
                          {video.title}
                        </p>
                        <div className="mt-1.5 flex flex-wrap items-center gap-2 text-xs text-slate-500 dark:text-slate-400 font-mono-data">
                          <span>{video.format === 'short' ? 'Short' : 'Video'}</span>
                          <span aria-hidden="true">·</span>
                          <span>{video.views.toLocaleString()} views</span>
                          <span aria-hidden="true">·</span>
                          <span>Retention {video.retentionScore}%</span>
                          <span aria-hidden="true">·</span>
                          <span>CTR {video.ctrEstimate}%</span>
                        </div>
                      </div>
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          {/* Right Pane: Automated Content Optimization Report */}
          <div className="xl:col-span-5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131A26] p-5">
            <div className="flex items-center justify-between gap-2 pb-3 border-b border-slate-100 dark:border-slate-800">
              <div>
                <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                  Automated Optimization Report
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Per-video AI diagnosis & title tests
                </p>
              </div>
              {activeVideo && (
                <button
                  type="button"
                  disabled={auditingVideoId === activeVideo.id || !isOnline}
                  onClick={() => void onReAuditVideo(activeVideo)}
                  className="flex items-center gap-1.5 rounded-lg border border-slate-300 dark:border-slate-700 px-3 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-50 whitespace-nowrap"
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${auditingVideoId === activeVideo.id ? 'animate-spin' : ''}`} />
                  Refresh Audit
                </button>
              )}
            </div>

            {activeVideo ? (
              <div className="mt-4 space-y-4">
                <div>
                  <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                    {activeVideo.title}
                  </h3>
                  <p className="mt-1 text-xs font-mono-data text-slate-500 dark:text-slate-400">
                    {activeVideo.likes.toLocaleString()} likes · {activeVideo.comments.toLocaleString()} comments · Retention {activeVideo.retentionScore}% · Est. CTR {activeVideo.ctrEstimate}%
                  </p>
                </div>

                <div>
                  <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
                    Executive Diagnosis
                  </p>
                  <p className="mt-1 text-sm text-slate-700 dark:text-slate-300 leading-relaxed">
                    {activeVideo.optimizationSummary}
                  </p>
                </div>

                <div>
                  <p className="text-xs font-medium text-slate-500 dark:text-slate-400 mb-1.5">
                    Recommended A/B Title Variants
                  </p>
                  <ul className="space-y-1.5">
                    {activeVideo.recommendedTitles.map((t, idx) => (
                      <li
                        key={idx}
                        className="text-xs text-slate-800 dark:text-slate-200 bg-slate-50 dark:bg-[#0B0F17] border border-slate-200 dark:border-slate-800 rounded-md px-3 py-2"
                      >
                        {idx + 1}. {t}
                      </li>
                    ))}
                  </ul>
                </div>

                <div>
                  <p className="text-xs font-medium text-slate-500 dark:text-slate-400 mb-1.5">
                    Priority Growth Actions
                  </p>
                  <ul className="space-y-1.5 text-xs text-slate-700 dark:text-slate-300 list-disc pl-4">
                    {activeVideo.growthActions.map((act, idx) => (
                      <li key={idx}>{act}</li>
                    ))}
                  </ul>
                </div>
              </div>
            ) : (
              <p className="mt-6 text-sm text-slate-500 dark:text-slate-400">
                Select a video on the left to inspect its automated optimization report.
              </p>
            )}
          </div>
        </section>
      )}
    </div>
  );
};
