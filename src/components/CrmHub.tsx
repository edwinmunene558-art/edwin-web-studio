import React, { useEffect, useState } from 'react';
import { KeyRound, Lock, Plus, Sparkles, Trash2, Webhook } from 'lucide-react';
import { decryptText, encryptText } from '../lib/crypto';
import type { CrmLeadRecord } from '../types';

interface CrmHubProps {
  leads: CrmLeadRecord[];
  e2eePassphrase: string;
  onCreateLead: (input: {
    company: string;
    contactName: string;
    crmPlatform: 'HubSpot' | 'Salesforce' | 'Pipedrive' | 'Webhook';
    dealValueUsd: number;
    encryptedNotes: string;
  }) => Promise<void>;
  onUpdateStage: (lead: CrmLeadRecord, stage: 'new' | 'qualified' | 'negotiation' | 'closed') => Promise<void>;
  onDeleteLead: (leadId: string) => Promise<void>;
  onPrioritizeLeads: () => Promise<void>;
  isPrioritizing: boolean;
  workspaceId: string;
  isOnline: boolean;
}

export const CrmHub: React.FC<CrmHubProps> = ({
  leads,
  e2eePassphrase,
  onCreateLead,
  onUpdateStage,
  onDeleteLead,
  onPrioritizeLeads,
  isPrioritizing,
  workspaceId,
  isOnline,
}) => {
  const [company, setCompany] = useState('');
  const [contactName, setContactName] = useState('');
  const [crmPlatform, setCrmPlatform] = useState<'HubSpot' | 'Salesforce' | 'Pipedrive' | 'Webhook'>('HubSpot');
  const [dealValueUsd, setDealValueUsd] = useState('4500');
  const [plainNotes, setPlainNotes] = useState('');
  const [decryptedMap, setDecryptedMap] = useState<Record<string, string>>({});
  const [apiToken, setApiToken] = useState<string | null>(null);
  const [webhookStatus, setWebhookStatus] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    (async () => {
      const next: Record<string, string> = {};
      for (const lead of leads) {
        next[lead.id] = await decryptText(lead.encryptedNotes, e2eePassphrase);
      }
      if (active) setDecryptedMap(next);
    })();
    return () => {
      active = false;
    };
  }, [leads, e2eePassphrase]);

  const handleAddLead = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!company.trim() || !contactName.trim()) return;
    const encrypted = await encryptText(
      plainNotes.trim() || 'Sponsor inquiry from creator funnel',
      e2eePassphrase
    );
    await onCreateLead({
      company: company.trim(),
      contactName: contactName.trim(),
      crmPlatform,
      dealValueUsd: Math.max(0, Number(dealValueUsd) || 0),
      encryptedNotes: encrypted,
    });
    setCompany('');
    setContactName('');
    setPlainNotes('');
  };

  const handleGenerateApiToken = async () => {
    const res = await fetch('/api/v1/token', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ workspaceId }),
    });
    const data = await res.json();
    if (res.ok && data.token) {
      setApiToken(data.token);
    }
  };

  const handleTestWebhook = async () => {
    if (!apiToken) return;
    const res = await fetch('/api/v1/webhooks/crm', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${apiToken}`,
      },
      body: JSON.stringify({
        company: 'Northstar Audio',
        contactName: 'Maya Lin',
        crmPlatform: 'HubSpot',
        dealValueUsd: 6200,
      }),
    });
    const data = await res.json();
    setWebhookStatus(res.ok ? `202 Accepted at ${data.ingestedAt}` : data.error);
  };

  return (
    <div className="space-y-6">
      <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131A26] p-5 md:p-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-slate-100 dark:border-slate-800">
          <div>
            <h1 className="text-xl font-semibold text-slate-900 dark:text-slate-100">
              CRM Pipeline & AI Lead Prioritization
            </h1>
            <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
              Sync brand partnerships across HubSpot, Salesforce, and Pipedrive. Lead notes are AES-GCM encrypted in your browser before cloud sync.
            </p>
          </div>
          <button
            type="button"
            disabled={isPrioritizing || leads.length === 0 || !isOnline}
            onClick={() => void onPrioritizeLeads()}
            className="flex items-center gap-2 rounded-lg bg-cyan-600 px-4 py-2 text-xs font-medium text-white hover:bg-cyan-500 disabled:opacity-50 whitespace-nowrap shrink-0"
          >
            <Sparkles className="w-3.5 h-3.5" />
            {isPrioritizing ? 'Scoring Leads...' : 'AI Prioritize Leads'}
          </button>
        </div>

        <form onSubmit={(e) => void handleAddLead(e)} className="mt-4 grid grid-cols-1 md:grid-cols-12 gap-3">
          <div className="md:col-span-3">
            <input
              type="text"
              required
              value={company}
              onChange={(e) => setCompany(e.target.value)}
              placeholder="Brand / Company"
              className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#0B0F17] px-3 py-2 text-sm text-slate-900 dark:text-slate-100"
            />
          </div>
          <div className="md:col-span-3">
            <input
              type="text"
              required
              value={contactName}
              onChange={(e) => setContactName(e.target.value)}
              placeholder="Primary Contact"
              className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#0B0F17] px-3 py-2 text-sm text-slate-900 dark:text-slate-100"
            />
          </div>
          <div className="md:col-span-2">
            <select
              value={crmPlatform}
              onChange={(e) =>
                setCrmPlatform(e.target.value as 'HubSpot' | 'Salesforce' | 'Pipedrive' | 'Webhook')
              }
              className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#0B0F17] px-3 py-2 text-sm text-slate-900 dark:text-slate-100"
            >
              <option value="HubSpot">HubSpot</option>
              <option value="Salesforce">Salesforce</option>
              <option value="Pipedrive">Pipedrive</option>
              <option value="Webhook">Webhook</option>
            </select>
          </div>
          <div className="md:col-span-2">
            <input
              type="number"
              min="0"
              value={dealValueUsd}
              onChange={(e) => setDealValueUsd(e.target.value)}
              placeholder="Deal USD"
              className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#0B0F17] px-3 py-2 text-sm text-slate-900 dark:text-slate-100 font-mono-data"
            />
          </div>
          <div className="md:col-span-2">
            <button
              type="submit"
              className="w-full flex items-center justify-center gap-1.5 rounded-lg bg-slate-900 dark:bg-slate-100 px-4 py-2 text-sm font-medium text-white dark:text-slate-900 hover:opacity-90"
            >
              <Plus className="w-4 h-4" />
              Add Lead
            </button>
          </div>
          <div className="md:col-span-12">
            <input
              type="text"
              value={plainNotes}
              onChange={(e) => setPlainNotes(e.target.value)}
              placeholder={
                e2eePassphrase
                  ? 'Encrypted deal notes (protected with AES-GCM before saving)...'
                  : 'Deal notes (set an E2EE passphrase in Roadmap & Security to encrypt)...'
              }
              className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#0B0F17] px-3 py-2 text-sm text-slate-900 dark:text-slate-100"
            />
          </div>
        </form>

        <div className="mt-6 overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-200 dark:border-slate-800 text-xs font-medium text-slate-500 dark:text-slate-400">
                <th className="py-2.5 pr-4">Company & Contact</th>
                <th className="py-2.5 px-3">CRM Source</th>
                <th className="py-2.5 px-3 text-right">Deal Value</th>
                <th className="py-2.5 px-3 text-right">AI Priority</th>
                <th className="py-2.5 px-3">Stage</th>
                <th className="py-2.5 pl-3 text-right">Remove</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800 text-sm">
              {leads.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-8 text-center text-slate-500 dark:text-slate-400">
                    No CRM leads recorded yet. Add a sponsor lead above to score and sync.
                  </td>
                </tr>
              ) : (
                leads.map((lead) => (
                  <tr key={lead.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/30">
                    <td className="py-3 pr-4">
                      <p className="font-medium text-slate-900 dark:text-slate-100">
                        {lead.company} · {lead.contactName}
                      </p>
                      <p className="mt-0.5 flex items-center gap-1 text-xs text-slate-500 dark:text-slate-400">
                        <Lock className="w-3 h-3 text-cyan-500 shrink-0" />
                        {decryptedMap[lead.id] || lead.encryptedNotes}
                      </p>
                    </td>
                    <td className="py-3 px-3 text-xs text-slate-600 dark:text-slate-300">
                      {lead.crmPlatform}
                    </td>
                    <td className="py-3 px-3 text-right font-mono-data text-slate-900 dark:text-slate-100">
                      ${lead.dealValueUsd.toLocaleString()}
                    </td>
                    <td className="py-3 px-3 text-right font-mono-data text-xs">
                      <span
                        className={
                          lead.priorityTier === 'high'
                            ? 'text-emerald-600 dark:text-emerald-400 font-semibold'
                            : lead.priorityTier === 'medium'
                            ? 'text-amber-600 dark:text-amber-400'
                            : 'text-slate-500'
                        }
                      >
                        {lead.aiPriorityScore}/100 ({lead.priorityTier})
                      </span>
                    </td>
                    <td className="py-3 px-3">
                      <select
                        value={lead.stage}
                        onChange={(e) =>
                          void onUpdateStage(
                            lead,
                            e.target.value as 'new' | 'qualified' | 'negotiation' | 'closed'
                          )
                        }
                        className="rounded-md border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#0B0F17] px-2 py-1 text-xs text-slate-800 dark:text-slate-200"
                      >
                        <option value="new">New</option>
                        <option value="qualified">Qualified</option>
                        <option value="negotiation">Negotiation</option>
                        <option value="closed">Closed</option>
                      </select>
                    </td>
                    <td className="py-3 pl-3 text-right">
                      <button
                        type="button"
                        onClick={() => void onDeleteLead(lead.id)}
                        className="p-1.5 text-slate-400 hover:text-rose-500"
                        aria-label={`Delete lead ${lead.company}`}
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </section>

      {/* Third-Party REST API & Webhook Support */}
      <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131A26] p-5 md:p-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-slate-100 dark:border-slate-800">
          <div>
            <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
              Third-Party REST API & CRM Webhook Gateway
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              HMAC-SHA256 scoped Bearer tokens for external HubSpot, Salesforce, and Zapier automation
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={!isOnline}
              onClick={() => void handleGenerateApiToken()}
              className="flex items-center gap-1.5 rounded-lg border border-slate-300 dark:border-slate-700 px-3 py-1.5 text-xs font-medium text-slate-800 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-50"
            >
              <KeyRound className="w-3.5 h-3.5 text-cyan-500" />
              Issue Scoped Token
            </button>
            {apiToken && (
              <button
                type="button"
                onClick={() => void handleTestWebhook()}
                className="flex items-center gap-1.5 rounded-lg bg-cyan-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-cyan-500"
              >
                <Webhook className="w-3.5 h-3.5" />
                Test Webhook
              </button>
            )}
          </div>
        </div>

        <div className="mt-4 grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
          <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#0B0F17] p-3.5 font-mono-data">
            <p className="text-slate-500 dark:text-slate-400 mb-1">POST /api/v1/webhooks/crm</p>
            <p className="text-slate-800 dark:text-slate-200 break-all">
              {apiToken ? `Authorization: Bearer ${apiToken}` : 'Click Issue Scoped Token to generate a live workspace Bearer key.'}
            </p>
            {webhookStatus && <p className="mt-2 text-emerald-500">{webhookStatus}</p>}
          </div>
          <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#0B0F17] p-3.5 space-y-1 text-slate-600 dark:text-slate-300">
            <p className="font-medium text-slate-900 dark:text-slate-100">Available API Scopes</p>
            <p>channels:read · analytics:read · reports:write · crm:sync</p>
            <p className="text-slate-500 dark:text-slate-400">Rate Limit: 120 req/min · TLS 1.3 + SSRF allowlist enforced</p>
          </div>
        </div>
      </section>
    </div>
  );
};
