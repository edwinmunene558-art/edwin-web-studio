import React, { useState } from 'react';
import { MessageSquare, Send, Users } from 'lucide-react';
import type { MilestoneBroadcastEvent, PeerPresence, RoomComment } from '../hooks/useCollaborationRoom';

interface CollaborationPanelProps {
  connected: boolean;
  peers: PeerPresence[];
  comments: RoomComment[];
  events: MilestoneBroadcastEvent[];
  onSendComment: (text: string, target: string) => void;
}

export const CollaborationPanel: React.FC<CollaborationPanelProps> = ({
  connected,
  peers,
  comments,
  events,
  onSendComment,
}) => {
  const [text, setText] = useState('');
  const [target, setTarget] = useState('Optimization Audit');

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!text.trim()) return;
    onSendComment(text, target);
    setText('');
  };

  return (
    <aside className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131A26] p-4 space-y-4">
      <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-slate-800">
        <div className="flex items-center gap-2">
          <Users className="w-4 h-4 text-cyan-500" />
          <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
            Live Team Collaboration
          </h2>
        </div>
        <span className="inline-flex items-center gap-1.5 text-[11px] font-mono-data text-slate-500 dark:text-slate-400">
          {connected && <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />}
          {connected ? `${peers.length} live` : 'Reconnecting'}
        </span>
      </div>

      {/* Active Peers */}
      <div className="space-y-1.5">
        <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
          Active Workspace Members
        </p>
        <div className="flex flex-wrap gap-2 text-xs text-slate-700 dark:text-slate-300">
          {peers.length === 0 ? (
            <span className="text-slate-400">Waiting for team peers...</span>
          ) : (
            peers.map((p) => (
              <span key={p.clientId} className="font-mono-data">
                {p.userName} ({p.activeTab})
              </span>
            ))
          )}
        </div>
      </div>

      {/* Automated Milestone Notifications */}
      {events.length > 0 && (
        <div className="pt-2 border-t border-slate-100 dark:border-slate-800 space-y-1.5">
          <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
            Milestone Activity Feed
          </p>
          <div className="space-y-1 max-h-24 overflow-y-auto text-xs text-slate-600 dark:text-slate-300">
            {events.slice(-4).map((ev) => (
              <p key={ev.id} className="truncate">
                {ev.message}
              </p>
            ))}
          </div>
        </div>
      )}

      {/* Real-Time Comments */}
      <div className="pt-2 border-t border-slate-100 dark:border-slate-800 space-y-2.5">
        <div className="flex items-center gap-1.5 text-[11px] font-medium text-slate-500 dark:text-slate-400">
          <MessageSquare className="w-3.5 h-3.5" />
          Team Review Stream
        </div>
        <div className="space-y-2 max-h-48 overflow-y-auto pr-1">
          {comments.length === 0 ? (
            <p className="text-xs text-slate-400">
              Post a review note to sync instantaneously across connected teammates.
            </p>
          ) : (
            comments.map((c) => (
              <div
                key={c.id}
                className="rounded-lg bg-slate-50 dark:bg-[#0B0F17] border border-slate-200 dark:border-slate-800 p-2.5 text-xs"
              >
                <p className="font-medium text-slate-900 dark:text-slate-100">
                  {c.author} <span className="font-normal text-slate-400">· {c.target}</span>
                </p>
                <p className="mt-1 text-slate-700 dark:text-slate-300">{c.text}</p>
              </div>
            ))
          )}
        </div>

        <form onSubmit={handleSubmit} className="space-y-2">
          <select
            value={target}
            onChange={(e) => setTarget(e.target.value)}
            className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#0B0F17] px-2.5 py-1.5 text-xs text-slate-800 dark:text-slate-200"
          >
            <option value="Optimization Audit">Optimization Audit</option>
            <option value="Shorts Script">Shorts Script</option>
            <option value="Release Schedule">Release Schedule</option>
            <option value="Roadmap Milestone">Roadmap Milestone</option>
          </select>
          <div className="flex gap-2">
            <input
              type="text"
              value={text}
              onChange={(e) => setText(e.target.value)}
              placeholder="Write team note..."
              className="flex-1 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#0B0F17] px-2.5 py-1.5 text-xs text-slate-900 dark:text-slate-100"
            />
            <button
              type="submit"
              disabled={!connected}
              className="rounded-lg bg-cyan-600 px-3 py-1.5 text-white hover:bg-cyan-500 disabled:opacity-40"
              aria-label="Send comment"
            >
              <Send className="w-3.5 h-3.5" />
            </button>
          </div>
        </form>
      </div>
    </aside>
  );
};
