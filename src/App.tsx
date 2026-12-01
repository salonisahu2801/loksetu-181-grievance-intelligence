import React, { useCallback, useEffect, useState } from 'react';
import {
  Activity,
  CheckSquare,
  FileSearch,
  Layers,
  Map,
  Menu,
  ShieldCheck,
  X,
} from 'lucide-react';
import { OverviewView } from './components/OverviewView';
import { ClustersView } from './components/ClustersView';
import { GeospatialView } from './components/GeospatialView';
import { IntakeLabView } from './components/IntakeLabView';
import { InterventionsView } from './components/InterventionsView';
import { GovernanceView } from './components/GovernanceView';
import type {
  IntakeAnalysisResult,
  InterventionStatus,
  OfficerReviewStatus,
  PilotStateResponse,
} from './types/grievance';

type WorkspaceTab =
  | 'overview'
  | 'clusters'
  | 'geospatial'
  | 'intake'
  | 'interventions'
  | 'governance';

const NAV_ITEMS: Array<{
  id: WorkspaceTab;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}> = [
  { id: 'overview', label: 'Overview & Alerts', icon: Activity },
  { id: 'clusters', label: 'Root-Cause Clusters', icon: Layers },
  { id: 'geospatial', label: 'Geospatial Hotspots', icon: Map },
  { id: 'intake', label: 'Intake & Redaction Lab', icon: FileSearch },
  { id: 'interventions', label: 'Interventions & Feedback', icon: CheckSquare },
  { id: 'governance', label: 'Governance & Audit Log', icon: ShieldCheck },
];

