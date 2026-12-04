import React, { useEffect, useRef, useState } from 'react';
import { CalendarPlus, Download, Film, Pause, Play, Sparkles, TrendingUp } from 'lucide-react';
import type { GeneratedAssetRecord, TrendForecastItem, YouTubeChannelRecord } from '../types';

interface AiContentStudioProps {
  activeChannel: YouTubeChannelRecord | null;
  generatedAssets: GeneratedAssetRecord[];
  trends: TrendForecastItem[];
  trendSummary: string;
  onRunTrendForecast: () => Promise<void>;
  isForecasting: boolean;
  onScheduleIdea: (title: string, format: 'video' | 'short', optimalWindow: string) => Promise<void>;
  isOnline: boolean;
}

export const AiContentStudio: React.FC<AiContentStudioProps> = ({
  activeChannel,
  generatedAssets,
  trends,
  trendSummary,
  onRunTrendForecast,
  isForecasting,
  onScheduleIdea,
  isOnline,
}) => {
  const [selectedAssetId, setSelectedAssetId] = useState<string | null>(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [progressSec, setProgressSec] = useState(0);
  const [exportingReel, setExportingReel] = useState(false);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  const activeAsset =
    generatedAssets.find((a) => a.id === selectedAssetId) || generatedAssets[0] || null;

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || !activeAsset) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const w = activeAsset.kind === 'short' ? 360 : 640;
    const h = activeAsset.kind === 'short' ? 640 : 360;
    canvas.width = w;
    canvas.height = h;

    const drawFrame = (sec: number) => {
      ctx.fillStyle = '#0B0F17';
      ctx.fillRect(0, 0, w, h);

      // Accent gradient band
      const grad = ctx.createLinearGradient(0, 0, w, h);
      grad.addColorStop(0, 'rgba(6, 182, 212, 0.28)');
      grad.addColorStop(1, 'rgba(15, 23, 42, 0.92)');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, w, h);

      // Subtle animated grid line
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.08)';
      ctx.lineWidth = 1;
      const offset = (sec * 24) % 40;
      for (let x = -40 + offset; x < w; x += 40) {
        ctx.beginPath();
        ctx.moveTo(x, 0);
        ctx.lineTo(x, h);
        ctx.stroke();
      }

      // Header tag
      ctx.fillStyle = '#06B6D4';
      ctx.font = '600 13px "JetBrains Mono", monospace';
      ctx.fillText(
        `${activeAsset.kind === 'short' ? 'YOUTUBE SHORT · 9:16' : 'LONG VIDEO · 16:9'} · ${sec.toFixed(1)}s`,
        24,
        36
      );

      // Title & Hook kinetic card
      ctx.fillStyle = '#F8FAFC';
      ctx.font = '700 20px "Plus Jakarta Sans", sans-serif';
      const words = (sec < 3 ? activeAsset.hook : activeAsset.title).split(' ');
      let line = '';
      let y = h * 0.38;
      for (const word of words) {
        const testLine = line + word + ' ';
        if (ctx.measureText(testLine).width > w - 48) {
          ctx.fillText(line.trim(), 24, y);
          line = word + ' ';
          y += 28;
        } else {
          line = testLine;
        }
      }
      if (line) ctx.fillText(line.trim(), 24, y);

      // Bottom projection bar
      ctx.fillStyle = '#94A3B8';
      ctx.font = '500 12px "JetBrains Mono", monospace';
      ctx.fillText(
        `Est. Views: ${activeAsset.projectedViews.toLocaleString()}   Est. Subs: +${activeAsset.projectedSubscribers.toLocaleString()}`,
        24,
        h - 24
      );
    };

    drawFrame(progressSec);
  }, [activeAsset, progressSec]);

  useEffect(() => {
    if (!isPlaying) return;
    const id = window.setInterval(() => {
      setProgressSec((prev) => (prev >= 8 ? 0 : Number((prev + 0.1).toFixed(1))));
    }, 100);
    return () => clearInterval(id);
  }, [isPlaying]);

  const handleExportStoryboardWebM = async () => {
    const canvas = canvasRef.current;
    if (!canvas || !activeAsset || typeof MediaRecorder === 'undefined') return;
    setExportingReel(true);
    setIsPlaying(true);
    try {
      const stream = canvas.captureStream(24);
      const recorder = new MediaRecorder(stream, { mimeType: 'video/webm' });
      const chunks: BlobPart[] = [];
      recorder.ondataavailable = (e) => {
        if (e.data.size > 0) chunks.push(e.data);
      };
      recorder.onstop = () => {
        const blob = new Blob(chunks, { type: 'video/webm' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `${activeAsset.kind}-storyboard-${Date.now()}.webm`;
        a.click();
        URL.revokeObjectURL(url);
        setExportingReel(false);
        setIsPlaying(false);
      };
      recorder.start();
      setTimeout(() => {
        if (recorder.state !== 'inactive') recorder.stop();
      }, 3200);
    } catch {
      setExportingReel(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* AI Video & Short Production Packages */}
      <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131A26] p-5 md:p-6">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-4 border-b border-slate-100 dark:border-slate-800">
          <div>
            <h1 className="text-xl font-semibold text-slate-900 dark:text-slate-100">
              AI Video & Shorts Agent Studio
            </h1>
            <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
              Generated scripts, kinetic storyboard reels, and subscriber/view forecasts tailored for{' '}
              {activeChannel ? activeChannel.channelTitle : 'your channel'}.
            </p>
          </div>
        </div>

        {generatedAssets.length === 0 ? (
          <div className="py-12 text-center">
            <Film className="w-8 h-8 text-slate-400 mx-auto mb-2" />
            <p className="text-sm text-slate-600 dark:text-slate-400">
              Analyze a YouTube channel link in Overview to generate tailored Video and Shorts production packages.
            </p>
          </div>
        ) : (
          <div className="mt-5 grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            <div className="lg:col-span-5 space-y-3">
              {generatedAssets.map((asset) => {
                const selected = activeAsset?.id === asset.id;
                return (
                  <button
                    key={asset.id}
                    type="button"
                    onClick={() => {
                      setSelectedAssetId(asset.id);
                      setProgressSec(0);
                    }}
                    className={`w-full text-left rounded-xl border p-4 transition-colors ${
                      selected
                        ? 'border-cyan-500 bg-cyan-50/50 dark:bg-cyan-950/20'
                        : 'border-slate-200 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800/40'
                    }`}
                  >
                    <p className="text-xs font-mono-data text-cyan-600 dark:text-cyan-400">
                      {asset.kind === 'short' ? 'YouTube Short (9:16)' : 'Long-Form Video (16:9)'}
                    </p>
                    <h3 className="mt-1 text-sm font-semibold text-slate-900 dark:text-slate-100">
                      {asset.title}
                    </h3>
                    <p className="mt-2 text-xs font-mono-data text-slate-600 dark:text-slate-400">
                      Projected Views: {asset.projectedViews.toLocaleString()} · Projected Subs: +
                      {asset.projectedSubscribers.toLocaleString()}
                    </p>
                  </button>
                );
              })}
            </div>

            {activeAsset && (
              <div className="lg:col-span-7 space-y-4">
                <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-950 p-4 flex flex-col items-center">
                  <canvas
                    ref={canvasRef}
                    className={`rounded-lg border border-slate-800 ${
                      activeAsset.kind === 'short' ? 'max-h-80 w-auto' : 'w-full max-w-xl h-auto'
                    }`}
                  />
                  <div className="mt-3 w-full flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => setIsPlaying((p) => !p)}
                        className="flex items-center gap-1.5 rounded-lg bg-cyan-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-cyan-500"
                      >
                        {isPlaying ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
                        {isPlaying ? 'Pause' : 'Play Preview'}
                      </button>
                      <span className="text-xs font-mono-data text-slate-400">
                        {progressSec.toFixed(1)}s / 8.0s
                      </span>
                    </div>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        disabled={exportingReel}
                        onClick={() => void handleExportStoryboardWebM()}
                        className="flex items-center gap-1.5 rounded-lg border border-slate-700 px-3 py-1.5 text-xs font-medium text-slate-200 hover:bg-slate-800 disabled:opacity-50"
                      >
                        <Download className="w-3.5 h-3.5" />
                        {exportingReel ? 'Rendering...' : 'Export WebM Reel'}
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          void onScheduleIdea(
                            activeAsset.title,
                            activeAsset.kind,
                            activeAsset.kind === 'short' ? 'Daily 18:00 UTC' : 'Thu 17:00 UTC'
                          )
                        }
                        className="flex items-center gap-1.5 rounded-lg border border-slate-700 px-3 py-1.5 text-xs font-medium text-slate-200 hover:bg-slate-800"
                      >
                        <CalendarPlus className="w-3.5 h-3.5" />
                        Add to Schedule
                      </button>
                    </div>
                  </div>
                </div>

                <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#0B0F17] p-4 space-y-3">
                  <div>
                    <p className="text-xs font-medium text-slate-500 dark:text-slate-400">Opening Hook</p>
                    <p className="mt-1 text-sm text-slate-900 dark:text-slate-100">{activeAsset.hook}</p>
                  </div>
                  <div>
                    <p className="text-xs font-medium text-slate-500 dark:text-slate-400">Production Script</p>
                    <p className="mt-1 text-xs text-slate-700 dark:text-slate-300 whitespace-pre-line leading-relaxed">
                      {activeAsset.script}
                    </p>
                  </div>
                  <div>
                    <p className="text-xs font-medium text-slate-500 dark:text-slate-400">Storyboard & Art Direction</p>
                    <p className="mt-1 text-xs text-slate-600 dark:text-slate-400">{activeAsset.storyboardSummary}</p>
                  </div>
                </div>
              </div>
            )}
          </div>
        )}
      </section>

      {/* AI-Driven Trend Forecasting Tool */}
      <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131A26] p-5 md:p-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-slate-100 dark:border-slate-800">
          <div>
            <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
              AI Trend Forecasting & Retention Triggers
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Live search-grounded topic momentum for sustained audience retention
            </p>
          </div>
          <button
            type="button"
            disabled={isForecasting || !isOnline}
            onClick={() => void onRunTrendForecast()}
            className="flex items-center gap-2 rounded-lg bg-cyan-600 px-4 py-2 text-xs font-medium text-white hover:bg-cyan-500 disabled:opacity-50 whitespace-nowrap"
          >
            <Sparkles className="w-3.5 h-3.5" />
            {isForecasting ? 'Forecasting...' : 'Run Trend Forecast'}
          </button>
        </div>

        {trendSummary && (
          <p className="mt-4 text-sm text-slate-700 dark:text-slate-300 leading-relaxed">
            {trendSummary}
          </p>
        )}

        {trends.length === 0 ? (
          <div className="py-8 text-center">
            <TrendingUp className="w-7 h-7 text-slate-400 mx-auto mb-2" />
            <p className="text-sm text-slate-500 dark:text-slate-400">
              Click Run Trend Forecast to discover breakout topics and retention angles for your niche.
            </p>
          </div>
        ) : (
          <div className="mt-4 grid grid-cols-1 md:grid-cols-2 gap-4">
            {trends.map((item, idx) => (
              <div
                key={idx}
                className="rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#0B0F17] p-4 flex flex-col justify-between"
              >
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                      {item.topic}
                    </h3>
                    <span className="text-xs font-mono-data text-cyan-600 dark:text-cyan-400 shrink-0">
                      {item.momentumScore}/100
                    </span>
                  </div>
                  <p className="mt-1 text-xs font-mono-data text-slate-500 dark:text-slate-400">
                    {item.formatFit} · {item.predictedRetentionLift} · {item.optimalPublishWindow}
                  </p>
                  <p className="mt-2 text-xs text-slate-700 dark:text-slate-300 leading-relaxed">
                    {item.recommendedAngle}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() =>
                    void onScheduleIdea(
                      item.topic,
                      item.formatFit.toLowerCase().includes('short') ? 'short' : 'video',
                      item.optimalPublishWindow
                    )
                  }
                  className="mt-3 self-start text-xs font-medium text-cyan-600 dark:text-cyan-400 hover:underline"
                >
                  Queue into Automated Scheduler →
                </button>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
};
