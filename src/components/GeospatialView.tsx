import React, { useState } from 'react';
import { ArrowUpRight, MapPin } from 'lucide-react';
import type { DistrictMetric } from '../types/grievance';

interface GeospatialViewProps {
  districts: DistrictMetric[];
  selectedDistrict: string;
  onSelectDistrict: (districtName: string) => void;
  onSelectCluster: (clusterId: string) => void;
}

type MapLayer = 'repeatRate' | 'prematureClosure' | 'alerts';

export const GeospatialView: React.FC<GeospatialViewProps> = ({
  districts,
  selectedDistrict,
  onSelectDistrict,
  onSelectCluster,
}) => {
  const [layer, setLayer] = useState<MapLayer>('repeatRate');

  const activeDistrict =
    districts.find((d) => d.name === selectedDistrict) ?? districts[2] ?? districts[0];

  const getFillColor = (d: DistrictMetric, isSelected: boolean): string => {
    if (layer === 'repeatRate') {
      if (d.repeatRatePct >= 38) return isSelected ? '#991b1b' : '#dc2626';
      if (d.repeatRatePct >= 34) return isSelected ? '#b45309' : '#d97706';
      return isSelected ? '#1e3a8a' : '#2563eb';
    }
    if (layer === 'prematureClosure') {
      if (d.prematureClosurePct >= 28) return isSelected ? '#991b1b' : '#dc2626';
      if (d.prematureClosurePct >= 25) return isSelected ? '#b45309' : '#d97706';
      return isSelected ? '#1e3a8a' : '#2563eb';
    }
    if (d.emergingAlerts >= 2) return isSelected ? '#991b1b' : '#dc2626';
    if (d.emergingAlerts === 1) return isSelected ? '#b45309' : '#d97706';
    return isSelected ? '#15803d' : '#16a34a';
  };

  return (
    <div className="space-y-6">
      {/* Layer Switcher Bar */}
      <div className="flex flex-wrap items-center justify-between gap-4 bg-white border border-slate-200 rounded-lg px-4 py-3">
        <div>
          <h2 className="text-sm font-semibold text-slate-900">
            Madhya Pradesh Pilot District &amp; Block Hotspot Map (5 Districts)
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Spatial aggregation at block and gram-panchayat / ward level without exposing individual complainant coordinates
          </p>
        </div>

        <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg">
          {(
            [
              { id: 'repeatRate', label: 'Repeat Complaint %' },
              { id: 'prematureClosure', label: 'Premature Closure %' },
              { id: 'alerts', label: 'Emerging Alerts' },
            ] as const
          ).map((opt) => (
            <button
              key={opt.id}
              onClick={() => setLayer(opt.id)}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                layer === opt.id
                  ? 'bg-white text-slate-900 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {opt.label}
            </button>
          ))}
        </div>
      </div>

      {/* Map + District Detail Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
        {/* Interactive Regional SVG Map */}
        <section className="lg:col-span-7 bg-white border border-slate-200 rounded-lg p-5 flex flex-col justify-between">
          <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
            <span className="text-xs font-medium text-slate-600">
              Click any pilot district polygon to inspect block-level hotspots
            </span>
            <div className="flex items-center gap-4 text-xs text-slate-500">
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-sm bg-red-600 inline-block" />
                High Concentration
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-sm bg-amber-600 inline-block" />
                Elevated
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-sm bg-blue-600 inline-block" />
                Stabilizing
              </span>
            </div>
          </div>

          <div className="w-full bg-slate-50 rounded-lg border border-slate-200/80 p-3">
            <svg
              viewBox="0 0 650 420"
              className="w-full h-auto max-h-[380px]"
              role="img"
              aria-label="Madhya Pradesh 5-district pilot geospatial hotspot map"
            >
              {/* Subtle Madhya Pradesh outline silhouette for spatial orientation */}
              <path
                d="M72,225 L125,148 L228,125 L262,48 L368,38 L405,122 L530,152 L598,242 L555,358 L412,355 L268,342 L182,395 L82,352 Z"
                fill="#f1f5f9"
                stroke="#cbd5e1"
                strokeWidth="1.5"
                strokeDasharray="4 4"
              />

              {/* Corridor reference lines */}
              <line
                x1="318"
                y1="110"
                x2="302"
                y2="258"
                stroke="#cbd5e1"
                strokeWidth="1"
                strokeDasharray="2 3"
              />
              <line
                x1="302"
                y1="258"
                x2="158"
                y2="325"
                stroke="#cbd5e1"
                strokeWidth="1"
                strokeDasharray="2 3"
              />
              <line
                x1="302"
                y1="258"
                x2="492"
                y2="274"
                stroke="#cbd5e1"
                strokeWidth="1"
                strokeDasharray="2 3"
              />
              <line
                x1="162"
                y1="222"
                x2="158"
                y2="325"
                stroke="#cbd5e1"
                strokeWidth="1"
                strokeDasharray="2 3"
              />

              {districts.map((d) => {
                const isSelected = activeDistrict?.id === d.id;
                const fill = getFillColor(d, isSelected);
                const metricDisplay =
                  layer === 'repeatRate'
                    ? `${d.repeatRatePct}%`
                    : layer === 'prematureClosure'
                      ? `${d.prematureClosurePct}%`
                      : `${d.emergingAlerts} alerts`;

                return (
                  <g
                    key={d.id}
                    onClick={() => onSelectDistrict(d.name)}
                    className="cursor-pointer transition-opacity"
                  >
                    <path
                      d={d.svgPath}
                      fill={fill}
                      fillOpacity={isSelected ? 0.92 : 0.72}
                      stroke={isSelected ? '#0f172a' : '#ffffff'}
                      strokeWidth={isSelected ? 2.5 : 1.5}
                    />
                    <text
                      x={d.svgX}
                      y={d.svgY - 6}
                      textAnchor="middle"
                      className="fill-white text-[13px] font-semibold pointer-events-none"
                    >
                      {d.name}
                    </text>
                    <text
                      x={d.svgX}
                      y={d.svgY + 11}
                      textAnchor="middle"
                      className="fill-white/95 text-[11px] font-mono tabular-nums pointer-events-none"
                    >
                      {metricDisplay}
                    </text>
                  </g>
                );
              })}

              <text x="18" y="402" className="fill-slate-400 text-[10px]">
                Madhya Pradesh Pilot Geography · Aggregated District &amp; Block Boundaries
              </text>
            </svg>
          </div>
        </section>

        {/* Selected District Summary & Block Breakdown */}
        <section className="lg:col-span-5 bg-white border border-slate-200 rounded-lg p-5 flex flex-col justify-between">
          {activeDistrict && (
            <div className="space-y-4">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <div className="flex items-center gap-2 text-xs text-slate-500">
                    <MapPin className="w-3.5 h-3.5 text-blue-800" />
                    <span>{activeDistrict.division}</span>
                    <span aria-hidden="true">·</span>
                    <span>{activeDistrict.nameHi}</span>
                  </div>
                  <h3 className="text-xl font-semibold text-slate-900 mt-1">
                    {activeDistrict.name} District Profile
                  </h3>
                </div>
                {selectedDistrict !== 'All' && (
                  <button
                    onClick={() => onSelectDistrict('All')}
                    className="text-xs font-medium text-blue-800 hover:text-blue-950 whitespace-nowrap cursor-pointer"
                  >
                    Reset to All Districts
                  </button>
                )}
              </div>

              <div className="grid grid-cols-3 gap-3 bg-slate-50 rounded-lg p-3.5">
                <div>
                  <div className="text-xs text-slate-500">Repeat Rate</div>
                  <div className="text-lg font-semibold font-mono tabular-nums text-red-700 mt-0.5">
                    {activeDistrict.repeatRatePct}%
                  </div>
                </div>
                <div>
                  <div className="text-xs text-slate-500">Premature &lt;24h</div>
                  <div className="text-lg font-semibold font-mono tabular-nums text-amber-700 mt-0.5">
                    {activeDistrict.prematureClosurePct}%
                  </div>
                </div>
                <div>
                  <div className="text-xs text-slate-500">Mean TTI</div>
                  <div className="text-lg font-semibold font-mono tabular-nums text-slate-900 mt-0.5">
                    {activeDistrict.avgTimeToIdentifyHours}h
                  </div>
                </div>
              </div>

              <div>
                <h4 className="text-xs font-semibold text-slate-700 uppercase tracking-wider mb-2">
                  Block / Urban Zone Breakdown
                </h4>
                <div className="divide-y divide-slate-100 border border-slate-200 rounded-lg">
                  {activeDistrict.blocks.map((block) => (
                    <div key={block.name} className="p-3.5">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-sm font-semibold text-slate-900">{block.name}</span>
                        <span className="text-xs font-mono tabular-nums font-semibold text-red-700">
                          {block.repeatRatePct}% repeat ({block.repeatTickets}/{block.totalTickets})
                        </span>
                      </div>
                      <div className="text-xs text-slate-600 mt-1">{block.dominantIssue}</div>
                      <div className="mt-2 flex items-center justify-between text-xs">
                        <span className="text-slate-500 font-mono tabular-nums">
                          Unverified &lt;24h: {block.prematureClosurePct}%
                        </span>
                        <button
                          onClick={() => onSelectCluster(block.dominantClusterId)}
                          className="inline-flex items-center gap-1 font-medium text-blue-800 hover:text-blue-950 cursor-pointer"
                        >
                          Open {block.dominantClusterId}
                          <ArrowUpRight className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}
        </section>
      </div>

      {/* All 5 Pilot Districts Comparison Table */}
      <section className="bg-white border border-slate-200 rounded-lg overflow-hidden">
        <div className="px-5 py-3.5 border-b border-slate-200">
          <h3 className="text-sm font-semibold text-slate-900">
            Cross-District Pilot Comparison (De-identified Cohort)
          </h3>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-xs font-medium text-slate-500">
                <th className="py-2.5 px-4">District</th>
                <th className="py-2.5 px-4">Division</th>
                <th className="py-2.5 px-4 text-right">Total Tickets</th>
                <th className="py-2.5 px-4 text-right">Repeat Tickets</th>
                <th className="py-2.5 px-4 text-right">Repeat Rate</th>
                <th className="py-2.5 px-4 text-right">Premature Closure</th>
                <th className="py-2.5 px-4 text-right">Active Clusters</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-sm">
              {districts.map((d) => {
                const isSelected = activeDistrict?.id === d.id;
                return (
                  <tr
                    key={d.id}
                    onClick={() => onSelectDistrict(d.name)}
                    className={`cursor-pointer transition-colors ${
                      isSelected ? 'bg-blue-50/60' : 'hover:bg-slate-50'
                    }`}
                  >
                    <td className="py-2.5 px-4 font-medium text-slate-900">
                      {d.name} <span className="text-xs text-slate-500 font-normal">({d.nameHi})</span>
                    </td>
                    <td className="py-2.5 px-4 text-xs text-slate-600">{d.division}</td>
                    <td className="py-2.5 px-4 text-right font-mono tabular-nums">
                      {d.totalTickets}
                    </td>
                    <td className="py-2.5 px-4 text-right font-mono tabular-nums">
                      {d.repeatCount}
                    </td>
                    <td className="py-2.5 px-4 text-right font-mono tabular-nums font-medium text-red-700">
                      {d.repeatRatePct}%
                    </td>
                    <td className="py-2.5 px-4 text-right font-mono tabular-nums text-amber-700">
                      {d.prematureClosurePct}%
                    </td>
                    <td className="py-2.5 px-4 text-right font-mono tabular-nums">
                      {d.activeClusters}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
};
