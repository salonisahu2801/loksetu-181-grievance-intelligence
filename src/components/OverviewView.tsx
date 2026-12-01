import React, { useState } from 'react';
import { AlertTriangle, ArrowUpRight, Check, Info } from 'lucide-react';
import type {
  PilotMetrics,
  RootCauseCluster,
  TrendAlert,
  WeeklyTrendPoint,
} from '../types/grievance';

interface OverviewViewProps {
  metrics: PilotMetrics;
  alerts: TrendAlert[];
  clusters: RootCauseCluster[];
  weeklyTrend: WeeklyTrendPoint[];
  selectedDistrict: string;
  onSelectCluster: (clusterId: string) => void;
  onAcknowledgeAlert: (alertId: string) => Promise<void>;
  onNavigate: (tab: 'clusters' | 'geospatial' | 'intake' | 'interventions') => void;
}

export const OverviewView: React.FC<OverviewViewProps> = ({
  metrics,
  alerts,
  clusters,
  weeklyTrend,
  selectedDistrict,
  onSelectCluster,
  onAcknowledgeAlert,
  onNavigate,
}) => {
  const [hoveredWeekIdx, setHoveredWeekIdx] = useState<number | null>(null);

  const filteredClusters =
    selectedDistrict === 'All'
      ? clusters
      : clusters.filter((c) => c.affectedDistricts.includes(selectedDistrict));

  const filteredAlerts =
    selectedDistrict === 'All'
      ? alerts
      : alerts.filter((a) => a.district === selectedDistrict);

  const unacknowledgedCount = filteredAlerts.filter((a) => !a.acknowledged).length;

  // SVG Trend Chart Geometry
  const chartW = 680;
  const chartH = 220;
  const padL = 42;
  const padR = 24;
  const padT = 20;
  const padB = 34;
  const plotW = chartW - padL - padR;
  const plotH = chartH - padT - padB;
  const maxRate = 55;

  const points = weeklyTrend.map((pt, idx) => {
    const x = padL + (idx / Math.max(1, weeklyTrend.length - 1)) * plotW;
    const y = padT + plotH - (pt.repeatRatePct / maxRate) * plotH;
    return { x, y, ...pt };
  });

  const linePath = points
    .map((p, i) => `${i === 0 ? 'M' : 'L'} ${p.x.toFixed(1)} ${p.y.toFixed(1)}`)
    .join(' ');

  const areaPath =
    points.length > 0
      ? `${linePath} L ${points[points.length - 1].x.toFixed(1)} ${(padT + plotH).toFixed(1)} L ${points[0].x.toFixed(1)} ${(padT + plotH).toFixed(1)} Z`
      : '';

  const activePoint = hoveredWeekIdx !== null ? points[hoveredWeekIdx] : points[points.length - 1];

  return (
    <div className="space-y-6">
      {/* Departmental Pilot Context Notice */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-white border border-slate-200 rounded-lg px-4 py-3 text-xs text-slate-600">
        <div className="flex items-start sm:items-center gap-2.5">
          <Info className="w-4 h-4 text-blue-800 shrink-0 mt-0.5 sm:mt-0" />
          <span>{metrics.baselineNote}</span>
        </div>
        <button
          onClick={() => onNavigate('intake')}
          className="text-xs font-medium text-blue-800 hover:text-blue-950 underline underline-offset-4 whitespace-nowrap shrink-0 text-left sm:text-right cursor-pointer"
        >
          Test Bilingual Intake &amp; Redaction
        </button>
      </div>

      {/* Pilot Success Measures Strip (5-Column Full Width) */}
      <section aria-label="Pilot Success Measures">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 bg-white border border-slate-200 rounded-lg divide-y sm:divide-y-0 sm:divide-x divide-slate-200">
          <div className="p-4">
            <div className="text-xs font-medium text-slate-500">Repeat Complaint Rate</div>
            <div className="mt-1.5 flex items-baseline gap-2">
              <span className="text-2xl font-semibold text-slate-900 font-mono tabular-nums">
                {metrics.repeatComplaintRatePct}%
              </span>
              <span className="text-xs font-medium text-emerald-700 font-mono tabular-nums">
                {metrics.repeatRateDeltaPct}% vs W01
              </span>
            </div>
            <div className="mt-1 text-xs text-slate-500">Primary prevention outcome</div>
          </div>

          <div className="p-4">
            <div className="text-xs font-medium text-slate-500">Root-Cause Acceptance</div>
            <div className="mt-1.5 flex items-baseline gap-2">
              <span className="text-2xl font-semibold text-slate-900 font-mono tabular-nums">
                {metrics.rootCauseAcceptancePct}%
              </span>
              <span className="text-xs text-slate-500">Officer verified</span>
            </div>
            <div className="mt-1 text-xs text-slate-500">Accepted or refined diagnoses</div>
          </div>

          <div className="p-4">
            <div className="text-xs font-medium text-slate-500">Time to Identify Issue</div>
            <div className="mt-1.5 flex items-baseline gap-2">
              <span className="text-2xl font-semibold text-slate-900 font-mono tabular-nums">
                {metrics.timeToIdentifyHours}h
              </span>
              <span className="text-xs text-slate-500">Mean lag</span>
            </div>
            <div className="mt-1 text-xs text-slate-500">Emerging cluster detection</div>
          </div>

          <div className="p-4">
            <div className="text-xs font-medium text-slate-500">Action Closure Rate</div>
            <div className="mt-1.5 flex items-baseline gap-2">
              <span className="text-2xl font-semibold text-slate-900 font-mono tabular-nums">
                {metrics.actionClosureRatePct}%
              </span>
              <span className="text-xs text-slate-500">In execution / closed</span>
            </div>
            <div className="mt-1 text-xs text-slate-500">Preventive field work orders</div>
          </div>

          <div className="p-4">
            <div className="text-xs font-medium text-slate-500">Classification F1 (Hi/En)</div>
            <div className="mt-1.5 flex items-baseline gap-2">
              <span className="text-2xl font-semibold text-slate-900 font-mono tabular-nums">
                {metrics.classificationF1.toFixed(2)}
              </span>
              <span className="text-xs text-slate-500 font-mono tabular-nums">
                {metrics.totalDeidentifiedRecords.toLocaleString()} records
              </span>
            </div>
            <div className="mt-1 text-xs text-slate-500">De-identified pilot corpus</div>
          </div>
        </div>
      </section>

      {/* Main Split: Repeat-Rate Trajectory Chart + Emerging Trend Alerts */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
        {/* Repeat Complaint Trajectory */}
        <section className="lg:col-span-7 bg-white border border-slate-200 rounded-lg p-5 flex flex-col justify-between">
          <div className="flex flex-wrap items-start justify-between gap-4 mb-4">
            <div>
              <h2 className="text-base font-semibold text-slate-900">
                Repeat-Complaint Rate Trajectory (10-Week Shadow Pilot)
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Share of weekly CM Helpline 181 intake linked to previously closed or recurring asset issues
              </p>
            </div>
            {activePoint && (
              <div className="text-right font-mono tabular-nums">
                <div className="text-xs text-slate-500">{activePoint.week}</div>
                <div className="text-sm font-semibold text-blue-900">
                  {activePoint.repeatRatePct}% repeat · {activePoint.repeatTickets}/{activePoint.firstTimeTickets} tickets
                </div>
              </div>
            )}
          </div>

          <div className="w-full overflow-x-auto">
            <svg
              viewBox={`0 0 ${chartW} ${chartH}`}
              className="w-full h-52 overflow-visible"
              role="img"
              aria-label="10-week repeat complaint rate trend chart"
            >
              <defs>
                <linearGradient id="repeatRateGrad" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#1e3a8a" stopOpacity="0.14" />
                  <stop offset="100%" stopColor="#1e3a8a" stopOpacity="0.0" />
                </linearGradient>
              </defs>

              {[15, 30, 45].map((tick) => {
                const y = padT + plotH - (tick / maxRate) * plotH;
                return (
                  <g key={tick}>
                    <line
                      x1={padL}
                      y1={y}
                      x2={chartW - padR}
                      y2={y}
                      stroke="#e2e8f0"
                      strokeDasharray="3 3"
                    />
                    <text
                      x={padL - 8}
                      y={y + 4}
                      textAnchor="end"
                      className="fill-slate-400 text-[10px] font-mono"
                    >
                      {tick}%
                    </text>
                  </g>
                );
              })}

              {areaPath && <path d={areaPath} fill="url(#repeatRateGrad)" />}
              {linePath && (
                <path
                  d={linePath}
                  fill="none"
                  stroke="#1e3a8a"
                  strokeWidth="2.25"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              )}

              {points.map((p, idx) => {
                const isActive =
                  hoveredWeekIdx === idx || (hoveredWeekIdx === null && idx === points.length - 1);
                return (
                  <g
                    key={p.week}
                    className="cursor-pointer"
                    onMouseEnter={() => setHoveredWeekIdx(idx)}
                    onMouseLeave={() => setHoveredWeekIdx(null)}
                  >
                    <rect
                      x={p.x - plotW / 20}
                      y={padT}
                      width={plotW / 10}
                      height={plotH + 20}
                      fill="transparent"
                    />
                    <circle
                      cx={p.x}
                      cy={p.y}
                      r={isActive ? 5 : 3.2}
                      fill={isActive ? '#1e3a8a' : '#ffffff'}
                      stroke="#1e3a8a"
                      strokeWidth="2"
                    />
                    {(idx % 2 === 0 || idx === points.length - 1) && (
                      <text
                        x={p.x}
                        y={chartH - 8}
                        textAnchor="middle"
                        className="fill-slate-500 text-[10px] font-mono"
                      >
                        {p.week.split(' ')[0]}
                      </text>
                    )}
                  </g>
                );
              })}
            </svg>
          </div>
        </section>

        {/* Emerging Trend Alerts */}
        <section className="lg:col-span-5 bg-white border border-slate-200 rounded-lg p-5 flex flex-col">
          <div className="flex items-center justify-between gap-2 mb-3">
            <div>
              <h2 className="text-base font-semibold text-slate-900">Emerging Cluster Alerts</h2>
              <p className="text-xs text-slate-500 mt-0.5">
                {unacknowledgedCount} pending officer review
              </p>
            </div>
            <button
              onClick={() => onNavigate('geospatial')}
              className="text-xs font-medium text-blue-800 hover:text-blue-950 whitespace-nowrap shrink-0 cursor-pointer"
            >
              Open Hotspot Map
            </button>
          </div>

          <div className="divide-y divide-slate-100 flex-1">
            {filteredAlerts.length === 0 ? (
              <div className="py-8 text-center text-xs text-slate-500">
                No emerging alerts in {selectedDistrict} for this pilot window.
              </div>
            ) : (
              filteredAlerts.map((alert) => (
                <div key={alert.id} className="py-3 first:pt-1 last:pb-1">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <div className="flex items-center gap-2 text-xs">
                        <span
                          className={`font-semibold ${
                            alert.severity === 'critical' ? 'text-red-700' : 'text-amber-700'
                          }`}
                        >
                          {alert.severity === 'critical' ? 'Critical Surge' : 'Emerging Spike'}
                        </span>
                        <span aria-hidden="true" className="text-slate-300">
                          ·
                        </span>
                        <span className="font-mono tabular-nums text-slate-700 font-medium">
                          {alert.spikeMultiplier.toFixed(1)}x baseline
                        </span>
                        <span aria-hidden="true" className="text-slate-300">
                          ·
                        </span>
                        <span className="text-slate-500 truncate">
                          {alert.district} / {alert.block}
                        </span>
                      </div>
                      <p className="text-sm font-medium text-slate-900 mt-1 leading-snug">
                        {alert.title}
                      </p>
                      <div className="text-xs text-slate-500 mt-1">
                        {alert.department} · {alert.windowLabel}
                      </div>
                    </div>
                  </div>

                  <div className="mt-2.5 flex items-center gap-4">
                    <button
                      onClick={() => onSelectCluster(alert.clusterId)}
                      className="inline-flex items-center gap-1 text-xs font-medium text-blue-800 hover:text-blue-950 whitespace-nowrap cursor-pointer"
                    >
                      Inspect Root Cause
                      <ArrowUpRight className="w-3.5 h-3.5" />
                    </button>
                    {!alert.acknowledged ? (
                      <button
                        onClick={() => onAcknowledgeAlert(alert.id)}
                        className="inline-flex items-center gap-1 text-xs text-slate-600 hover:text-slate-900 whitespace-nowrap cursor-pointer"
                      >
                        <Check className="w-3.5 h-3.5" />
                        Acknowledge
                      </button>
                    ) : (
                      <span className="text-xs text-slate-400">Acknowledged</span>
                    )}
                  </div>
                </div>
              ))
            )}
          </div>
        </section>
      </div>

      {/* Priority Root-Cause Clusters Table */}
      <section className="bg-white border border-slate-200 rounded-lg overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-semibold text-slate-900">
              Systemic Root-Cause Clusters
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Aggregated beyond ticket-level labels to expose repeat-location patterns and premature closures
            </p>
          </div>
          <button
            onClick={() => onNavigate('clusters')}
            className="px-3 py-1.5 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            View All Clusters &amp; Feedback
          </button>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-xs font-medium text-slate-500">
                <th className="py-2.5 px-4">Cluster &amp; Service Standard</th>
                <th className="py-2.5 px-4">Department</th>
                <th className="py-2.5 px-4 text-right">Tickets</th>
                <th className="py-2.5 px-4 text-right">Repeat Rate</th>
                <th className="py-2.5 px-4 text-right">Unverified &lt;24h</th>
                <th className="py-2.5 px-4">Officer Review</th>
                <th className="py-2.5 px-4 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-sm">
              {filteredClusters.map((cluster) => (
                <tr
                  key={cluster.id}
                  onClick={() => onSelectCluster(cluster.id)}
                  className="hover:bg-slate-50/80 transition-colors cursor-pointer"
                >
                  <td className="py-3 px-4 max-w-md">
                    <div className="flex items-center gap-2 text-xs text-slate-500">
                      <span className="font-mono font-medium text-slate-700">{cluster.id}</span>
                      <span aria-hidden="true">·</span>
                      <span
                        className={
                          cluster.severity === 'critical'
                            ? 'text-red-700 font-medium'
                            : cluster.severity === 'emerging'
                              ? 'text-amber-700 font-medium'
                              : 'text-slate-600'
                        }
                      >
                        {cluster.severity === 'critical'
                          ? 'Critical'
                          : cluster.severity === 'emerging'
                            ? 'Emerging'
                            : 'Monitored'}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span className="truncate">{cluster.affectedDistricts.join(', ')}</span>
                    </div>
                    <div className="font-medium text-slate-900 mt-0.5 leading-snug">
                      {cluster.title}
                    </div>
                  </td>
                  <td className="py-3 px-4 text-xs text-slate-600 whitespace-nowrap">
                    {cluster.department}
                  </td>
                  <td className="py-3 px-4 text-right font-mono tabular-nums text-slate-900">
                    {cluster.ticketCount}
                  </td>
                  <td className="py-3 px-4 text-right font-mono tabular-nums">
                    <span
                      className={
                        cluster.repeatRatePct >= 38
                          ? 'text-red-700 font-semibold'
                          : 'text-amber-700 font-medium'
                      }
                    >
                      {cluster.repeatRatePct.toFixed(1)}%
                    </span>
                  </td>
                  <td className="py-3 px-4 text-right font-mono tabular-nums text-slate-700">
                    {cluster.prematureClosureRatePct.toFixed(1)}%
                  </td>
                  <td className="py-3 px-4 text-xs whitespace-nowrap">
                    {cluster.officerReviewStatus === 'accepted' && (
                      <span className="text-emerald-700 font-medium">Accepted by Officer</span>
                    )}
                    {cluster.officerReviewStatus === 'refined' && (
                      <span className="text-blue-800 font-medium">Refined Scope</span>
                    )}
                    {cluster.officerReviewStatus === 'rejected' && (
                      <span className="text-slate-500">Rejected</span>
                    )}
                    {cluster.officerReviewStatus === 'pending_review' && (
                      <span className="inline-flex items-center gap-1 text-amber-700 font-medium">
                        <AlertTriangle className="w-3.5 h-3.5" />
                        Pending Review
                      </span>
                    )}
                  </td>
                  <td className="py-3 px-4 text-right whitespace-nowrap">
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        onSelectCluster(cluster.id);
                      }}
                      className="text-xs font-medium text-blue-800 hover:text-blue-950 cursor-pointer"
                    >
                      Inspect
                    </button>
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
