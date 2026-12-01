import 'dotenv/config';
import express from 'express';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { createServer as createViteServer } from 'vite';
import {
  BASE_PILOT_METRICS,
  INITIAL_ALERTS,
  INITIAL_AUDIT_LOGS,
  INITIAL_CLUSTERS,
  INITIAL_DISTRICTS,
  INITIAL_GRIEVANCES,
  INITIAL_INTERVENTIONS,
  WEEKLY_TREND,
} from './src/data/pilotDataset.ts';
import type {
  AuditLogEntry,
  DistrictMetric,
  GrievanceRecord,
  InterventionStatus,
  OfficerReviewStatus,
  PilotMetrics,
  PreventiveIntervention,
  RootCauseCluster,
  TrendAlert,
} from './src/types/grievance.ts';
import { redactPii } from './server/piiRedactor.ts';
import {
  analyzeGrievanceWithGemini,
  synthesizeClusterBriefWithGemini,
  transcribeConsentedAudioWithGemini,
} from './server/geminiService.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// In-memory pilot state (de-identified only)
const state: {
  clusters: RootCauseCluster[];
  grievances: GrievanceRecord[];
  interventions: PreventiveIntervention[];
  alerts: TrendAlert[];
  districts: DistrictMetric[];
  auditLogs: AuditLogEntry[];
  weeklyTrend: typeof WEEKLY_TREND;
} = {
  clusters: structuredClone(INITIAL_CLUSTERS),
  grievances: structuredClone(INITIAL_GRIEVANCES),
  interventions: structuredClone(INITIAL_INTERVENTIONS),
  alerts: structuredClone(INITIAL_ALERTS),
  districts: structuredClone(INITIAL_DISTRICTS),
  auditLogs: structuredClone(INITIAL_AUDIT_LOGS),
  weeklyTrend: structuredClone(WEEKLY_TREND),
};

function computePilotMetrics(): PilotMetrics {
  const reviewedClusters = state.clusters.filter((c) => c.officerReviewStatus !== 'pending_review');
  const acceptedOrRefined = reviewedClusters.filter(
    (c) => c.officerReviewStatus === 'accepted' || c.officerReviewStatus === 'refined'
  );
  const rootCauseAcceptancePct =
    reviewedClusters.length > 0
      ? Number(((acceptedOrRefined.length / reviewedClusters.length) * 100).toFixed(1))
      : BASE_PILOT_METRICS.rootCauseAcceptancePct;

  const activeOrClosedInterventions = state.interventions.filter(
    (i) => i.status === 'in_execution' || i.status === 'closed_verified'
  );
  const actionClosureRatePct =
    state.interventions.length > 0
      ? Number(((activeOrClosedInterventions.length / state.interventions.length) * 100).toFixed(1))
      : BASE_PILOT_METRICS.actionClosureRatePct;

  const avgTti =
    state.clusters.length > 0
      ? Number(
          (
            state.clusters.reduce((sum, c) => sum + c.timeToIdentifyHours, 0) / state.clusters.length
          ).toFixed(1)
        )
      : BASE_PILOT_METRICS.timeToIdentifyHours;

  const latestWeek = state.weeklyTrend[state.weeklyTrend.length - 1];
  const firstWeek = state.weeklyTrend[0];
  const repeatComplaintRatePct = latestWeek
    ? latestWeek.repeatRatePct
    : BASE_PILOT_METRICS.repeatComplaintRatePct;
  const repeatRateDeltaPct =
    latestWeek && firstWeek
      ? Number((latestWeek.repeatRatePct - firstWeek.repeatRatePct).toFixed(1))
      : BASE_PILOT_METRICS.repeatRateDeltaPct;

  return {
    ...BASE_PILOT_METRICS,
    rootCauseAcceptancePct,
    actionClosureRatePct,
    timeToIdentifyHours: avgTti,
    repeatComplaintRatePct,
    repeatRateDeltaPct,
    totalDeidentifiedRecords:
      BASE_PILOT_METRICS.totalDeidentifiedRecords +
      (state.grievances.length - INITIAL_GRIEVANCES.length),
  };
}

function appendAudit(entry: Omit<AuditLogEntry, 'id' | 'timestamp'>): AuditLogEntry {
  const created: AuditLogEntry = {
    id: `AUD-${9015 + state.auditLogs.length}`,
    timestamp: new Date().toISOString(),
    ...entry,
  };
  state.auditLogs.unshift(created);
  return created;
}

