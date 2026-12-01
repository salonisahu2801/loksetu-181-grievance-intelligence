import React, { useEffect, useState } from 'react';
import { CheckCircle2, FileText, Loader2, Plus, ShieldCheck } from 'lucide-react';
import type {
  GrievanceRecord,
  OfficerReviewStatus,
  RootCauseCluster,
} from '../types/grievance';

interface ClusterSynthesis {
  executiveDiagnosis: string;
  whyTicketsRepeat: string;
  resolutionQualityAudit: string;
  preventiveActions: string[];
  guardrailNote: string;
}

interface ClustersViewProps {
  clusters: RootCauseCluster[];
  grievances: GrievanceRecord[];
  selectedClusterId: string;
  selectedDistrict: string;
  onSelectClusterId: (id: string) => void;
  onSubmitReview: (
    clusterId: string,
    decision: OfficerReviewStatus,
    officerNotes: string,
    reviewerRole: string
  ) => Promise<void>;
  onCreateIntervention: (payload: {
    clusterId: string;
    actionTitle: string;
    actionDescription: string;
    assignedOffice: string;
    district: string;
    block: string;
    dueDate: string;
  }) => Promise<void>;
}

export const ClustersView: React.FC<ClustersViewProps> = ({
  clusters,
  grievances,
  selectedClusterId,
  selectedDistrict,
  onSelectClusterId,
  onSubmitReview,
  onCreateIntervention,
}) => {
  const [severityFilter, setSeverityFilter] = useState<'all' | 'critical' | 'emerging' | 'monitored'>('all');
  const [reviewFilter, setReviewFilter] = useState<'all' | 'pending_review' | 'accepted' | 'refined'>('all');

  const [officerNotes, setOfficerNotes] = useState('');
  const [reviewerRole, setReviewerRole] = useState('District Nodal Officer, Public Service Management');
  const [submittingReview, setSubmittingReview] = useState(false);
  const [reviewFeedbackMsg, setReviewFeedbackMsg] = useState<string | null>(null);

  const [synthesizing, setSynthesizing] = useState(false);
  const [synthesisMap, setSynthesisMap] = useState<Record<string, ClusterSynthesis>>({});
  const [synthesisError, setSynthesisError] = useState<string | null>(null);

  const [showInterventionForm, setShowInterventionForm] = useState(false);
  const [actionTitle, setActionTitle] = useState('');
  const [assignedOffice, setAssignedOffice] = useState('');
  const [dueDate, setDueDate] = useState('2026-12-28');
  const [creatingIntervention, setCreatingIntervention] = useState(false);

  const visibleClusters = clusters.filter((c) => {
    if (selectedDistrict !== 'All' && !c.affectedDistricts.includes(selectedDistrict)) return false;
    if (severityFilter !== 'all' && c.severity !== severityFilter) return false;
    if (reviewFilter !== 'all' && c.officerReviewStatus !== reviewFilter) return false;
    return true;
  });

  const activeCluster =
    visibleClusters.find((c) => c.id === selectedClusterId) ?? visibleClusters[0] ?? clusters[0];

  useEffect(() => {
    if (activeCluster) {
      setOfficerNotes(activeCluster.officerNotes || '');
      setActionTitle(activeCluster.recommendedInterventions[0]?.slice(0, 120) || '');
      setAssignedOffice(`${activeCluster.department} District Unit`);
      setReviewFeedbackMsg(null);
      setSynthesisError(null);
    }
  }, [activeCluster?.id]);

  const linkedTickets = grievances.filter((g) => g.clusterId === activeCluster?.id);
  const activeSynthesis = activeCluster ? synthesisMap[activeCluster.id] : undefined;

  const handleSynthesizeBrief = async () => {
    if (!activeCluster) return;
    setSynthesizing(true);
    setSynthesisError(null);
    try {
      const res = await fetch(`/api/clusters/${activeCluster.id}/synthesize`, {
        method: 'POST',
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Synthesis request failed.');
      }
      setSynthesisMap((prev) => ({
        ...prev,
        [activeCluster.id]: data.synthesis,
      }));
    } catch (err) {
      setSynthesisError(err instanceof Error ? err.message : 'Unable to generate AI synthesis.');
    } finally {
      setSynthesizing(false);
    }
  };

  const handleReview = async (decision: OfficerReviewStatus) => {
    if (!activeCluster) return;
    setSubmittingReview(true);
    setReviewFeedbackMsg(null);
    try {
      await onSubmitReview(activeCluster.id, decision, officerNotes, reviewerRole);
      setReviewFeedbackMsg(`Recorded officer decision "${decision}" and updated audit log.`);
    } finally {
      setSubmittingReview(false);
    }
  };

  const handleLaunchIntervention = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeCluster || !actionTitle.trim()) return;
    setCreatingIntervention(true);
    try {
      await onCreateIntervention({
        clusterId: activeCluster.id,
        actionTitle: actionTitle.trim(),
        actionDescription: activeCluster.recommendedInterventions[0] || actionTitle.trim(),
        assignedOffice: assignedOffice.trim(),
        district: activeCluster.affectedDistricts[0] || 'Bhopal',
        block: activeCluster.affectedBlocks[0] || 'Phanda',
        dueDate,
      });
      setShowInterventionForm(false);
      setReviewFeedbackMsg('Preventive intervention added to Interventions & Feedback tracker.');
    } finally {
      setCreatingIntervention(false);
    }
  };

  if (!activeCluster) {
    return (
      <div className="bg-white border border-slate-200 rounded-lg p-8 text-center text-sm text-slate-500">
        No root-cause clusters match the current filters.
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {/* Filter Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-3 bg-white border border-slate-200 rounded-lg px-4 py-3">
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-xs font-medium text-slate-500 mr-1">Severity:</span>
          <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg">
            {(['all', 'critical', 'emerging', 'monitored'] as const).map((sev) => (
              <button
                key={sev}
                onClick={() => setSeverityFilter(sev)}
                className={`px-3 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  severityFilter === sev
                    ? 'bg-white text-slate-900 shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {sev === 'all' ? 'All' : sev.charAt(0).toUpperCase() + sev.slice(1)}
              </button>
            ))}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <span className="text-xs font-medium text-slate-500 mr-1">Review State:</span>
          <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg">
            {(
              [
                { id: 'all', label: 'All' },
                { id: 'pending_review', label: 'Pending Review' },
                { id: 'accepted', label: 'Accepted' },
                { id: 'refined', label: 'Refined' },
              ] as const
            ).map((opt) => (
              <button
                key={opt.id}
                onClick={() => setReviewFilter(opt.id)}
                className={`px-3 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  reviewFilter === opt.id
                    ? 'bg-white text-slate-900 shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Master-Detail Split */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Cluster List */}
        <aside className="lg:col-span-4 bg-white border border-slate-200 rounded-lg divide-y divide-slate-100">
          <div className="px-4 py-3 border-b border-slate-200 flex items-center justify-between">
            <h2 className="text-sm font-semibold text-slate-900">
              Detected Clusters ({visibleClusters.length})
            </h2>
            <span className="text-xs text-slate-500">Sorted by repeat risk</span>
          </div>

          {visibleClusters.length === 0 ? (
            <div className="p-6 text-center text-xs text-slate-500">
              No clusters match your filter criteria.
            </div>
          ) : (
            visibleClusters.map((c) => {
              const isSelected = c.id === activeCluster.id;
              return (
                <button
                  key={c.id}
                  onClick={() => onSelectClusterId(c.id)}
                  className={`w-full text-left px-4 py-3.5 transition-colors cursor-pointer ${
                    isSelected ? 'bg-blue-50/70' : 'hover:bg-slate-50'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <span className="font-mono font-medium text-slate-600">{c.id}</span>
                    <span
                      className={`font-mono tabular-nums font-semibold ${
                        c.repeatRatePct >= 38 ? 'text-red-700' : 'text-amber-700'
                      }`}
                    >
                      {c.repeatRatePct}% repeat
                    </span>
                  </div>
                  <div
                    className={`mt-1 text-sm font-medium leading-snug ${
                      isSelected ? 'text-blue-950' : 'text-slate-900'
                    }`}
                  >
                    {c.title}
                  </div>
                  <div className="mt-1.5 flex items-center gap-2 text-xs text-slate-500">
                    <span>{c.department.split('(')[0].trim()}</span>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono tabular-nums">{c.ticketCount} tickets</span>
                  </div>
                </button>
              );
            })
          )}
        </aside>

        {/* Cluster Explainable Detail + Officer Feedback */}
        <section className="lg:col-span-8 space-y-6">
          {/* Core Diagnosis Card */}
          <div className="bg-white border border-slate-200 rounded-lg p-6">
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
                  <span className="font-mono font-semibold text-slate-800">{activeCluster.id}</span>
                  <span aria-hidden="true">·</span>
                  <span>{activeCluster.taxonomyCode}</span>
                  <span aria-hidden="true">·</span>
                  <span
                    className={
                      activeCluster.severity === 'critical'
                        ? 'text-red-700 font-semibold'
                        : 'text-amber-700 font-semibold'
                    }
                  >
                    {activeCluster.severity === 'critical'
                      ? 'Critical Systemic Cluster'
                      : activeCluster.severity === 'emerging'
                        ? 'Emerging Cluster'
                        : 'Monitored'}
                  </span>
                  <span aria-hidden="true">·</span>
                  <span>{activeCluster.affectedDistricts.join(', ')}</span>
                </div>
                <h2 className="text-xl font-semibold text-slate-900 mt-1.5 leading-snug">
                  {activeCluster.title}
                </h2>
                <p className="text-sm text-slate-600 mt-0.5">{activeCluster.titleHi}</p>
              </div>

              <button
                onClick={handleSynthesizeBrief}
                disabled={synthesizing}
                className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium text-white bg-blue-900 hover:bg-blue-950 disabled:opacity-60 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                {synthesizing ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <FileText className="w-3.5 h-3.5" />
                )}
                {synthesizing ? 'Synthesizing Brief...' : 'Generate Live Gemini Brief'}
              </button>
            </div>

            <div className="mt-4 pt-4 border-t border-slate-100 text-xs text-slate-600 flex flex-wrap items-center gap-x-4 gap-y-1">
              <span>
                <strong className="text-slate-800 font-medium">Service Standard:</strong>{' '}
                {activeCluster.publicServiceRuleRef}
              </span>
              <span aria-hidden="true" className="text-slate-300">
                |
              </span>
              <span className="font-mono tabular-nums">
                SLA: {activeCluster.slaDays}d · Avg Resolution: {activeCluster.avgResolutionDays}d
              </span>
              <span aria-hidden="true" className="text-slate-300">
                |
              </span>
              <span className="font-mono tabular-nums">
                Time to Identify: {activeCluster.timeToIdentifyHours}h
              </span>
            </div>

            {/* Explainable Summary */}
            <div className="mt-5">
              <h3 className="text-xs font-semibold text-slate-700 uppercase tracking-wider">
                Explainable Root-Cause Rationale
              </h3>
              <p className="mt-1.5 text-sm text-slate-700 leading-relaxed">
                {activeCluster.explainableSummary}
              </p>
            </div>

            {/* Resolution-Quality Signals */}
            <div className="mt-5 pt-5 border-t border-slate-100">
              <h3 className="text-xs font-semibold text-slate-700 uppercase tracking-wider mb-3">
                Resolution-Quality Signals
              </h3>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                {activeCluster.evidenceSignals.map((sig) => (
                  <div key={sig.label} className="bg-slate-50 rounded-md p-3">
                    <div className="text-xs text-slate-500">{sig.label}</div>
                    <div
                      className={`text-lg font-semibold font-mono tabular-nums mt-1 ${
                        sig.flag === 'high_risk'
                          ? 'text-red-700'
                          : sig.flag === 'warning'
                            ? 'text-amber-700'
                            : 'text-emerald-700'
                      }`}
                    >
                      {sig.value}
                    </div>
                    <div className="text-xs text-slate-500 mt-0.5">{sig.benchmark}</div>
                  </div>
                ))}
              </div>
            </div>

            {/* Live Gemini Synthesis Result (if generated) */}
            {synthesisError && (
              <div className="mt-4 p-3 rounded-md bg-red-50 border border-red-200 text-xs text-red-800">
                {synthesisError}
              </div>
            )}

            {activeSynthesis && (
              <div className="mt-5 pt-5 border-t border-slate-200 space-y-3">
                <div className="flex items-center justify-between">
                  <h3 className="text-sm font-semibold text-blue-950">
                    Live Gemini Root-Cause &amp; Prevention Brief
                  </h3>
                  <span className="text-xs font-mono text-slate-500">gemini-4-hydrogen</span>
                </div>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs leading-relaxed text-slate-700">
                  <div>
                    <div className="font-semibold text-slate-900 mb-1">Systemic Diagnosis</div>
                    <p>{activeSynthesis.executiveDiagnosis}</p>
                  </div>
                  <div>
                    <div className="font-semibold text-slate-900 mb-1">
                      Why Grievances Repeat
                    </div>
                    <p>{activeSynthesis.whyTicketsRepeat}</p>
                  </div>
                </div>
                <div className="text-xs text-slate-700">
                  <span className="font-semibold text-slate-900">Closure Verification Gap: </span>
                  {activeSynthesis.resolutionQualityAudit}
                </div>
                <div>
                  <div className="text-xs font-semibold text-slate-900 mb-1.5">
                    Recommended Preventive Actions
                  </div>
                  <ul className="space-y-1 text-xs text-slate-700 list-disc pl-4">
                    {activeSynthesis.preventiveActions.map((act, i) => (
                      <li key={i}>{act}</li>
                    ))}
                  </ul>
                </div>
                <div className="flex items-center gap-2 text-xs text-emerald-800 pt-1">
                  <ShieldCheck className="w-4 h-4 shrink-0" />
                  <span>{activeSynthesis.guardrailNote}</span>
                </div>
              </div>
            )}

            {/* Recommended Preventive Interventions */}
            <div className="mt-5 pt-5 border-t border-slate-100">
              <div className="flex items-center justify-between gap-3 mb-2">
                <h3 className="text-xs font-semibold text-slate-700 uppercase tracking-wider">
                  Recommended Preventive Interventions
                </h3>
                <button
                  onClick={() => setShowInterventionForm((v) => !v)}
                  className="inline-flex items-center gap-1 text-xs font-medium text-blue-800 hover:text-blue-950 whitespace-nowrap cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  {showInterventionForm ? 'Close Action Form' : 'Initiate Work Order'}
                </button>
              </div>
              <ul className="space-y-1.5 text-sm text-slate-700 list-disc pl-5">
                {activeCluster.recommendedInterventions.map((rec, i) => (
                  <li key={i}>{rec}</li>
                ))}
              </ul>

              {showInterventionForm && (
                <form
                  onSubmit={handleLaunchIntervention}
                  className="mt-4 p-4 bg-slate-50 rounded-lg space-y-3"
                >
                  <div className="text-xs font-semibold text-slate-900">
                    Register Preventive Intervention Work Order
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div className="sm:col-span-2">
                      <label className="block text-xs text-slate-600 mb-1">Action Title</label>
                      <input
                        type="text"
                        required
                        value={actionTitle}
                        onChange={(e) => setActionTitle(e.target.value)}
                        className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-800"
                      />
                    </div>
                    <div>
                      <label className="block text-xs text-slate-600 mb-1">
                        Assigned Department Office
                      </label>
                      <input
                        type="text"
                        required
                        value={assignedOffice}
                        onChange={(e) => setAssignedOffice(e.target.value)}
                        className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-800"
                      />
                    </div>
                    <div>
                      <label className="block text-xs text-slate-600 mb-1">Target Closure Date</label>
                      <input
                        type="date"
                        required
                        value={dueDate}
                        onChange={(e) => setDueDate(e.target.value)}
                        className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-800"
                      />
                    </div>
                  </div>
                  <div className="flex items-center justify-end gap-2">
                    <button
                      type="button"
                      onClick={() => setShowInterventionForm(false)}
                      className="px-3 py-1.5 text-xs text-slate-600 hover:text-slate-900 cursor-pointer"
                    >
                      Cancel
                    </button>
                    <button
                      type="submit"
                      disabled={creatingIntervention}
                      className="px-4 py-2 text-xs font-medium text-white bg-blue-900 hover:bg-blue-950 rounded-md cursor-pointer"
                    >
                      {creatingIntervention ? 'Creating...' : 'Create Intervention'}
                    </button>
                  </div>
                </form>
              )}
            </div>
          </div>

          {/* Officer Feedback Loop */}
          <div className="bg-white border border-slate-200 rounded-lg p-6">
            <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
              <div>
                <h3 className="text-base font-semibold text-slate-900">Officer Feedback Loop</h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  Human-in-the-loop validation of root-cause diagnosis. No automated action is ever taken without officer review.
                </p>
              </div>
              <div className="text-xs font-medium">
                Current Status:{' '}
                <span
                  className={
                    activeCluster.officerReviewStatus === 'accepted'
                      ? 'text-emerald-700'
                      : activeCluster.officerReviewStatus === 'refined'
                        ? 'text-blue-800'
                        : activeCluster.officerReviewStatus === 'rejected'
                          ? 'text-slate-600'
                          : 'text-amber-700'
                  }
                >
                  {activeCluster.officerReviewStatus.replace('_', ' ')}
                </span>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 mb-3">
              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">
                  Reviewing Officer Role
                </label>
                <input
                  type="text"
                  value={reviewerRole}
                  onChange={(e) => setReviewerRole(e.target.value)}
                  className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-800"
                />
              </div>
              <div className="flex items-end text-xs text-slate-500 pb-2">
                {activeCluster.reviewedByRole ? (
                  <span>
                    Last reviewed by {activeCluster.reviewedByRole} on{' '}
                    {new Date(activeCluster.reviewedAt || '').toLocaleDateString()}
                  </span>
                ) : (
                  <span>Awaiting initial departmental review</span>
                )}
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">
                Field Verification &amp; Scope Notes (Auto-scrubbed for PII)
              </label>
              <textarea
                rows={2}
                value={officerNotes}
                onChange={(e) => setOfficerNotes(e.target.value)}
                placeholder="Document field inspection findings, block priority adjustments, or why this diagnosis does not match local conditions..."
                className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-800"
              />
            </div>

            <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-2">
                <button
                  onClick={() => handleReview('accepted')}
                  disabled={submittingReview}
                  className="px-4 py-2 text-xs font-medium text-white bg-emerald-700 hover:bg-emerald-800 rounded-md transition-colors whitespace-nowrap cursor-pointer"
                >
                  Accept Root Cause
                </button>
                <button
                  onClick={() => handleReview('refined')}
                  disabled={submittingReview}
                  className="px-4 py-2 text-xs font-medium text-blue-900 bg-blue-50 hover:bg-blue-100 rounded-md transition-colors whitespace-nowrap cursor-pointer"
                >
                  Refine Scope &amp; Accept
                </button>
                <button
                  onClick={() => handleReview('rejected')}
                  disabled={submittingReview}
                  className="px-4 py-2 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-md transition-colors whitespace-nowrap cursor-pointer"
                >
                  Reject Diagnosis
                </button>
              </div>

              {reviewFeedbackMsg && (
                <div className="inline-flex items-center gap-1.5 text-xs text-emerald-700 font-medium">
                  <CheckCircle2 className="w-4 h-4" />
                  <span>{reviewFeedbackMsg}</span>
                </div>
              )}
            </div>
          </div>

          {/* Supporting De-identified Tickets */}
          <div className="bg-white border border-slate-200 rounded-lg overflow-hidden">
            <div className="px-5 py-3.5 border-b border-slate-200 flex items-center justify-between">
              <h3 className="text-sm font-semibold text-slate-900">
                Supporting De-identified Grievances ({linkedTickets.length})
              </h3>
              <span className="text-xs text-slate-500">
                PII scrubbed prior to storage &amp; inference
              </span>
            </div>

            <div className="divide-y divide-slate-100">
              {linkedTickets.length === 0 ? (
                <div className="p-6 text-center text-xs text-slate-500">
                  No individual sample records loaded for this cluster yet.
                </div>
              ) : (
                linkedTickets.map((ticket) => (
                  <div key={ticket.id} className="p-4">
                    <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-mono font-semibold text-slate-800">{ticket.id}</span>
                        <span aria-hidden="true">·</span>
                        <span>
                          {ticket.district} / {ticket.block}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span className="font-mono uppercase">{ticket.language}</span>
                        {ticket.reopenCount > 0 && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span className="text-red-700 font-medium font-mono tabular-nums">
                              Reopened {ticket.reopenCount}x
                            </span>
                          </>
                        )}
                        {ticket.isPrematureClosureFlag && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span className="text-amber-700 font-medium">
                              Closed &lt;24h Unverified
                            </span>
                          </>
                        )}
                      </div>
                      {ticket.nearDuplicateOfId && (
                        <span className="font-mono text-xs text-blue-800">
                          Near-duplicate of {ticket.nearDuplicateOfId} (
                          {Math.round((ticket.similarityScore ?? 0.9) * 100)}%)
                        </span>
                      )}
                    </div>
                    <p className="mt-2 text-sm text-slate-800 leading-relaxed">
                      {ticket.redactedText}
                    </p>
                    <p className="mt-1 text-xs text-slate-500">
                      English summary: {ticket.englishSummary}
                    </p>
                  </div>
                ))
              )}
            </div>
          </div>
        </section>
      </div>
    </div>
  );
};
