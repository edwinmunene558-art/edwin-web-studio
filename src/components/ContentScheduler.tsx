import React, { useState } from 'react';
import { Calendar, CheckCircle2, Clock, Plus, Trash2 } from 'lucide-react';
import type { ContentScheduleRecord, YouTubeChannelRecord } from '../types';

interface ContentSchedulerProps {
  activeChannel: YouTubeChannelRecord | null;
  schedules: ContentScheduleRecord[];
  onCreateSchedule: (input: {
    title: string;
    format: 'video' | 'short';
    scheduledFor: string;
    optimalWindow: string;
    notes: string;
  }) => Promise<void>;
  onUpdateStatus: (schedule: ContentScheduleRecord, nextStatus: 'queued' | 'scheduled' | 'published') => Promise<void>;
  onDeleteSchedule: (scheduleId: string) => Promise<void>;
  isOnline: boolean;
}

const OPTIMAL_WINDOWS = [
  'Tue 17:00 UTC (Peak US/EU Overlap)',
  'Thu 19:30 UTC (High Retention Window)',
  'Sat 15:00 UTC (Weekend Discovery Surge)',
  'Daily 18:00 UTC (Shorts Feed Velocity)',
];

export const ContentScheduler: React.FC<ContentSchedulerProps> = ({
  activeChannel,
  schedules,
  onCreateSchedule,
  onUpdateStatus,
  onDeleteSchedule,
  isOnline,
}) => {
  const [title, setTitle] = useState('');
  const [format, setFormat] = useState<'video' | 'short'>('video');
  const [scheduledFor, setScheduledFor] = useState(
    new Date(Date.now() + 86400000).toISOString().slice(0, 16)
  );
  const [optimalWindow, setOptimalWindow] = useState(OPTIMAL_WINDOWS[0]);
  const [notes, setNotes] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    setSubmitting(true);
    try {
      await onCreateSchedule({
        title: title.trim(),
        format,
        scheduledFor,
        optimalWindow,
        notes: notes.trim(),
      });
      setTitle('');
      setNotes('');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-6">
      <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131A26] p-5 md:p-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-4 border-b border-slate-100 dark:border-slate-800">
          <div>
            <h1 className="text-xl font-semibold text-slate-900 dark:text-slate-100">
              Automated Content Scheduler
            </h1>
            <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
              Queue Videos and Shorts into peak audience windows{activeChannel ? ` for ${activeChannel.channelTitle}` : ''}.
              {!isOnline && ' Offline mode active: new items queue locally and sync automatically.'}
            </p>
          </div>
          <Calendar className="w-5 h-5 text-cyan-500 shrink-0" />
        </div>

        <form onSubmit={(e) => void handleSubmit(e)} className="mt-4 grid grid-cols-1 md:grid-cols-12 gap-3">
          <div className="md:col-span-4">
            <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
              Release Title
            </label>
            <input
              type="text"
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g. Why Creator Funnels Break in 2027"
              className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#0B0F17] px-3 py-2 text-sm text-slate-900 dark:text-slate-100"
            />
          </div>
          <div className="md:col-span-2">
            <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
              Format
            </label>
            <select
              value={format}
              onChange={(e) => setFormat(e.target.value as 'video' | 'short')}
              className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#0B0F17] px-3 py-2 text-sm text-slate-900 dark:text-slate-100"
            >
              <option value="video">Long Video</option>
              <option value="short">YouTube Short</option>
            </select>
          </div>
          <div className="md:col-span-3">
            <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
              Target Publish Date & Time
            </label>
            <input
              type="datetime-local"
              required
              value={scheduledFor}
              onChange={(e) => setScheduledFor(e.target.value)}
              className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#0B0F17] px-3 py-2 text-sm text-slate-900 dark:text-slate-100 font-mono-data"
            />
          </div>
          <div className="md:col-span-3">
            <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
              AI Optimal Window
            </label>
            <select
              value={optimalWindow}
              onChange={(e) => setOptimalWindow(e.target.value)}
              className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#0B0F17] px-3 py-2 text-sm text-slate-900 dark:text-slate-100"
            >
              {OPTIMAL_WINDOWS.map((w) => (
                <option key={w} value={w}>
                  {w}
                </option>
              ))}
            </select>
          </div>
          <div className="md:col-span-10">
            <input
              type="text"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Distribution notes (pinned comment CTA, Shorts remix link, sponsor tag)..."
              className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#0B0F17] px-3 py-2 text-sm text-slate-900 dark:text-slate-100"
            />
          </div>
          <div className="md:col-span-2">
            <button
              type="submit"
              disabled={submitting || !activeChannel}
              className="w-full flex items-center justify-center gap-1.5 rounded-lg bg-cyan-600 px-4 py-2 text-sm font-medium text-white hover:bg-cyan-500 disabled:opacity-50"
            >
              <Plus className="w-4 h-4" />
              Queue Release
            </button>
          </div>
        </form>
        {!activeChannel && (
          <p className="mt-2 text-xs text-amber-600 dark:text-amber-400">
            Link a YouTube channel in Overview first to attach scheduled releases.
          </p>
        )}
      </section>

      <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131A26] p-5 md:p-6">
        <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100 mb-4">
          Publishing Queue ({schedules.length})
        </h2>

        {schedules.length === 0 ? (
          <p className="text-sm text-slate-500 dark:text-slate-400 py-8 text-center">
            No scheduled releases yet. Queue a video above or send one directly from AI Studio.
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800 text-xs font-medium text-slate-500 dark:text-slate-400">
                  <th className="py-2.5 pr-4">Title</th>
                  <th className="py-2.5 px-3">Format</th>
                  <th className="py-2.5 px-3">Scheduled Time</th>
                  <th className="py-2.5 px-3">Optimal Window</th>
                  <th className="py-2.5 px-3">Status</th>
                  <th className="py-2.5 pl-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800 text-sm">
                {schedules.map((item) => {
                  const isLocked = item.status === 'published';
                  return (
                    <tr key={item.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/30">
                      <td className="py-3 pr-4">
                        <p className="font-medium text-slate-900 dark:text-slate-100">{item.title}</p>
                        {item.notes && (
                          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">{item.notes}</p>
                        )}
                      </td>
                      <td className="py-3 px-3 text-xs font-mono-data text-slate-600 dark:text-slate-300">
                        {item.format === 'short' ? 'Short' : 'Video'}
                      </td>
                      <td className="py-3 px-3 text-xs font-mono-data text-slate-600 dark:text-slate-300 whitespace-nowrap">
                        {item.scheduledFor.replace('T', ' ')}
                      </td>
                      <td className="py-3 px-3 text-xs text-slate-600 dark:text-slate-400">
                        {item.optimalWindow}
                      </td>
                      <td className="py-3 px-3">
                        <span className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-800 dark:text-slate-200">
                          {item.status === 'published' ? (
                            <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500" />
                          ) : (
                            <Clock className="w-3.5 h-3.5 text-cyan-500" />
                          )}
                          {item.status === 'queued'
                            ? 'Queued'
                            : item.status === 'scheduled'
                            ? 'Scheduled'
                            : 'Published (Locked)'}
                        </span>
                      </td>
                      <td className="py-3 pl-3 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-2">
                          {!isLocked && (
                            <select
                              value={item.status}
                              onChange={(e) =>
                                void onUpdateStatus(
                                  item,
                                  e.target.value as 'queued' | 'scheduled' | 'published'
                                )
                              }
                              className="rounded-md border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#0B0F17] px-2 py-1 text-xs text-slate-800 dark:text-slate-200"
                              aria-label={`Change status for ${item.title}`}
                            >
                              <option value="queued">Queued</option>
                              <option value="scheduled">Scheduled</option>
                              <option value="published">Mark Published</option>
                            </select>
                          )}
                          <button
                            type="button"
                            onClick={() => void onDeleteSchedule(item.id)}
                            className="p-1.5 text-slate-400 hover:text-rose-500 transition-colors"
                            aria-label={`Delete ${item.title}`}
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
};