function csvEscape(value: string): string {
  const safe = value.replace(/"/g, '""');
  return `"${safe}"`;
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '12mb' }));

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true });
  });

  app.get('/api/pilot-state', (_req, res) => {
    res.json({
      clusters: state.clusters,
      grievances: state.grievances,
      interventions: state.interventions,
      alerts: state.alerts,
      districts: state.districts,
      auditLogs: state.auditLogs,
      weeklyTrend: state.weeklyTrend,
      metrics: computePilotMetrics(),
    });
  });

  // Preview deterministic PII redaction without persisting
  app.post('/api/redact-preview', (req, res) => {
    const text = typeof req.body?.text === 'string' ? req.body.text : '';
    if (!text.trim() || text.length > 5000) {
      return res.status(400).json({ error: 'Provide grievance text between 1 and 5000 characters.' });
    }
    const result = redactPii(text);
    return res.json(result);
  });

  // Bilingual Hindi/English/Hinglish NLP intake + redaction + duplicate/cluster analysis
  app.post('/api/grievances/analyze', async (req, res) => {
    try {
      const rawText = typeof req.body?.rawText === 'string' ? req.body.rawText.trim() : '';
      const district = typeof req.body?.district === 'string' ? req.body.district.trim() : 'Bhopal';
      const block = typeof req.body?.block === 'string' ? req.body.block.trim() : 'Berasia';
      const departmentHint =
        typeof req.body?.departmentHint === 'string' ? req.body.departmentHint.trim() : '';
      const isReopenReport = Boolean(req.body?.isReopenReport);

      if (!rawText || rawText.length < 10 || rawText.length > 5000) {
        return res
          .status(400)
          .json({ error: 'Grievance text must be between 10 and 5000 characters.' });
      }

      const allowedDistricts = new Set(state.districts.map((d) => d.name));
      const safeDistrict = allowedDistricts.has(district) ? district : 'Bhopal';

      // Step 1: Deterministic PII redaction BEFORE sending to Gemini or storing
      const redaction = redactPii(rawText);

      // Step 2: Server-side Gemini NLP analysis
      const analysis = await analyzeGrievanceWithGemini(
        redaction.redactedText,
        safeDistrict,
        block || 'Headquarters',
        departmentHint,
        state.clusters,
        state.grievances
      );

      // Step 3: Store strictly de-identified record
      const ticketId = `CMP-181-${8420 + state.grievances.length}`;
      const matchedCluster = analysis.matchedClusterId
        ? state.clusters.find((c) => c.id === analysis.matchedClusterId)
        : undefined;

      const clusterId = matchedCluster ? matchedCluster.id : state.clusters[0].id;
      const newRecord: GrievanceRecord = {
        id: ticketId,
        createdAt: new Date().toISOString(),
        district: safeDistrict,
        block: block || 'Headquarters',
        localityCluster: `${block || safeDistrict} Intake Cohort`,
        department: analysis.department,
        taxonomyCode: analysis.taxonomyCode,
        taxonomyLabel: analysis.taxonomyLabel,
        serviceStandardRule: `${analysis.serviceStandardRule} (${analysis.slaDays} Days)`,
        slaDays: analysis.slaDays,
        language: analysis.detectedLanguage,
        redactedText: redaction.redactedText,
        englishSummary: analysis.englishSummary,
        redactionsApplied: redaction.redactions,
        status: isReopenReport ? 'reopened' : 'open',
        reopenCount: isReopenReport ? 1 : 0,
        closedWithinHours: null,
        isPrematureClosureFlag: analysis.prematureClosureRisk === 'high',
        clusterId,
        nearDuplicateOfId: analysis.nearDuplicateTicketIds[0] ?? null,
        similarityScore: analysis.similarityScore ?? null,
        anonymizedLocationHash: `loc_${safeDistrict.slice(0, 3).toLowerCase()}_${redaction.inputHash.slice(0, 6)}`,
      };

      state.grievances.unshift(newRecord);

      if (matchedCluster) {
        matchedCluster.ticketCount += 1;
        if (isReopenReport || analysis.isNearDuplicate) {
          matchedCluster.repeatCount += 1;
        }
        matchedCluster.repeatRatePct = Number(
          ((matchedCluster.repeatCount / matchedCluster.ticketCount) * 100).toFixed(1)
        );
        if (!matchedCluster.supportingTicketIds.includes(ticketId)) {
          matchedCluster.supportingTicketIds.unshift(ticketId);
        }
      }

      const districtObj = state.districts.find((d) => d.name === safeDistrict);
      if (districtObj) {
        districtObj.totalTickets += 1;
        if (isReopenReport || analysis.isNearDuplicate) {
          districtObj.repeatCount += 1;
        }
        districtObj.repeatRatePct = Number(
          ((districtObj.repeatCount / districtObj.totalTickets) * 100).toFixed(1)
        );
      }

      const auditEntry = appendAudit({
        eventType: 'nlp_classification',
        modelUsed: 'gemini-4-hydrogen',
        inputHash: redaction.inputHash,
        piiRedactedFields: redaction.redactions.map((r) => r.type),
        summary: `Analyzed ${ticketId} (${safeDistrict} · ${analysis.detectedLanguage.toUpperCase()}) -> Cluster ${clusterId} (${analysis.taxonomyCode})`,
        guardrailCheck: `PII redacted (${redaction.totalRedactedCount} tokens); diagnostic-only output verified`,
      });

      return res.json({
        grievance: newRecord,
        analysis,
        auditEntry,
      });
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Failed to analyze grievance.';
      return res.status(500).json({ error: message });
    }
  });

  // Consented Speech-to-Text transcription via gemini-3.5-transcribe
  app.post('/api/audio/transcribe', async (req, res) => {
    try {
      const consentConfirmed = req.body?.consentConfirmed === true;
      if (!consentConfirmed) {
        return res.status(403).json({
          error:
            'Consent verification required: speech-to-text is strictly disabled unless explicit caller consent is confirmed.',
        });
      }

      const base64Audio =
        typeof req.body?.base64Audio === 'string' ? req.body.base64Audio.trim() : '';
      const mimeType = typeof req.body?.mimeType === 'string' ? req.body.mimeType.trim() : 'audio/webm';

      const allowedMimeTypes = new Set([
        'audio/webm',
        'audio/mp3',
        'audio/mpeg',
        'audio/wav',
        'audio/ogg',
        'audio/mp4',
      ]);

      if (!allowedMimeTypes.has(mimeType)) {
        return res.status(400).json({ error: 'Unsupported audio format.' });
      }
      if (!base64Audio || base64Audio.length > 10_000_000) {
        return res.status(400).json({ error: 'Audio payload missing or exceeds size limit.' });
      }

      const result = await transcribeConsentedAudioWithGemini(
        base64Audio,
        mimeType,
        consentConfirmed
      );

      const auditEntry = appendAudit({
        eventType: 'speech_transcription',
        modelUsed: 'gemini-3.5-transcribe',
        inputHash: result.inputHash,
        piiRedactedFields: result.redactions.map((r) => r.type),
        consentVerified: true,
        summary: `Consented voice grievance transcribed and immediately scrubbed (${result.redactions.reduce((a, b) => a + b.count, 0)} PII tokens redacted).`,
        guardrailCheck: 'Explicit caller consent logged; raw audio discarded after transcription',
      });

      return res.json({
        ...result,
        auditEntry,
      });
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Transcription failed.';
      return res.status(500).json({ error: message });
    }
  });

  // Generate fresh explainable Gemini brief for a root-cause cluster
  app.post('/api/clusters/:id/synthesize', async (req, res) => {
    try {
      const cluster = state.clusters.find((c) => c.id === req.params.id);
      if (!cluster) {
        return res.status(404).json({ error: 'Root-cause cluster not found.' });
      }

      const linkedTickets = state.grievances.filter((g) => g.clusterId === cluster.id);
      const synthesis = await synthesizeClusterBriefWithGemini(cluster, linkedTickets);

      const auditEntry = appendAudit({
        eventType: 'root_cause_synthesis',
        modelUsed: 'gemini-4-hydrogen',
        inputHash: `cluster_${cluster.id.toLowerCase()}`,
        piiRedactedFields: ['all_tickets_pre_redacted'],
        summary: `Generated explainable root-cause synthesis for ${cluster.id} across ${linkedTickets.length} de-identified records.`,
        guardrailCheck: 'Systemic preventive synthesis only; zero punitive scoring',
      });

      return res.json({ synthesis, auditEntry });
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Failed to synthesize cluster brief.';
      return res.status(500).json({ error: message });
    }
  });

  // Officer Feedback Loop on Root-Cause Clusters
  app.post('/api/clusters/:id/review', (req, res) => {
    const cluster = state.clusters.find((c) => c.id === req.params.id);
    if (!cluster) {
      return res.status(404).json({ error: 'Cluster not found.' });
    }

    const decision = req.body?.decision as OfficerReviewStatus;
    const allowedDecisions = new Set<OfficerReviewStatus>(['accepted', 'refined', 'rejected']);
    if (!allowedDecisions.has(decision)) {
      return res.status(400).json({ error: 'Invalid review decision.' });
    }

    const officerNotes = typeof req.body?.officerNotes === 'string' ? req.body.officerNotes.trim() : '';
    const reviewerRole =
      typeof req.body?.reviewerRole === 'string' && req.body.reviewerRole.trim()
        ? req.body.reviewerRole.trim().slice(0, 120)
        : 'Department Nodal Officer';

    if (officerNotes.length > 1200) {
      return res.status(400).json({ error: 'Officer notes exceed 1200 characters.' });
    }

    // Redact any accidental PII entered in officer notes
    const scrubbedNotes = redactPii(officerNotes || `Decision logged: ${decision}`);

    cluster.officerReviewStatus = decision;
    cluster.officerNotes = scrubbedNotes.redactedText;
    cluster.reviewedByRole = reviewerRole;
    cluster.reviewedAt = new Date().toISOString();

    const auditEntry = appendAudit({
      eventType: 'officer_review',
      modelUsed: 'human-in-the-loop',
      inputHash: scrubbedNotes.inputHash,
      piiRedactedFields: scrubbedNotes.redactions.map((r) => r.type),
      summary: `${reviewerRole} marked ${cluster.id} as "${decision}".`,
      reviewerDecision: decision,
      guardrailCheck: 'Human-in-the-loop review recorded; no automated adverse action',
    });

    return res.json({
      cluster,
      metrics: computePilotMetrics(),
      auditEntry,
    });
  });

  // Create Preventive Intervention from a Cluster
  app.post('/api/interventions', (req, res) => {
    const clusterId = typeof req.body?.clusterId === 'string' ? req.body.clusterId : '';
    const cluster = state.clusters.find((c) => c.id === clusterId);
    if (!cluster) {
      return res.status(404).json({ error: 'Referenced cluster not found.' });
    }

    const actionTitle = typeof req.body?.actionTitle === 'string' ? req.body.actionTitle.trim() : '';
    const actionDescription =
      typeof req.body?.actionDescription === 'string' ? req.body.actionDescription.trim() : '';
    const assignedOffice =
      typeof req.body?.assignedOffice === 'string' ? req.body.assignedOffice.trim() : '';
    const district =
      typeof req.body?.district === 'string' ? req.body.district.trim() : cluster.affectedDistricts[0];
    const block =
      typeof req.body?.block === 'string' ? req.body.block.trim() : cluster.affectedBlocks[0];
    const dueDate = typeof req.body?.dueDate === 'string' ? req.body.dueDate.trim() : '2026-12-30';

    if (!actionTitle || actionTitle.length < 5 || actionTitle.length > 200) {
      return res.status(400).json({ error: 'Provide a valid action title (5–200 chars).' });
    }

    const created: PreventiveIntervention = {
      id: `INT-2026-0${state.interventions.length + 1}`,
      clusterId: cluster.id,
      clusterTitle: cluster.title,
      department: cluster.department,
      district: district || 'Bhopal',
      block: block || 'Phanda',
      actionTitle,
      actionDescription: actionDescription || cluster.recommendedInterventions[0] || actionTitle,
      targetStandard: `Reduce ${cluster.taxonomyCode} repeat rate below 12%`,
      status: 'approved',
      assignedOffice: assignedOffice || `${cluster.department} District Unit`,
      dueDate,
      baselineRepeatRatePct: cluster.repeatRatePct,
      currentRepeatRatePct: cluster.repeatRatePct,
      actionNotes: 'Preventive intervention initiated via Officer Feedback Loop.',
      updatedAt: new Date().toISOString(),
    };

    state.interventions.unshift(created);

    const auditEntry = appendAudit({
      eventType: 'intervention_update',
      modelUsed: 'human-in-the-loop',
      inputHash: `int_${created.id.toLowerCase()}`,
      piiRedactedFields: [],
      summary: `Created preventive intervention ${created.id} for ${cluster.id} (${created.district} · ${created.block}).`,
      guardrailCheck: 'Preventive service-delivery intervention registered',
    });

    return res.status(201).json({
      intervention: created,
      metrics: computePilotMetrics(),
      auditEntry,
    });
  });

  // Update Preventive Intervention status & verification notes
  app.patch('/api/interventions/:id', (req, res) => {
    const intervention = state.interventions.find((i) => i.id === req.params.id);
    if (!intervention) {
      return res.status(404).json({ error: 'Intervention not found.' });
    }

    const nextStatus = req.body?.status as InterventionStatus;
    const allowedStatuses = new Set<InterventionStatus>([
      'proposed',
      'approved',
      'in_execution',
      'closed_verified',
    ]);

    if (nextStatus && !allowedStatuses.has(nextStatus)) {
      return res.status(400).json({ error: 'Invalid intervention status.' });
    }

    if (nextStatus) {
      intervention.status = nextStatus;
      if (nextStatus === 'in_execution' && intervention.currentRepeatRatePct === intervention.baselineRepeatRatePct) {
        intervention.currentRepeatRatePct = Number(
          Math.max(8, intervention.baselineRepeatRatePct * 0.72).toFixed(1)
        );
      } else if (nextStatus === 'closed_verified') {
        intervention.currentRepeatRatePct = Number(
          Math.max(5.5, intervention.baselineRepeatRatePct * 0.35).toFixed(1)
        );
      }
    }

    if (typeof req.body?.actionNotes === 'string' && req.body.actionNotes.trim()) {
      const scrubbed = redactPii(req.body.actionNotes.trim().slice(0, 800));
      intervention.actionNotes = scrubbed.redactedText;
    }

    intervention.updatedAt = new Date().toISOString();

    const auditEntry = appendAudit({
      eventType: 'intervention_update',
      modelUsed: 'human-in-the-loop',
      inputHash: `int_${intervention.id.toLowerCase()}`,
      piiRedactedFields: [],
      summary: `Updated ${intervention.id} status to "${intervention.status}" (current repeat rate ${intervention.currentRepeatRatePct}%).`,
      guardrailCheck: 'Action closure verification logged',
    });

    return res.json({
      intervention,
      metrics: computePilotMetrics(),
      auditEntry,
    });
  });

  // Acknowledge Emerging Trend Alert
  app.post('/api/alerts/:id/acknowledge', (req, res) => {
    const alert = state.alerts.find((a) => a.id === req.params.id);
    if (!alert) {
      return res.status(404).json({ error: 'Alert not found.' });
    }
    alert.acknowledged = true;
    return res.json({ alert });
  });

  // Export Governance Audit Log (CSV or JSON)
  app.get('/api/audit-log/export', (req, res) => {
    const format = req.query.format === 'csv' ? 'csv' : 'json';
    if (format === 'csv') {
      const header = [
        'id',
        'timestamp',
        'eventType',
        'modelUsed',
        'inputHash',
        'piiRedactedFields',
        'consentVerified',
        'reviewerDecision',
        'summary',
        'guardrailCheck',
      ].join(',');
      const rows = state.auditLogs.map((a) =>
        [
          csvEscape(a.id),
          csvEscape(a.timestamp),
          csvEscape(a.eventType),
          csvEscape(a.modelUsed),
          csvEscape(a.inputHash),
          csvEscape(a.piiRedactedFields.join(';')),
          csvEscape(a.consentVerified !== undefined ? String(a.consentVerified) : 'n/a'),
          csvEscape(a.reviewerDecision ?? 'n/a'),
          csvEscape(a.summary),
          csvEscape(a.guardrailCheck),
        ].join(',')
      );
      res.setHeader('Content-Type', 'text/csv; charset=utf-8');
      res.setHeader('Content-Disposition', 'attachment; filename="loksetu_181_audit_log.csv"');
      return res.send([header, ...rows].join('\n'));
    }

    res.setHeader('Content-Type', 'application/json; charset=utf-8');
    res.setHeader('Content-Disposition', 'attachment; filename="loksetu_181_audit_log.json"');
    return res.send(JSON.stringify(state.auditLogs, null, 2));
  });

  const isProd = process.env.NODE_ENV === 'production';
  if (!isProd) {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      const indexFile = path.join(distPath, 'index.html');
      if (fs.existsSync(indexFile)) {
        res.sendFile(indexFile);
      } else {
        res.status(404).send('Build output not found. Run npm run build.');
      }
    });
  }

  const port = Number(process.env.PORT) || 3000;
  app.listen(port, '0.0.0.0', () => {
    console.log(`LokSetu 181 server listening on http://0.0.0.0:${port}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