export default function App() {
  const [activeTab, setActiveTab] = useState<WorkspaceTab>('overview');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const [pilotState, setPilotState] = useState<PilotStateResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [selectedDistrict, setSelectedDistrict] = useState<string>('All');
  const [selectedClusterId, setSelectedClusterId] = useState<string>('RC-PHE-01');

  const fetchPilotState = useCallback(async () => {
    try {
      const res = await fetch('/api/pilot-state');
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to load pilot data.');
      setPilotState(data as PilotStateResponse);
      setError(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to connect to analytics server.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchPilotState();
  }, [fetchPilotState]);

  const handleSelectCluster = (clusterId: string) => {
    setSelectedClusterId(clusterId);
    setActiveTab('clusters');
  };

  const handleAcknowledgeAlert = async (alertId: string) => {
    const res = await fetch(`/api/alerts/${alertId}/acknowledge`, { method: 'POST' });
    if (res.ok) {
      await fetchPilotState();
    }
  };

  const handleSubmitReview = async (
    clusterId: string,
    decision: OfficerReviewStatus,
    officerNotes: string,
    reviewerRole: string
  ) => {
    const res = await fetch(`/api/clusters/${clusterId}/review`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ decision, officerNotes, reviewerRole }),
    });
    if (res.ok) {
      await fetchPilotState();
    }
  };

  const handleCreateIntervention = async (payload: {
    clusterId: string;
    actionTitle: string;
    actionDescription: string;
    assignedOffice: string;
    district: string;
    block: string;
    dueDate: string;
  }) => {
    const res = await fetch('/api/interventions', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    if (res.ok) {
      await fetchPilotState();
    }
  };

  const handleUpdateIntervention = async (
    id: string,
    status: InterventionStatus,
    actionNotes: string
  ) => {
    const res = await fetch(`/api/interventions/${id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ status, actionNotes }),
    });
    if (res.ok) {
      await fetchPilotState();
    }
  };

  const handleAnalysisComplete = async (_result: IntakeAnalysisResult) => {
    await fetchPilotState();
  };

  const activeNavLabel = NAV_ITEMS.find((n) => n.id === activeTab)?.label ?? 'Overview';

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 flex">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex lg:w-64 lg:flex-col lg:fixed lg:inset-y-0 bg-white border-r border-slate-200 z-30">
        <div className="h-14 px-5 border-b border-slate-200 flex items-center gap-2.5">
          <img
            src="/favicon.ico"
            alt="LokSetu 181 logo"
            referrerPolicy="no-referrer"
            className="w-7 h-7 rounded-md object-cover border border-slate-200 shrink-0"
          />
          <span className="text-base font-bold tracking-tight text-slate-900 whitespace-nowrap">
            LokSetu 181
          </span>
        </div>

        <div className="px-4 py-4 border-b border-slate-100 text-xs text-slate-500 space-y-0.5">
          <div className="font-medium text-slate-800">MP Public Service Management</div>
          <div>CM Helpline 181 · Shadow Pilot</div>
        </div>

        <nav className="flex-1 px-3 py-4 space-y-1" aria-label="Primary Sidebar Navigation">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const isActive = activeTab === item.id;
            return (
              <button
                key={item.id}
                onClick={() => setActiveTab(item.id)}
                className={`w-full flex items-center gap-3 px-3 py-2.5 text-sm rounded-lg transition-colors text-left whitespace-nowrap cursor-pointer ${
                  isActive
                    ? 'bg-blue-50 text-blue-950 font-semibold'
                    : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900 font-medium'
                }`}
              >
                <Icon
                  className={`w-4 h-4 shrink-0 ${isActive ? 'text-blue-900' : 'text-slate-400'}`}
                />
                <span className="truncate">{item.label}</span>
              </button>
            );
          })}
        </nav>

        <div className="p-4 border-t border-slate-200 text-xs text-slate-500 space-y-1">
          <div className="font-medium text-slate-700">Diagnostic Mode Only</div>
          <div className="leading-relaxed">
            No automated adverse action against complainants or officers. All text de-identified.
          </div>
        </div>
      </aside>

      {/* Mobile Navigation Drawer */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-slate-900/40"
            onClick={() => setMobileMenuOpen(false)}
          />
          <aside className="relative w-64 max-w-xs bg-white h-full border-r border-slate-200 flex flex-col z-10">
            <div className="h-14 px-4 border-b border-slate-200 flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <img
                  src="/favicon.ico"
                  alt="LokSetu 181 logo"
                  referrerPolicy="no-referrer"
                  className="w-7 h-7 rounded-md object-cover border border-slate-200 shrink-0"
                />
                <span className="text-base font-bold text-slate-900">LokSetu 181</span>
              </div>
              <button
                onClick={() => setMobileMenuOpen(false)}
                className="p-1.5 text-slate-500 hover:text-slate-900 cursor-pointer"
                aria-label="Close navigation menu"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <nav className="flex-1 p-3 space-y-1">
              {NAV_ITEMS.map((item) => {
                const Icon = item.icon;
                const isActive = activeTab === item.id;
                return (
                  <button
                    key={item.id}
                    onClick={() => {
                      setActiveTab(item.id);
                      setMobileMenuOpen(false);
                    }}
                    className={`w-full flex items-center gap-3 px-3 py-2.5 text-sm rounded-lg text-left cursor-pointer ${
                      isActive
                        ? 'bg-blue-50 text-blue-950 font-semibold'
                        : 'text-slate-600 hover:bg-slate-100 font-medium'
                    }`}
                  >
                    <Icon className="w-4 h-4 shrink-0" />
                    <span>{item.label}</span>
                  </button>
                );
              })}
            </nav>
          </aside>
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex-1 lg:pl-64 flex flex-col min-w-0">
        {/* Top Bar Contract: Contextual Breadcrumbs Left, Primary Actions Right */}
        <header className="sticky top-0 z-20 h-14 bg-white border-b border-slate-200 px-4 sm:px-6 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <button
              onClick={() => setMobileMenuOpen(true)}
              className="lg:hidden p-1.5 text-slate-600 hover:text-slate-900 cursor-pointer"
              aria-label="Open navigation menu"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="flex items-center gap-2 text-xs sm:text-sm text-slate-500 truncate">
              <span className="hidden sm:inline">Public Service Management</span>
              <span className="hidden sm:inline text-slate-300">/</span>
              <span className="hidden md:inline">CM Helpline 181</span>
              <span className="hidden md:inline text-slate-300">/</span>
              <span className="font-semibold text-slate-900 truncate">{activeNavLabel}</span>
            </div>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            <select
              aria-label="Filter by Pilot District"
              value={selectedDistrict}
              onChange={(e) => setSelectedDistrict(e.target.value)}
              className="px-3 py-1.5 text-xs font-medium bg-slate-50 border border-slate-200 rounded-lg text-slate-700 focus:outline-none focus:ring-2 focus:ring-blue-800 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <option value="All">All 5 Pilot Districts</option>
              <option value="Bhopal">Bhopal</option>
              <option value="Indore">Indore</option>
              <option value="Jabalpur">Jabalpur</option>
              <option value="Gwalior">Gwalior</option>
              <option value="Ujjain">Ujjain</option>
            </select>

            <button
              onClick={() => setActiveTab('intake')}
              className="px-3.5 py-1.5 text-xs font-medium text-white bg-blue-900 hover:bg-blue-950 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Analyze Grievance
            </button>
          </div>
        </header>

        {/* Main Viewport */}
        <main className="flex-1 p-4 sm:p-6 max-w-[1320px] w-full mx-auto">
          {loading && (
            <div className="space-y-4">
              <div className="h-24 bg-white border border-slate-200 rounded-lg animate-pulse" />
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
                <div className="lg:col-span-7 h-64 bg-white border border-slate-200 rounded-lg animate-pulse" />
                <div className="lg:col-span-5 h-64 bg-white border border-slate-200 rounded-lg animate-pulse" />
              </div>
            </div>
          )}

          {!loading && error && (
            <div className="bg-white border border-red-200 rounded-lg p-6 text-sm text-red-800 space-y-2">
              <div className="font-semibold">Failed to load pilot workspace</div>
              <p className="text-xs">{error}</p>
              <button
                onClick={fetchPilotState}
                className="px-3 py-1.5 text-xs font-medium text-white bg-red-700 rounded-md cursor-pointer"
              >
                Retry Connection
              </button>
            </div>
          )}

          {!loading && !error && pilotState && (
            <>
              {activeTab === 'overview' && (
                <OverviewView
                  metrics={pilotState.metrics}
                  alerts={pilotState.alerts}
                  clusters={pilotState.clusters}
                  weeklyTrend={pilotState.weeklyTrend}
                  selectedDistrict={selectedDistrict}
                  onSelectCluster={handleSelectCluster}
                  onAcknowledgeAlert={handleAcknowledgeAlert}
                  onNavigate={(tab) => setActiveTab(tab)}
                />
              )}

              {activeTab === 'clusters' && (
                <ClustersView
                  clusters={pilotState.clusters}
                  grievances={pilotState.grievances}
                  selectedClusterId={selectedClusterId}
                  selectedDistrict={selectedDistrict}
                  onSelectClusterId={setSelectedClusterId}
                  onSubmitReview={handleSubmitReview}
                  onCreateIntervention={handleCreateIntervention}
                />
              )}

              {activeTab === 'geospatial' && (
                <GeospatialView
                  districts={pilotState.districts}
                  selectedDistrict={selectedDistrict}
                  onSelectDistrict={setSelectedDistrict}
                  onSelectCluster={handleSelectCluster}
                />
              )}

              {activeTab === 'intake' && (
                <IntakeLabView
                  districts={pilotState.districts}
                  onAnalysisComplete={handleAnalysisComplete}
                  onSelectCluster={handleSelectCluster}
                />
              )}

              {activeTab === 'interventions' && (
                <InterventionsView
                  interventions={pilotState.interventions}
                  metrics={pilotState.metrics}
                  selectedDistrict={selectedDistrict}
                  onUpdateIntervention={handleUpdateIntervention}
                  onSelectCluster={handleSelectCluster}
                />
              )}

              {activeTab === 'governance' && (
                <GovernanceView auditLogs={pilotState.auditLogs} />
              )}
            </>
          )}
        </main>
      </div>
    </div>
  );
}
