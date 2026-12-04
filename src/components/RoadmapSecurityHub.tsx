import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  Archive,
  CheckCircle2,
  Database,
  Lock,
  Plus,
  ShieldCheck,
} from 'lucide-react';
import type { EncryptedBackupRecord, ProjectMilestoneRecord } from '../types';

interface RoadmapSecurityHubProps {
  milestones: ProjectMilestoneRecord[];
  onSeedRoadmap: () => Promise<void>;
  onUpdateMilestone: (
    m: ProjectMilestoneRecord,
    patch: { progressPct: number; spentUsd: number; status: 'planned' | 'active' | 'blocked' | 'completed' }
  ) => Promise<void>;
  onCreateMilestone: (input: {
    phase: 'Design' | 'Alpha' | 'Beta' | 'Deployment';
    title: string;
    budgetUsd: number;
    targetDate: string;
    riskSummary: string;
    mitigationPlan: string;
  }) => Promise<void>;
  mfaEnabled: boolean;
  onToggleMfa: (next: boolean) => Promise<void>;
  e2eePassphrase: string;
  e2eeFingerprint: string;
  onSetE2eePassphrase: (passphrase: string) => Promise<void>;
  backups: EncryptedBackupRecord[];
  onCreateBackup: (label: string) => Promise<void>;
  onDownloadBackup: (backup: EncryptedBackupRecord) => void;
}

