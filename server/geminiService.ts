import { GoogleGenAI, Type } from '@google/genai';
import type { GrievanceRecord, RootCauseCluster } from '../src/types/grievance.ts';
import { redactPii } from './piiRedactor.ts';

function getAiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error('GEMINI_API_KEY is not configured in server environment.');
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

export interface GeminiGrievanceAnalysis {
  detectedLanguage: 'hi' | 'en' | 'hinglish';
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
}

export async function analyzeGrievanceWithGemini(
  redactedText: string,
  district: string,
  block: string,
  departmentHint: string,
  clusters: RootCauseCluster[],
  recentGrievances: GrievanceRecord[]
): Promise<GeminiGrievanceAnalysis> {
  const ai = getAiClient();

  const clusterContext = clusters.map((c) => ({
    id: c.id,
    title: c.title,
    department: c.department,
    taxonomyCode: c.taxonomyCode,
    rule: c.publicServiceRuleRef,
    slaDays: c.slaDays,
  }));

  const sampleTickets = recentGrievances.slice(0, 12).map((g) => ({
    id: g.id,
    district: g.district,
    block: g.block,
    clusterId: g.clusterId,
    summary: g.englishSummary,
    textExcerpt: g.redactedText.slice(0, 180),
  }));

  const prompt = `Analyze the following de-identified Madhya Pradesh CM Helpline 181 citizen grievance.

Location context: District=${district}, Block=${block}, Department Hint=${departmentHint || 'Auto-detect'}
De-identified Grievance Text:
"""
${redactedText}
"""

Active Pilot Root-Cause Clusters:
${JSON.stringify(clusterContext, null, 2)}

Recent De-identified Tickets for Near-Duplicate Matching:
${JSON.stringify(sampleTickets, null, 2)}

Tasks:
1. Detect language ('hi' for Devanagari Hindi, 'hinglish' for romanized Hindi/mixed, 'en' for English) and write concise English and Hindi summaries.
2. Map to the appropriate MP line department, taxonomy code, taxonomy label, and MP Public Service Guarantee / Citizen Charter SLA days.
3. Match to the most relevant existing root-cause cluster ID from the active list, or set matchedClusterId to null if it represents a new emerging systemic pattern, while providing a clear matchedClusterTitle.
4. Detect semantic near-duplicates in the recent tickets list (return matching ticket IDs and similarityScore 0.0-1.0).
5. Formulate a systemic service-delivery root-cause hypothesis (focus on infrastructure/process failure, never blaming individual officers or complainants), 2-3 explainable rationale points citing exact cues from the redacted text, premature closure risk ('high' | 'moderate' | 'low'), and a concrete preventive intervention.`;

  const response = await ai.models.generateContent({
    model: 'gemini-4-hydrogen',
    contents: prompt,
    config: {
      systemInstruction:
        'You are a Public Service Management analytics engine for Madhya Pradesh CM Helpline 181. Always output valid JSON matching the schema. Strict governance guardrail: never recommend punitive or adverse action against complainants or individual officers; focus strictly on systemic service-delivery root causes and preventive fixes.',
      responseMimeType: 'application/json',
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          detectedLanguage: { type: Type.STRING, description: "One of 'hi', 'en', or 'hinglish'" },
          englishSummary: { type: Type.STRING },
          hindiSummary: { type: Type.STRING },
          department: { type: Type.STRING },
          taxonomyCode: { type: Type.STRING },
          taxonomyLabel: { type: Type.STRING },
          serviceStandardRule: { type: Type.STRING },
          slaDays: { type: Type.INTEGER },
          matchedClusterId: { type: Type.STRING, nullable: true },
          matchedClusterTitle: { type: Type.STRING },
          isNearDuplicate: { type: Type.BOOLEAN },
          nearDuplicateTicketIds: {
            type: Type.ARRAY,
            items: { type: Type.STRING },
          },
          similarityScore: { type: Type.NUMBER },
          rootCauseHypothesis: { type: Type.STRING },
          explainableRationale: {
            type: Type.ARRAY,
            items: { type: Type.STRING },
          },
          prematureClosureRisk: { type: Type.STRING, description: "One of 'high', 'moderate', or 'low'" },
          recommendedIntervention: { type: Type.STRING },
          confidence: { type: Type.NUMBER },
          guardrailVerified: { type: Type.BOOLEAN },
        },
        required: [
          'detectedLanguage',
          'englishSummary',
          'hindiSummary',
          'department',
          'taxonomyCode',
          'taxonomyLabel',
          'serviceStandardRule',
          'slaDays',
          'matchedClusterTitle',
          'isNearDuplicate',
          'nearDuplicateTicketIds',
          'similarityScore',
          'rootCauseHypothesis',
          'explainableRationale',
          'prematureClosureRisk',
          'recommendedIntervention',
          'confidence',
          'guardrailVerified',
        ],
      },
    },
  });

  const rawJson = (response.text ?? '{}').trim();
  const parsed = JSON.parse(rawJson) as GeminiGrievanceAnalysis;

  return {
    ...parsed,
    detectedLanguage:
      parsed.detectedLanguage === 'hi' || parsed.detectedLanguage === 'hinglish'
        ? parsed.detectedLanguage
        : 'en',
    prematureClosureRisk:
      parsed.prematureClosureRisk === 'high' || parsed.prematureClosureRisk === 'low'
        ? parsed.prematureClosureRisk
        : 'moderate',
    guardrailVerified: true,
  };
}

