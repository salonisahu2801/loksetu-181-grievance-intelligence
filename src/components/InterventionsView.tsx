import React, { useState } from 'react';
import { ArrowUpRight, CheckCircle2 } from 'lucide-react';
import type {
  InterventionStatus,
  PilotMetrics,
  PreventiveIntervention,
} from '../types/grievance';

interface InterventionsViewProps {
  interventions: PreventiveIntervention[];
  metrics: PilotMetrics;
  selectedDistrict: string;
  onUpdateIntervention: (
    id: string,
    status: InterventionStatus,
    actionNotes: string
  ) => Promise<void>;
  onSelectCluster: (clusterId: string) => void;
}

const STATUS_LABELS: Record<InterventionStatus, string> = {
  proposed: 'Proposed',
  approved: 'Officer Approved',
  in_execution: 'In Field Execution',
  closed_verified: 'Closed & Verified',
};

export const InterventionsView: React.FC<InterventionsViewProps> = ({
  interventions,
  metrics,
  selectedDistrict,
  onUpdateIntervention,
  onSelectCluster,
}) => {
  const [statusFilter, setStatusFilter] = useState<'all' | InterventionStatus>('all');
  const [editingNotesId, setEditingNotesId] = useState<string | null>(null);
  const [draftNote, setDraftNote] = useState('');
  const [updatingId, setUpdatingId] = useState<string | null>(null);

  const visible = interventions.filter((item) => {
    if (selectedDistrict !== 'All' && item.district !== selectedDistrict) return false;
    if (statusFilter !== 'all' && item.status !== statusFilter) return false;
    return true;
  });

  const handleAdvanceStatus = async (
    item: PreventiveIntervention,
    nextStatus: InterventionStatus
  ) => {
    setUpdatingId(item.id);
    try {
      await onUpdateIntervention(item.id, nextStatus, item.actionNotes);
    } finally {
      setUpdatingId(null);
    }
  };

  const handleSaveNote = async (item: PreventiveIntervention) => {
    setUpdatingId(item.id);
    try {
      await onUpdateIntervention(item.id, item.status, draftNote);
      setEditingNotesId(null);
    } finally {
      setUpdatingId(null);
    }
  };

  return (
    <div className="space-y-6">
      {/* Summary Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-4 bg-white border border-slate-200 rounded-lg divide-y sm:divide-y-0 sm:divide-x divide-slate-200">
        <div className="p-4">
          <div className="text-xs text-slate-500">Action Closure &amp; Execution Rate</div>
          <div className="text-2xl font-semibold font-mono tabular-nums text-slate-900 mt-1">
            {metrics.actionClosureRatePct}%
          </div>
        </div>
        <div className="p-4">
          <div className="text-xs text-slate-500">Active Interventions</div>
          <div className="text-2xl font-semibold font-mono tabular-nums text-slate-900 mt-1">
            {interventions.length}
          </div>
        </div>
        <div className="p-4">
          <div className="text-xs text-slate-500">Root-Cause Review Acceptance</div>
          <div className="text-2xl font-semibold font-mono tabular-nums text-emerald-700 mt-1">
            {metrics.rootCauseAcceptancePct}%
          </div>
        </div>
        <div className="p-4">
          <div className="text-xs text-slate-500">Pilot Repeat Rate Change</div>
          <div className="text-2xl font-semibold font-mono tabular-nums text-blue-900 mt-1">
            {metrics.repeatRateDeltaPct}%
          </div>
        </div>
      </div>

      {/* Filter Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-3 bg-white border border-slate-200 rounded-lg px-4 py-3">
        <div>
          <h2 className="text-sm font-semibold text-slate-900">
            Preventive Intervention &amp; Repeat-Reduction Tracker
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Track departmental work orders from diagnosis approval to verified reduction in repeat complaints
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-1 p-1 bg-slate-100 rounded-lg">
          {(
            [
              { id: 'all', label: 'All' },
              { id: 'proposed', label: 'Proposed' },
              { id: 'approved', label: 'Approved' },
              { id: 'in_execution', label: 'In Execution' },
              { id: 'closed_verified', label: 'Closed & Verified' },
            ] as const
          ).map((opt) => (
            <button
              key={opt.id}
              onClick={() => setStatusFilter(opt.id)}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                statusFilter === opt.id
                  ? 'bg-white text-slate-900 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {opt.label}
            </button>
          ))}
        </div>
      </div>

      {/* Interventions List */}
      <div className="bg-white border border-slate-200 rounded-lg divide-y divide-slate-200">
        {visible.length === 0 ? (
          <div className="p-8 text-center text-xs text-slate-500">
            No preventive interventions match the selected filter.
          </div>
        ) : (
          visible.map((item) => {
            const delta = Number(
              (item.currentRepeatRatePct - item.baselineRepeatRatePct).toFixed(1)
            );
            return (
              <div key={item.id} className="p-5 space-y-3">
                <div className="flex flex-wrap items-start justify-between gap-4">
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
                      <span className="font-mono font-semibold text-slate-800">{item.id}</span>
                      <span aria-hidden="true">·</span>
                      <button
                        onClick={() => onSelectCluster(item.clusterId)}
                        className="inline-flex items-center gap-0.5 font-mono text-blue-800 hover:text-blue-950 cursor-pointer"
                      >
                        {item.clusterId}
                        <ArrowUpRight className="w-3 h-3" />
                      </button>
                      <span aria-hidden="true">·</span>
                      <span>
                        {item.district} / {item.block}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span>{item.assignedOffice}</span>
                      <span aria-hidden="true">·</span>
                      <span className="font-mono tabular-nums">Due {item.dueDate}</span>
                    </div>
                    <h3 className="text-base font-semibold text-slate-900 mt-1">
                      {item.actionTitle}
                    </h3>
                    <p className="text-xs text-slate-600 mt-1 leading-relaxed">
                      {item.actionDescription}
                    </p>
                  </div>

                  {/* Impact Comparison */}
                  <div className="bg-slate-50 rounded-lg px-4 py-2.5 text-right shrink-0">
                    <div className="text-xs text-slate-500">Repeat Rate Impact</div>
                    <div className="mt-0.5 flex items-baseline justify-end gap-2 font-mono tabular-nums">
                      <span className="text-xs text-slate-500">
                        {item.baselineRepeatRatePct}%
                      </span>
                      <span className="text-slate-400">→</span>
                      <span className="text-base font-semibold text-slate-900">
                        {item.currentRepeatRatePct}%
                      </span>
                      {delta < 0 && (
                        <span className="text-xs font-semibold text-emerald-700">{delta}%</span>
                      )}
                    </div>
                  </div>
                </div>

                {/* Officer Notes */}
                <div className="text-xs text-slate-700">
                  {editingNotesId === item.id ? (
                    <div className="flex flex-col sm:flex-row gap-2">
                      <input
                        type="text"
                        value={draftNote}
                        onChange={(e) => setDraftNote(e.target.value)}
                        className="flex-1 px-3 py-1.5 text-xs bg-white border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-800"
                      />
                      <div className="flex items-center gap-2">
                        <button
                          onClick={() => handleSaveNote(item)}
                          disabled={updatingId === item.id}
                          className="px-3 py-1.5 text-xs font-medium text-white bg-blue-900 rounded-md cursor-pointer"
                        >
                          Save Note
                        </button>
                        <button
                          onClick={() => setEditingNotesId(null)}
                          className="px-2 py-1.5 text-xs text-slate-600 cursor-pointer"
                        >
                          Cancel
                        </button>
                      </div>
                    </div>
                  ) : (
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span>
                        <strong className="text-slate-800">Field Status Note:</strong>{' '}
                        {item.actionNotes}
                      </span>
                      <button
                        onClick={() => {
                          setEditingNotesId(item.id);
                          setDraftNote(item.actionNotes);
                        }}
                        className="text-xs text-blue-800 hover:text-blue-950 whitespace-nowrap cursor-pointer"
                      >
                        Edit Note
                      </button>
                    </div>
                  )}
                </div>

                {/* Workflow State & Next Action */}
                <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-slate-100">
                  <div className="text-xs">
                    <span className="text-slate-500">Current Stage: </span>
                    <span
                      className={`font-semibold ${
                        item.status === 'closed_verified'
                          ? 'text-emerald-700'
                          : item.status === 'in_execution'
                            ? 'text-blue-800'
                            : item.status === 'approved'
                              ? 'text-slate-900'
                              : 'text-amber-700'
                      }`}
                    >
                      {STATUS_LABELS[item.status]}
                    </span>
                    <span className="text-slate-400 mx-2">·</span>
                    <span className="text-slate-500">Target: {item.targetStandard}</span>
                  </div>

                  <div className="flex items-center gap-2">
                    {item.status === 'proposed' && (
                      <button
                        onClick={() => handleAdvanceStatus(item, 'approved')}
                        disabled={updatingId === item.id}
                        className="px-3 py-1.5 text-xs font-medium text-white bg-blue-900 hover:bg-blue-950 rounded-md transition-colors cursor-pointer"
                      >
                        Approve Work Order
                      </button>
                    )}
                    {item.status === 'approved' && (
                      <button
                        onClick={() => handleAdvanceStatus(item, 'in_execution')}
                        disabled={updatingId === item.id}
                        className="px-3 py-1.5 text-xs font-medium text-white bg-blue-900 hover:bg-blue-950 rounded-md transition-colors cursor-pointer"
                      >
                        Mark In Field Execution
                      </button>
                    )}
                    {item.status === 'in_execution' && (
                      <button
                        onClick={() => handleAdvanceStatus(item, 'closed_verified')}
                        disabled={updatingId === item.id}
                        className="px-3 py-1.5 text-xs font-medium text-white bg-emerald-700 hover:bg-emerald-800 rounded-md transition-colors cursor-pointer"
                      >
                        Mark Closed &amp; Verified
                      </button>
                    )}
                    {item.status === 'closed_verified' && (
                      <span className="inline-flex items-center gap-1 text-xs font-medium text-emerald-700">
                        <CheckCircle2 className="w-4 h-4" />
                        Impact Verified
                      </span>
                    )}
                  </div>
                </div>
              </div>
            );
          })
        )}
      </div>
    </div>
  );
};