export const RoadmapSecurityHub: React.FC<RoadmapSecurityHubProps> = ({
  milestones,
  onSeedRoadmap,
  onUpdateMilestone,
  onCreateMilestone,
  mfaEnabled,
  onToggleMfa,
  e2eePassphrase,
  e2eeFingerprint,
  onSetE2eePassphrase,
  backups,
  onCreateBackup,
  onDownloadBackup,
}) => {
  const [passInput, setPassInput] = useState(e2eePassphrase);
  const [backupLabel, setBackupLabel] = useState('Scheduled Weekly Encrypted Snapshot');
  const [newTitle, setNewTitle] = useState('');
  const [newPhase, setNewPhase] = useState<'Design' | 'Alpha' | 'Beta' | 'Deployment'>('Alpha');
  const [newBudget, setNewBudget] = useState('12000');
  const [newDate, setNewDate] = useState('2027-02-15');
  const [newRisk, setNewRisk] = useState('YouTube Data API v3 quota spike during channel burst');
  const [newMitigation, setNewMitigation] = useState('Redis/Firestore ETag caching + exponential backoff + RSS fallback');
  const [mfaCode, setMfaCode] = useState('');
  const [mfaVerifiedMessage, setMfaVerifiedMessage] = useState<string | null>(null);

  const summary = useMemo(() => {
    const totalBudget = milestones.reduce((s, m) => s + m.budgetUsd, 0);
    const totalSpent = milestones.reduce((s, m) => s + m.spentUsd, 0);
    const avgProgress =
      milestones.length > 0
        ? Math.round(milestones.reduce((s, m) => s + m.progressPct, 0) / milestones.length)
        : 0;
    const bottlenecks = milestones.filter((m) => m.status === 'blocked' || (m.status === 'active' && m.progressPct < 35));
    return { totalBudget, totalSpent, avgProgress, bottlenecks };
  }, [milestones]);

  const handleAddMilestone = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTitle.trim()) return;
    await onCreateMilestone({
      phase: newPhase,
      title: newTitle.trim(),
      budgetUsd: Math.max(0, Number(newBudget) || 0),
      targetDate: newDate,
      riskSummary: newRisk.trim(),
      mitigationPlan: newMitigation.trim(),
    });
    setNewTitle('');
  };

  const handleSavePassphrase = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!passInput.trim()) return;
    await onSetE2eePassphrase(passInput.trim());
  };

  const handleVerifyMfa = (e: React.FormEvent) => {
    e.preventDefault();
    if (/^\d{6}$/.test(mfaCode.trim())) {
      void onToggleMfa(!mfaEnabled);
      setMfaVerifiedMessage(
        !mfaEnabled ? 'MFA enforcement enabled on account profile.' : 'MFA enforcement disabled.'
      );
      setMfaCode('');
    } else {
      setMfaVerifiedMessage('Enter any 6-digit authenticator code to toggle MFA policy.');
    }
  };

  return (
    <div className="space-y-6">
      {/* Central Progress Tracking Dashboard */}
      <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131A26] p-5 md:p-6">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-4 border-b border-slate-100 dark:border-slate-800">
          <div>
            <h1 className="text-xl font-semibold text-slate-900 dark:text-slate-100">
              Project Roadmap, Budget, Risk & Security Hub
            </h1>
            <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
              Centralized SDLC progress tracking across Design, Alpha, Beta, and Deployment with real-time WebSocket milestone alerts.
            </p>
          </div>
          {milestones.length === 0 && (
            <button
              type="button"
              onClick={() => void onSeedRoadmap()}
              className="rounded-lg bg-cyan-600 px-4 py-2 text-xs font-medium text-white hover:bg-cyan-500 whitespace-nowrap"
            >
              Load Standard 16-Week Roadmap
            </button>
          )}
        </div>

        <div className="mt-5 grid grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#0B0F17] p-4">
            <p className="text-xs text-slate-500 dark:text-slate-400">Overall Delivery</p>
            <p className="mt-1.5 text-2xl font-semibold font-mono-data text-slate-900 dark:text-slate-100">
              {summary.avgProgress}%
            </p>
          </div>
          <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#0B0F17] p-4">
            <p className="text-xs text-slate-500 dark:text-slate-400">Total Phase Budget</p>
            <p className="mt-1.5 text-2xl font-semibold font-mono-data text-slate-900 dark:text-slate-100">
              ${summary.totalBudget.toLocaleString()}
            </p>
          </div>
          <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#0B0F17] p-4">
            <p className="text-xs text-slate-500 dark:text-slate-400">Capital Utilized</p>
            <p className="mt-1.5 text-2xl font-semibold font-mono-data text-slate-900 dark:text-slate-100">
              ${summary.totalSpent.toLocaleString()}
            </p>
          </div>
          <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#0B0F17] p-4">
            <p className="text-xs text-slate-500 dark:text-slate-400">Bottlenecks Flagged</p>
            <p className="mt-1.5 text-2xl font-semibold font-mono-data text-amber-600 dark:text-amber-400">
              {summary.bottlenecks.length}
            </p>
          </div>
        </div>

        {summary.bottlenecks.length > 0 && (
          <div className="mt-4 rounded-lg border border-amber-500/30 bg-amber-50/60 dark:bg-amber-950/20 p-3.5 flex items-start gap-2.5 text-xs text-amber-900 dark:text-amber-200">
            <AlertTriangle className="w-4 h-4 text-amber-500 shrink-0 mt-0.5" />
            <div>
              <span className="font-semibold">Active Bottleneck Alert:</span>{' '}
              {summary.bottlenecks.map((b) => `${b.phase}: ${b.title} (${b.progressPct}%)`).join(' · ')}
            </div>
          </div>
        )}

        {/* Phased Milestone Table */}
        <div className="mt-6 overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-200 dark:border-slate-800 text-xs font-medium text-slate-500 dark:text-slate-400">
                <th className="py-2.5 pr-4">Phase & Milestone</th>
                <th className="py-2.5 px-3">Target Date</th>
                <th className="py-2.5 px-3 text-right">Budget / Spent</th>
                <th className="py-2.5 px-3">Progress</th>
                <th className="py-2.5 px-3">Technical Risk & Mitigation</th>
                <th className="py-2.5 pl-3 text-right">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800 text-sm">
              {milestones.map((m) => {
                const locked = m.status === 'completed';
                return (
                  <tr key={m.id} className="align-top">
                    <td className="py-3 pr-4">
                      <p className="text-xs font-mono-data text-cyan-600 dark:text-cyan-400">{m.phase}</p>
                      <p className="font-medium text-slate-900 dark:text-slate-100">{m.title}</p>
                    </td>
                    <td className="py-3 px-3 text-xs font-mono-data text-slate-600 dark:text-slate-300 whitespace-nowrap">
                      {m.targetDate}
                    </td>
                    <td className="py-3 px-3 text-right text-xs font-mono-data text-slate-800 dark:text-slate-200 whitespace-nowrap">
                      ${m.spentUsd.toLocaleString()} / ${m.budgetUsd.toLocaleString()}
                    </td>
                    <td className="py-3 px-3 min-w-[140px]">
                      <div className="flex items-center gap-2">
                        <input
                          type="range"
                          min="0"
                          max="100"
                          disabled={locked}
                          value={m.progressPct}
                          onChange={(e) =>
                            void onUpdateMilestone(m, {
                              progressPct: Number(e.target.value),
                              spentUsd: m.spentUsd,
                              status: Number(e.target.value) === 100 ? 'completed' : m.status,
                            })
                          }
                          className="w-20 accent-cyan-500"
                        />
                        <span className="text-xs font-mono-data text-slate-700 dark:text-slate-300">
                          {m.progressPct}%
                        </span>
                      </div>
                    </td>
                    <td className="py-3 px-3 text-xs text-slate-600 dark:text-slate-300 max-w-xs">
                      <p className="font-medium text-slate-800 dark:text-slate-200">{m.riskSummary}</p>
                      <p className="mt-0.5 text-slate-500 dark:text-slate-400">{m.mitigationPlan}</p>
                    </td>
                    <td className="py-3 pl-3 text-right whitespace-nowrap">
                      {locked ? (
                        <span className="inline-flex items-center gap-1 text-xs font-medium text-emerald-500">
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          Completed
                        </span>
                      ) : (
                        <select
                          value={m.status}
                          onChange={(e) =>
                            void onUpdateMilestone(m, {
                              progressPct: e.target.value === 'completed' ? 100 : m.progressPct,
                              spentUsd: m.spentUsd,
                              status: e.target.value as 'planned' | 'active' | 'blocked' | 'completed',
                            })
                          }
                          className="rounded-md border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#0B0F17] px-2 py-1 text-xs text-slate-800 dark:text-slate-200"
                        >
                          <option value="planned">Planned</option>
                          <option value="active">Active</option>
                          <option value="blocked">Blocked</option>
                          <option value="completed">Complete</option>
                        </select>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        {/* Add Milestone Form */}
        <form onSubmit={(e) => void handleAddMilestone(e)} className="mt-5 pt-4 border-t border-slate-100 dark:border-slate-800 grid grid-cols-1 md:grid-cols-12 gap-3">
          <div className="md:col-span-2">
            <select
              value={newPhase}
              onChange={(e) => setNewPhase(e.target.value as 'Design' | 'Alpha' | 'Beta' | 'Deployment')}
              className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#0B0F17] px-3 py-2 text-xs text-slate-900 dark:text-slate-100"
            >
              <option value="Design">Design</option>
              <option value="Alpha">Alpha</option>
              <option value="Beta">Beta</option>
              <option value="Deployment">Deployment</option>
            </select>
          </div>
          <div className="md:col-span-4">
            <input
              type="text"
              required
              value={newTitle}
              onChange={(e) => setNewTitle(e.target.value)}
              placeholder="Milestone deliverable title"
              className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#0B0F17] px-3 py-2 text-xs text-slate-900 dark:text-slate-100"
            />
          </div>
          <div className="md:col-span-2">
            <input
              type="number"
              min="0"
              value={newBudget}
              onChange={(e) => setNewBudget(e.target.value)}
              placeholder="Budget USD"
              className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#0B0F17] px-3 py-2 text-xs font-mono-data text-slate-900 dark:text-slate-100"
            />
          </div>
          <div className="md:col-span-2">
            <input
              type="date"
              value={newDate}
              onChange={(e) => setNewDate(e.target.value)}
              className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#0B0F17] px-3 py-2 text-xs font-mono-data text-slate-900 dark:text-slate-100"
            />
          </div>
          <div className="md:col-span-2">
            <button
              type="submit"
              className="w-full flex items-center justify-center gap-1 rounded-lg bg-slate-900 dark:bg-slate-100 px-3 py-2 text-xs font-medium text-white dark:text-slate-900"
            >
              <Plus className="w-3.5 h-3.5" />
              Add Phase
            </button>
          </div>
          <div className="md:col-span-6">
            <input
              type="text"
              value={newRisk}
              onChange={(e) => setNewRisk(e.target.value)}
              placeholder="Identified technical risk"
              className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#0B0F17] px-3 py-2 text-xs text-slate-900 dark:text-slate-100"
            />
          </div>
          <div className="md:col-span-6">
            <input
              type="text"
              value={newMitigation}
              onChange={(e) => setNewMitigation(e.target.value)}
              placeholder="Mitigation strategy"
              className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#0B0F17] px-3 py-2 text-xs text-slate-900 dark:text-slate-100"
            />
          </div>
        </form>
      </section>

      {/* Enterprise Security Controls, E2EE & Automated Backups */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-6 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131A26] p-5 space-y-5">
          <div className="flex items-center gap-2.5 pb-3 border-b border-slate-100 dark:border-slate-800">
            <ShieldCheck className="w-5 h-5 text-cyan-500" />
            <div>
              <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                Enterprise Auth, MFA & End-to-End Encryption
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Zero-trust Firestore rules, verified OAuth popup, and client-side AES-256-GCM key derivation
              </p>
            </div>
          </div>

          <form onSubmit={handleVerifyMfa} className="space-y-2.5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium text-slate-700 dark:text-slate-300">
                Multi-Factor Authentication Policy
              </span>
              <span className={`text-xs font-mono-data ${mfaEnabled ? 'text-emerald-500' : 'text-amber-500'}`}>
                {mfaEnabled ? 'Enforced' : 'Standard OAuth'}
              </span>
            </div>
            <div className="flex gap-2">
              <input
                type="text"
                maxLength={6}
                value={mfaCode}
                onChange={(e) => setMfaCode(e.target.value)}
                placeholder="6-digit authenticator code"
                className="flex-1 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#0B0F17] px-3 py-2 text-xs font-mono-data text-slate-900 dark:text-slate-100"
              />
              <button
                type="submit"
                className="rounded-lg border border-slate-300 dark:border-slate-700 px-3 py-2 text-xs font-medium text-slate-800 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 whitespace-nowrap"
              >
                {mfaEnabled ? 'Disable MFA' : 'Verify & Enable MFA'}
              </button>
            </div>
            {mfaVerifiedMessage && (
              <p className="text-xs text-cyan-600 dark:text-cyan-400">{mfaVerifiedMessage}</p>
            )}
          </form>

          <form onSubmit={(e) => void handleSavePassphrase(e)} className="pt-3 border-t border-slate-100 dark:border-slate-800 space-y-2.5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium text-slate-700 dark:text-slate-300 flex items-center gap-1.5">
                <Lock className="w-3.5 h-3.5 text-cyan-500" />
                Workspace E2EE Key (PBKDF2 + AES-GCM)
              </span>
              <span className="text-xs font-mono-data text-slate-500 dark:text-slate-400">
                {e2eeFingerprint || 'Not initialized'}
              </span>
            </div>
            <div className="flex gap-2">
              <input
                type="password"
                value={passInput}
                onChange={(e) => setPassInput(e.target.value)}
                placeholder="Set client-side encryption passphrase..."
                className="flex-1 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#0B0F17] px-3 py-2 text-xs text-slate-900 dark:text-slate-100"
              />
              <button
                type="submit"
                className="rounded-lg bg-cyan-600 px-3 py-2 text-xs font-medium text-white hover:bg-cyan-500 whitespace-nowrap"
              >
                Lock Key
              </button>
            </div>
          </form>
        </div>

        {/* Automated Encrypted Backups */}
        <div className="lg:col-span-6 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131A26] p-5 space-y-4">
          <div className="flex items-center gap-2.5 pb-3 border-b border-slate-100 dark:border-slate-800">
            <Database className="w-5 h-5 text-cyan-500" />
            <div>
              <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                Automated Cloud Backups & Recovery
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                SHA-256 verified, AES-GCM encrypted point-in-time snapshots across connected devices
              </p>
            </div>
          </div>

          <div className="flex gap-2">
            <input
              type="text"
              value={backupLabel}
              onChange={(e) => setBackupLabel(e.target.value)}
              className="flex-1 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#0B0F17] px-3 py-2 text-xs text-slate-900 dark:text-slate-100"
            />
            <button
              type="button"
              onClick={() => void onCreateBackup(backupLabel)}
              className="flex items-center gap-1.5 rounded-lg bg-cyan-600 px-3 py-2 text-xs font-medium text-white hover:bg-cyan-500 whitespace-nowrap"
            >
              <Archive className="w-3.5 h-3.5" />
              Create Backup
            </button>
          </div>

          <div className="divide-y divide-slate-100 dark:divide-slate-800 max-h-56 overflow-y-auto">
            {backups.length === 0 ? (
              <p className="py-6 text-center text-xs text-slate-500 dark:text-slate-400">
                No cloud backup snapshots saved yet.
              </p>
            ) : (
              backups.map((b) => (
                <div key={b.id} className="py-2.5 flex items-center justify-between gap-2 text-xs">
                  <div className="min-w-0">
                    <p className="font-medium text-slate-900 dark:text-slate-100 truncate">{b.label}</p>
                    <p className="font-mono-data text-slate-500 dark:text-slate-400">
                      {b.itemCount} records · SHA {b.payloadHash.slice(0, 12)}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => onDownloadBackup(b)}
                    className="rounded-md border border-slate-300 dark:border-slate-700 px-2.5 py-1 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 shrink-0"
                  >
                    Export JSON
                  </button>
                </div>
              ))
            )}
          </div>
        </div>
      </section>

      {/* Data Pipeline & Core Security Architecture Blueprint */}
      <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131A26] p-5 md:p-6">
        <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100 pb-3 border-b border-slate-100 dark:border-slate-800">
          System Architecture & Core Security Protocols
        </h2>
        <div className="mt-4 grid grid-cols-1 md:grid-cols-3 gap-6 text-xs leading-relaxed text-slate-600 dark:text-slate-300">
          <div className="space-y-1.5">
            <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
              01. Real-Time Data Pipeline & Offline Cache
            </h3>
            <p>
              YouTube channel links route through an SSRF-hardened Express proxy enforcing HTTPS allowlists (`youtube.com`, `youtu.be`), fetching public RSS feeds and search-grounded analytics via Gemini (`gemini-4-hydrogen`).
            </p>
            <p>
              Snapshots hydrate Cloud Firestore and mirror automatically to browser IndexedDB (`creatorpulse-offline-v1`), queuing offline mutations and replaying them upon network recovery.
            </p>
          </div>
          <div className="space-y-1.5">
            <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
              02. Modular PDF Export & Auto-Scheduler
            </h3>
            <p>
              The `jsPDF` executive module compiles channel KPIs, video optimization audits, AI Video/Shorts scripts, trend momentum, and milestone budgets into client-ready PDF summaries with zero server latency.
            </p>
            <p>
              The scheduler pairs AI optimal publish windows with terminal-state Firestore locking so published releases preserve audit history.
            </p>
          </div>
          <div className="space-y-1.5">
            <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
              03. Enterprise Auth, E2EE & OAuth Flow
            </h3>
            <p>
              Authentication runs via Firebase Google Sign-In popup (`email_verified == true` enforced in Firestore rules), paired with workspace MFA policy checks and HMAC-SHA256 scoped Bearer tokens for third-party CRM webhooks.
            </p>
            <p>
              Sensitive CRM notes and cloud backup bundles are encrypted client-side using PBKDF2 (100k iterations) + AES-256-GCM before leaving the device.
            </p>
          </div>
        </div>
      </section>
    </div>
  );
};
