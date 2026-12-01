export type LanguageCode = 'hi' | 'en' | 'hinglish';

export type ClusterSeverity = 'critical' | 'emerging' | 'monitored';

export type OfficerReviewStatus = 'pending_review' | 'accepted' | 'refined' | 'rejected';

export type InterventionStatus = 'proposed' | 'approved' | 'in_execution' | 'closed_verified';

export type AuditEventType =
  | 'nlp_classification'
  | 'root_cause_synthesis'
  | 'speech_transcription'
  | 'duplicate_detection'
  | 'officer_review'
  | 'intervention_update';

export interface RedactionSummary {
  type: string;
  count: number;
}

export interface GrievanceRecord {
  id: string;
  createdAt: string;
  district: string;
  block: string;
  localityCluster: string;
  department: string;
  taxonomyCode: string;
  taxonomyLabel: string;
  serviceStandardRule: string;
  slaDays: number;
  language: LanguageCode;
  redactedText: string;
  englishSummary: string;
  redactionsApplied: RedactionSummary[];
  status: 'open' | 'reopened' | 'closed_unverified' | 'closed_verified';
  reopenCount: number;
  closedWithinHours: number | null;
  isPrematureClosureFlag: boolean;
  clusterId: string;
  nearDuplicateOfId: string | null;
  similarityScore: number | null;
  anonymizedLocationHash: string;
}

export interface ResolutionQualitySignal {
  label: string;
  value: string;
  benchmark: string;
  flag: 'high_risk' | 'warning' | 'nominal';
}

export interface RootCauseCluster {
  id: string;
  title: string;
  titleHi: string;
  department: string;
  taxonomyCode: string;
  publicServiceRuleRef: string;
  slaDays: number;
  affectedDistricts: string[];
  affectedBlocks: string[];
  ticketCount: number;
  repeatCount: number;
  repeatRatePct: number;
  reopenCount: number;
  prematureClosureRatePct: number;
  avgResolutionDays: number;
  trendDeltaPct: number;
  severity: ClusterSeverity;
  firstDetectedAt: string;
  timeToIdentifyHours: number;
  explainableSummary: string;
  evidenceSignals: ResolutionQualitySignal[];
  supportingTicketIds: string[];
  recommendedInterventions: string[];
  officerReviewStatus: OfficerReviewStatus;
  officerNotes: string;
  reviewedByRole: string | null;
  reviewedAt: string | null;
}

export interface PreventiveIntervention {
  id: string;
  clusterId: string;
  clusterTitle: string;
  department: string;
  district: string;
  block: string;
  actionTitle: string;
  actionDescription: string;
  targetStandard: string;
  status: InterventionStatus;
  assignedOffice: string;
  dueDate: string;
  baselineRepeatRatePct: number;
  currentRepeatRatePct: number;
  actionNotes: string;
  updatedAt: string;
}

export interface TrendAlert {
  id: string;
  clusterId: string;
  title: string;
  district: string;
  block: string;
  department: string;
  spikeMultiplier: number;
  windowLabel: string;
  detectedAt: string;
  severity: ClusterSeverity;
  acknowledged: boolean;
}

export interface BlockMetric {
  name: string;
  totalTickets: number;
  repeatTickets: number;
  repeatRatePct: number;
  prematureClosurePct: number;
  dominantClusterId: string;
  dominantIssue: string;
}

export interface DistrictMetric {
  id: string;
  name: string;
  nameHi: string;
  division: string;
  totalTickets: number;
  repeatCount: number;
  repeatRatePct: number;
  prematureClosurePct: number;
  activeClusters: number;
  emergingAlerts: number;
  avgTimeToIdentifyHours: number;
  svgX: number;
  svgY: number;
  svgPath: string;
  blocks: BlockMetric[];
}

export interface AuditLogEntry {
  id: string;
  timestamp: string;
  eventType: AuditEventType;
  modelUsed: string;
  inputHash: string;
  piiRedactedFields: string[];
  consentVerified?: boolean;
  summary: string;
  reviewerDecision?: string;
  guardrailCheck: string;
}

export interface WeeklyTrendPoint {
  week: string;
  firstTimeTickets: number;
  repeatTickets: number;
  repeatRatePct: number;
}

export interface PilotMetrics {
  classificationF1: number;
  rootCauseAcceptancePct: number;
  repeatComplaintRatePct: number;
  repeatRateDeltaPct: number;
  timeToIdentifyHours: number;
  actionClosureRatePct: number;
  totalDeidentifiedRecords: number;
  baselineNote: string;
}

export interface PilotStateResponse {
  clusters: RootCauseCluster[];
  grievances: GrievanceRecord[];
  interventions: PreventiveIntervention[];
  alerts: TrendAlert[];
  districts: DistrictMetric[];
  auditLogs: AuditLogEntry[];
  weeklyTrend: WeeklyTrendPoint[];
  metrics: PilotMetrics;
}

export interface IntakeAnalysisResult {
  grievance: GrievanceRecord;
  analysis: {
    detectedLanguage: LanguageCode;
    englishSummary: string;
    hindiSummary: string;
    department: string;
    taxonomyCode: string;
    taxonomyLabel: string;
    serviceStandardRule: string;
    slaDays: number;
    matchedClusterId: string | null;
    matchedClusterTitle: string;
    isNearDuplicate: boolean;
    nearDuplicateTicketIds: string[];
    similarityScore: number;
    rootCauseHypothesis: string;
    explainableRationale: string[];
    prematureClosureRisk: 'high' | 'moderate' | 'low';
    recommendedIntervention: string;
    confidence: number;
    guardrailVerified: boolean;
  };
  auditEntry: AuditLogEntry;
}
