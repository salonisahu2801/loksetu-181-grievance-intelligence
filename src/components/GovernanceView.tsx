import React, { useState } from 'react';
import { Download, Lock, ShieldCheck, UserCheck } from 'lucide-react';
import type { AuditEventType, AuditLogEntry } from '../types/grievance';

interface GovernanceViewProps {
  auditLogs: AuditLogEntry[];
}

export const GovernanceView: React.FC<GovernanceViewProps> = ({ auditLogs }) => {
  const [eventFilter, setEventFilter] = useState<'all' | AuditEventType>('all');
  const [searchTerm, setSearchTerm] = useState('');

  const filteredLogs = auditLogs.filter((entry) => {
    if (eventFilter !== 'all' && entry.eventType !== eventFilter) return false;
    if (searchTerm.trim()) {
      const q = searchTerm.toLowerCase();
      return (
        entry.summary.toLowerCase().includes(q) ||
        entry.id.toLowerCase().includes(q) ||
        entry.modelUsed.toLowerCase().includes(q)
      );
    }
    return true;
  });

  const handleDownload = (format: 'csv' | 'json') => {
    window.location.assign(`/api/audit-log/export?format=${format}`);
  };

  return (
    <div className="space-y-6">
      {/* Safety, Legal & Governance Guardrails */}
      <section className="bg-white border border-slate-200 rounded-lg p-6">
        <div className="mb-4">
          <h2 className="text-base font-semibold text-slate-900">
            Safety, Legal &amp; Governance Guardrails
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Enforced across all NLP models, audio transcription, geospatial views, and officer review workflows
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 pt-2 border-t border-slate-100">
          <div className="space-y-1.5">
            <div className="inline-flex items-center gap-1.5 text-sm font-semibold text-slate-900">
              <UserCheck className="w-4 h-4 text-blue-900" />
              <span>No Automated Adverse Action</span>
            </div>
            <p className="text-xs text-slate-600 leading-relaxed">
              Model outputs never trigger automated penalties, blacklisting, or individual officer
              disciplinary scoring. All diagnoses require explicit officer verification.
            </p>
          </div>

          <div className="space-y-1.5">
            <div className="inline-flex items-center gap-1.5 text-sm font-semibold text-slate-900">
              <ShieldCheck className="w-4 h-4 text-emerald-700" />
              <span>Mandatory PII Scrubbing</span>
            </div>
            <p className="text-xs text-slate-600 leading-relaxed">
              Phone numbers, Aadhaar, Samagra IDs, names, and house addresses are scrubbed
              deterministically on the server before model inference or storage.
            </p>
          </div>

          <div className="space-y-1.5">
            <div className="inline-flex items-center gap-1.5 text-sm font-semibold text-slate-900">
              <Lock className="w-4 h-4 text-slate-700" />
              <span>Consent-Gated Speech &amp; Auditability</span>
            </div>
            <p className="text-xs text-slate-600 leading-relaxed">
              Voice transcription is blocked at the API boundary unless explicit caller consent is
              verified. Raw audio is discarded immediately after redacted text extraction.
            </p>
          </div>
        </div>
      </section>

      {/* Audit Log Controls & Table */}
      <section className="bg-white border border-slate-200 rounded-lg overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="text-base font-semibold text-slate-900">
              Model &amp; Human-Review Audit Trail ({filteredLogs.length})
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">
              Immutable log of AI inferences, PII redaction coverage, consented transcriptions, and officer sign-offs
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              onClick={() => handleDownload('csv')}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-md transition-colors whitespace-nowrap cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              Export CSV
            </button>
            <button
              onClick={() => handleDownload('json')}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-md transition-colors whitespace-nowrap cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              Export JSON
            </button>
          </div>
        </div>

        <div className="px-5 py-3 border-b border-slate-100 bg-slate-50/70 flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-1">
            {(
              [
                { id: 'all', label: 'All Events' },
                { id: 'nlp_classification', label: 'NLP Analysis' },
                { id: 'root_cause_synthesis', label: 'Synthesis' },
                { id: 'speech_transcription', label: 'Consented Speech' },
                { id: 'officer_review', label: 'Officer Review' },
                { id: 'intervention_update', label: 'Interventions' },
              ] as const
            ).map((f) => (
              <button
                key={f.id}
                onClick={() => setEventFilter(f.id)}
                className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                  eventFilter === f.id
                    ? 'bg-white text-slate-900 shadow-sm border border-slate-200'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {f.label}
              </button>
            ))}
          </div>

          <input
            type="search"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            placeholder="Filter audit summary or ID..."
            className="px-3 py-1.5 text-xs bg-white border border-slate-300 rounded-md w-60 focus:outline-none focus:ring-2 focus:ring-blue-800"
          />
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-xs font-medium text-slate-500">
                <th className="py-2.5 px-4">Audit ID &amp; Time</th>
                <th className="py-2.5 px-4">Event / Model</th>
                <th className="py-2.5 px-4">PII Redacted</th>
                <th className="py-2.5 px-4">Summary &amp; Guardrail Check</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-xs">
              {filteredLogs.map((entry) => (
                <tr key={entry.id} className="hover:bg-slate-50/70">
                  <td className="py-3 px-4 whitespace-nowrap align-top">
                    <div className="font-mono font-semibold text-slate-900">{entry.id}</div>
                    <div className="font-mono tabular-nums text-slate-500 mt-0.5">
                      {new Date(entry.timestamp).toLocaleString()}
                    </div>
                    <div className="font-mono text-slate-400 mt-0.5">hash:{entry.inputHash}</div>
                  </td>
                  <td className="py-3 px-4 whitespace-nowrap align-top">
                    <div className="font-medium text-slate-900">
                      {entry.eventType.replace(/_/g, ' ')}
                    </div>
                    <div className="font-mono text-slate-500 mt-0.5">{entry.modelUsed}</div>
                    {entry.consentVerified && (
                      <div className="text-emerald-700 font-medium mt-0.5">Consent Verified</div>
                    )}
                  </td>
                  <td className="py-3 px-4 align-top">
                    {entry.piiRedactedFields.length > 0 ? (
                      <span className="font-mono text-slate-700">
                        {entry.piiRedactedFields.join(', ')}
                      </span>
                    ) : (
                      <span className="text-slate-400">None in input</span>
                    )}
                  </td>
                  <td className="py-3 px-4 align-top max-w-lg">
                    <div className="text-slate-900 leading-relaxed">{entry.summary}</div>
                    <div className="text-emerald-800 mt-1">{entry.guardrailCheck}</div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
};