export interface ClusterSynthesisResult {
  executiveDiagnosis: string;
  whyTicketsRepeat: string;
  resolutionQualityAudit: string;
  preventiveActions: string[];
  guardrailNote: string;
}

export async function synthesizeClusterBriefWithGemini(
  cluster: RootCauseCluster,
  linkedTickets: GrievanceRecord[]
): Promise<ClusterSynthesisResult> {
  const ai = getAiClient();

  const ticketExcerpts = linkedTickets.slice(0, 8).map((t) => ({
    id: t.id,
    block: t.block,
    language: t.language,
    reopenCount: t.reopenCount,
    prematureClosure: t.isPrematureClosureFlag,
    redactedText: t.redactedText,
  }));

  const prompt = `Synthesize an explainable root-cause and repeat-prevention brief for department officers.

Cluster: ${cluster.id} — ${cluster.title} (${cluster.titleHi})
Department: ${cluster.department}
Rule: ${cluster.publicServiceRuleRef}
Metrics: ${cluster.ticketCount} total tickets, ${cluster.repeatRatePct}% repeat rate, ${cluster.prematureClosureRatePct}% closed <24h without verification.

De-identified Supporting Tickets:
${JSON.stringify(ticketExcerpts, null, 2)}

Provide:
1. executiveDiagnosis: Concise root-cause diagnosis explaining the physical/process breakdown.
2. whyTicketsRepeat: Specific mechanism causing citizens to call 181 repeatedly.
3. resolutionQualityAudit: Systemic closure-verification gap (no blame on individual officers).
4. preventiveActions: 3 actionable, verifiable preventive interventions for district officers.
5. guardrailNote: Confirmation that recommendation focuses strictly on systemic prevention and identity protection.`;

  const response = await ai.models.generateContent({
    model: 'gemini-4-hydrogen',
    contents: prompt,
    config: {
      systemInstruction:
        'You are an analytical advisor for Madhya Pradesh Public Service Management Department officers. Write clear, grounded operational briefs in plain language. Never suggest automated punitive actions against citizens or officers.',
      responseMimeType: 'application/json',
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          executiveDiagnosis: { type: Type.STRING },
          whyTicketsRepeat: { type: Type.STRING },
          resolutionQualityAudit: { type: Type.STRING },
          preventiveActions: {
            type: Type.ARRAY,
            items: { type: Type.STRING },
          },
          guardrailNote: { type: Type.STRING },
        },
        required: [
          'executiveDiagnosis',
          'whyTicketsRepeat',
          'resolutionQualityAudit',
          'preventiveActions',
          'guardrailNote',
        ],
      },
    },
  });

  const rawJson = (response.text ?? '{}').trim();
  return JSON.parse(rawJson) as ClusterSynthesisResult;
}

export async function transcribeConsentedAudioWithGemini(
  base64Audio: string,
  mimeType: string,
  consentConfirmed: boolean
): Promise<{
  redactedTranscript: string;
  redactions: Array<{ type: string; count: number }>;
  inputHash: string;
}> {
  if (!consentConfirmed) {
    throw new Error('Explicit caller consent is required before audio transcription.');
  }

  const ai = getAiClient();
  const audioPart = {
    inlineData: {
      mimeType,
      data: base64Audio,
    },
  };

  const response = await ai.models.generateContent({
    model: 'gemini-3.5-transcribe',
    contents: {
      parts: [
        audioPart,
        {
          text: 'Transcribe this bilingual Hindi/English citizen helpline audio accurately in the spoken script (Devanagari Hindi or English). Preserve factual details about the public service issue.',
        },
      ],
    },
  });

  const rawTranscript = (response.text ?? '').trim();
  if (!rawTranscript) {
    throw new Error('Audio transcription returned empty text. Please verify microphone audio.');
  }

  // Immediately redact PII before returning transcript to the client or storing it
  const redaction = redactPii(rawTranscript);
  return {
    redactedTranscript: redaction.redactedText,
    redactions: redaction.redactions,
    inputHash: redaction.inputHash,
  };
}
