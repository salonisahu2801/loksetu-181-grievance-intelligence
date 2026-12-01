import React, { useRef, useState } from 'react';
import {
  AlertCircle,
  ArrowUpRight,
  Lock,
  Mic,
  ShieldCheck,
  Square,
  Upload,
} from 'lucide-react';
import type {
  DistrictMetric,
  IntakeAnalysisResult,
  RedactionSummary,
} from '../types/grievance';

interface IntakeLabViewProps {
  districts: DistrictMetric[];
  onAnalysisComplete: (result: IntakeAnalysisResult) => void;
  onSelectCluster: (clusterId: string) => void;
}

const SAMPLE_SCENARIOS = [
  {
    label: 'Hindi · Handpump Repeat',
    district: 'Bhopal',
    block: 'Berasia',
    isReopen: true,
    text: 'मेरा नाम रमेश शर्मा है, मोबाइल 9826012345, ग्राम हर्राखेड़ा बेरसिया। हमारे वार्ड 4 का हैंडपंप पिछले 10 दिन में तीसरी बार खराब हो गया है। मैकेनिक सिर्फ वाशर बदल कर बिना पाइप जांचे शिकायत बंद कर देते हैं, अंदर का लोहे का राइज़र पाइप सड़ चुका है।',
  },
  {
    label: 'Hinglish · PDS PoS Sync',
    district: 'Jabalpur',
    block: 'Sihora',
    isReopen: true,
    text: 'Applicant: Kavita Patel, Samagra ID 448912034, phone 9425198765. Sihora FPS 2104 par e-KYC portal pe update dikh raha hai par ration shop ki PoS machine me sync nahi ho raha. Pichhli shikayat bina rashan diye close kar di gayi.',
  },
  {
    label: 'English · DTR Feeder Tripping',
    district: 'Indore',
    block: 'Depalpur',
    isReopen: true,
    text: 'Complainant: Suresh Verma, H.No. 42-B, Consumer No 88219044, mobile +91 9755043210. Evening agricultural feeder DTR-09 in Depalpur trips every night after 6:30 PM due to overload. Lineman puts temporary fuse and closes ticket within 6 hours.',
  },
  {
    label: 'Hindi · Water Contamination',
    district: 'Gwalior',
    block: 'Gwalior Ward-19',
    isReopen: false,
    text: 'मकान नंबर 18/3 लश्कर वार्ड 19 में सीवर खुदाई के बाद से सुबह नल से बदबूदार गंदा पानी आ रहा है। दो दिन पहले भी 9981234567 से शिकायत की थी, सिर्फ वाल्व बहाकर केस बंद कर दिया गया।',
  },
];

export const IntakeLabView: React.FC<IntakeLabViewProps> = ({
  districts,
  onAnalysisComplete,
  onSelectCluster,
}) => {
  const [district, setDistrict] = useState('Bhopal');
  const [block, setBlock] = useState('Berasia');
  const [departmentHint, setDepartmentHint] = useState('');
  const [isReopenReport, setIsReopenReport] = useState(true);
  const [rawText, setRawText] = useState(SAMPLE_SCENARIOS[0].text);

  const [redactedPreview, setRedactedPreview] = useState<string | null>(null);
  const [redactions, setRedactions] = useState<RedactionSummary[]>([]);
  const [previewLoading, setPreviewLoading] = useState(false);

  const [analyzing, setAnalyzing] = useState(false);
  const [analysisError, setAnalysisError] = useState<string | null>(null);
  const [result, setResult] = useState<IntakeAnalysisResult | null>(null);

  // Consented Speech-to-Text state
  const [consentConfirmed, setConsentConfirmed] = useState(false);
  const [recording, setRecording] = useState(false);
  const [transcribing, setTranscribing] = useState(false);
  const [audioStatus, setAudioStatus] = useState<string | null>(null);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const selectedDistrictObj = districts.find((d) => d.name === district) ?? districts[0];
  const blockOptions = selectedDistrictObj?.blocks.map((b) => b.name) ?? ['Headquarters'];

  const handleLoadSample = (sample: (typeof SAMPLE_SCENARIOS)[number]) => {
    setDistrict(sample.district);
    setBlock(sample.block);
    setIsReopenReport(sample.isReopen);
    setRawText(sample.text);
    setRedactedPreview(null);
    setRedactions([]);
    setAnalysisError(null);
  };

  const handlePreviewRedaction = async () => {
    if (!rawText.trim()) return;
    setPreviewLoading(true);
    setAnalysisError(null);
    try {
      const res = await fetch('/api/redact-preview', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ text: rawText }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Redaction preview failed.');
      setRedactedPreview(data.redactedText);
      setRedactions(data.redactions || []);
    } catch (err) {
      setAnalysisError(err instanceof Error ? err.message : 'Redaction preview failed.');
    } finally {
      setPreviewLoading(false);
    }
  };

  const handleAnalyze = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!rawText.trim()) return;
    setAnalyzing(true);
    setAnalysisError(null);
    try {
      const res = await fetch('/api/grievances/analyze', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          rawText,
          district,
          block,
          departmentHint,
          isReopenReport,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Analysis failed.');
      }
      setResult(data as IntakeAnalysisResult);
      setRedactedPreview(data.grievance.redactedText);
      setRedactions(data.grievance.redactionsApplied || []);
      onAnalysisComplete(data as IntakeAnalysisResult);
    } catch (err) {
      setAnalysisError(err instanceof Error ? err.message : 'Unable to analyze grievance.');
    } finally {
      setAnalyzing(false);
    }
  };

  const sendAudioForTranscription = async (blob: Blob, mimeType: string) => {
    if (!consentConfirmed) {
      setAudioStatus('Blocked: Caller consent must be explicitly verified before transcription.');
      return;
    }
    setTranscribing(true);
    setAudioStatus('Transcribing consented audio via Gemini and scrubbing PII...');
    try {
      const arrayBuf = await blob.arrayBuffer();
      const bytes = new Uint8Array(arrayBuf);
      let binary = '';
      for (let i = 0; i < bytes.byteLength; i++) {
        binary += String.fromCharCode(bytes[i]);
      }
      const base64Audio = btoa(binary);

      const res = await fetch('/api/audio/transcribe', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          base64Audio,
          mimeType,
          consentConfirmed: true,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Audio transcription failed.');

      setRawText(data.redactedTranscript);
      setRedactedPreview(data.redactedTranscript);
      setRedactions(data.redactions || []);
      setAudioStatus(
        'Consented audio transcribed, PII scrubbed, and logged to Governance Audit Trail. Raw audio discarded.'
      );
    } catch (err) {
      setAudioStatus(err instanceof Error ? err.message : 'Transcription error.');
    } finally {
      setTranscribing(false);
    }
  };

  const handleToggleRecording = async () => {
    if (!consentConfirmed) return;
    if (recording && mediaRecorderRef.current) {
      mediaRecorderRef.current.stop();
      setRecording(false);
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const recorder = new MediaRecorder(stream, { mimeType: 'audio/webm' });
      chunksRef.current = [];
      recorder.ondataavailable = (ev) => {
        if (ev.data.size > 0) chunksRef.current.push(ev.data);
      };
      recorder.onstop = async () => {
        stream.getTracks().forEach((t) => t.stop());
        const audioBlob = new Blob(chunksRef.current, { type: 'audio/webm' });
        await sendAudioForTranscription(audioBlob, 'audio/webm');
      };
      mediaRecorderRef.current = recorder;
      recorder.start();
      setRecording(true);
      setAudioStatus('Recording consented citizen/officer voice note... Click Stop when done.');
    } catch {
      setAudioStatus('Microphone access unavailable in this browser; upload an audio clip instead.');
    }
  };

  const handleAudioFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !consentConfirmed) return;
    const mimeType = file.type || 'audio/mp3';
    await sendAudioForTranscription(file, mimeType);
    e.target.value = '';
  };

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left: Intake, Consented Voice & PII Redaction */}
        <section className="lg:col-span-6 bg-white border border-slate-200 rounded-lg p-6 space-y-5">
          <div>
            <h2 className="text-base font-semibold text-slate-900">
              Bilingual Grievance Intake &amp; PII Redaction Lab
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Accepts Devanagari Hindi, Hinglish, or English. Personal identifiers are scrubbed server-side before inference.
            </p>
          </div>

          {/* Sample Scenario Selector */}
          <div>
            <div className="text-xs font-medium text-slate-600 mb-2">
              Load De-identification Test Case:
            </div>
            <div className="flex flex-wrap gap-2">
              {SAMPLE_SCENARIOS.map((s) => (
                <button
                  key={s.label}
                  type="button"
                  onClick={() => handleLoadSample(s)}
                  className="px-3 py-1.5 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-md transition-colors whitespace-nowrap cursor-pointer"
                >
                  {s.label}
                </button>
              ))}
            </div>
          </div>

          {/* Consented Speech-to-Text Box */}
          <div className="p-4 bg-slate-50 border border-slate-200 rounded-lg space-y-3">
            <div className="flex items-start gap-2.5">
              <input
                id="stt-consent"
                type="checkbox"
                checked={consentConfirmed}
                onChange={(e) => {
                  setConsentConfirmed(e.target.checked);
                  setAudioStatus(null);
                }}
                className="mt-0.5 h-4 w-4 rounded border-slate-300 text-blue-900 focus:ring-blue-800 cursor-pointer"
              />
              <label htmlFor="stt-consent" className="text-xs text-slate-700 leading-relaxed cursor-pointer">
                <strong className="text-slate-900">Explicit Speech-to-Text Consent:</strong> I confirm
                that the caller/officer consented to voice transcription. Audio is transcribed only
                for grievance intake, immediately PII-scrubbed, and never stored.
              </label>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                disabled={!consentConfirmed || transcribing}
                onClick={handleToggleRecording}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                  !consentConfirmed
                    ? 'bg-slate-200 text-slate-400 cursor-not-allowed'
                    : recording
                      ? 'bg-red-700 text-white hover:bg-red-800 cursor-pointer'
                      : 'bg-white border border-slate-300 text-slate-800 hover:bg-slate-100 cursor-pointer'
                }`}
              >
                {!consentConfirmed ? (
                  <Lock className="w-3.5 h-3.5" />
                ) : recording ? (
                  <Square className="w-3.5 h-3.5" />
                ) : (
                  <Mic className="w-3.5 h-3.5" />
                )}
                {recording ? 'Stop Recording' : 'Record Consented Voice'}
              </button>

              <button
                type="button"
                disabled={!consentConfirmed || transcribing}
                onClick={() => fileInputRef.current?.click()}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                  !consentConfirmed
                    ? 'bg-slate-200 text-slate-400 cursor-not-allowed'
                    : 'bg-white border border-slate-300 text-slate-800 hover:bg-slate-100 cursor-pointer'
                }`}
              >
                <Upload className="w-3.5 h-3.5" />
                Upload Audio (.wav/.mp3/.webm)
              </button>
              <input
                ref={fileInputRef}
                type="file"
                accept="audio/*"
                onChange={handleAudioFileChange}
                className="hidden"
              />
            </div>

            {audioStatus && <div className="text-xs text-slate-600">{audioStatus}</div>}
          </div>

          <form onSubmit={handleAnalyze} className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">District</label>
                <select
                  value={district}
                  onChange={(e) => {
                    const nextDist = e.target.value;
                    setDistrict(nextDist);
                    const found = districts.find((d) => d.name === nextDist);
                    if (found?.blocks[0]) setBlock(found.blocks[0].name);
                  }}
                  className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-800"
                >
                  {districts.map((d) => (
                    <option key={d.id} value={d.name}>
                      {d.name}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">
                  Block / Zone
                </label>
                <select
                  value={block}
                  onChange={(e) => setBlock(e.target.value)}
                  className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-800"
                >
                  {blockOptions.map((b) => (
                    <option key={b} value={b}>
                      {b}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">
                  Department (Optional)
                </label>
                <input
                  type="text"
                  value={departmentHint}
                  onChange={(e) => setDepartmentHint(e.target.value)}
                  placeholder="Auto-detect"
                  className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-800"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">
                Grievance Text (Hindi / Hinglish / English)
              </label>
              <textarea
                rows={5}
                required
                value={rawText}
                onChange={(e) => setRawText(e.target.value)}
                placeholder="Paste or transcribe a citizen grievance..."
                className="w-full px-3 py-2.5 text-sm bg-white border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-800 leading-relaxed"
              />
            </div>

            <div className="flex items-center gap-2">
              <input
                id="reopen-flag"
                type="checkbox"
                checked={isReopenReport}
                onChange={(e) => setIsReopenReport(e.target.checked)}
                className="h-4 w-4 rounded border-slate-300 text-blue-900 focus:ring-blue-800 cursor-pointer"
              />
              <label htmlFor="reopen-flag" className="text-xs text-slate-700 cursor-pointer">
                Citizen reports ticket was reopened or closed earlier without resolution
              </label>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
              <button
                type="button"
                onClick={handlePreviewRedaction}
                disabled={previewLoading || !rawText.trim()}
                className="px-3.5 py-2 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors whitespace-nowrap cursor-pointer"
              >
                {previewLoading ? 'Scrubbing...' : 'Preview PII Redaction'}
              </button>

              <button
                type="submit"
                disabled={analyzing || !rawText.trim()}
                className="px-4 py-2 text-xs font-medium text-white bg-blue-900 hover:bg-blue-950 disabled:opacity-60 rounded-lg transition-colors whitespace-nowrap cursor-pointer"
              >
                {analyzing ? 'Analyzing with Gemini...' : 'Run Redaction & Root-Cause Analysis'}
              </button>
            </div>
          </form>

          {redactedPreview !== null && (
            <div className="p-4 bg-slate-50 border border-slate-200 rounded-lg space-y-2">
              <div className="flex items-center justify-between text-xs">
                <span className="font-semibold text-slate-900 inline-flex items-center gap-1.5">
                  <ShieldCheck className="w-4 h-4 text-emerald-700" />
                  Server-Scrubbed Text (Sent to Model)
                </span>
                <span className="font-mono text-slate-500">
                  {redactions.reduce((acc, r) => acc + r.count, 0)} PII tokens masked
                </span>
              </div>
              <p className="text-xs text-slate-700 leading-relaxed font-mono">{redactedPreview}</p>
            </div>
          )}

          {analysisError && (
            <div className="p-3 rounded-md bg-red-50 border border-red-200 text-xs text-red-800 flex items-start gap-2">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{analysisError}</span>
            </div>
          )}
        </section>

        {/* Right: Structured Explainable Output */}
        <section className="lg:col-span-6 bg-white border border-slate-200 rounded-lg p-6">
          {!result ? (
            <div className="py-16 text-center space-y-2">
              <h3 className="text-sm font-semibold text-slate-900">
                Root-Cause &amp; Duplicate Intelligence Output
              </h3>
              <p className="text-xs text-slate-500 max-w-md mx-auto leading-relaxed">
                Submit a bilingual grievance or record consented audio on the left to inspect
                automatic PII redaction, taxonomy mapping, near-duplicate matching, and systemic
                root-cause classification.
              </p>
            </div>
          ) : (
            <div className="space-y-5">
              <div className="flex flex-wrap items-start justify-between gap-2 border-b border-slate-100 pb-4">
                <div>
                  <div className="flex items-center gap-2 text-xs text-slate-500">
                    <span className="font-mono font-semibold text-slate-800">
                      {result.grievance.id}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span className="uppercase font-mono">{result.analysis.detectedLanguage}</span>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono tabular-nums">
                      Confidence {(result.analysis.confidence * 100).toFixed(0)}%
                    </span>
                  </div>
                  <h3 className="text-base font-semibold text-slate-900 mt-1">
                    {result.analysis.taxonomyLabel} ({result.analysis.taxonomyCode})
                  </h3>
                </div>
                <span className="text-xs font-medium text-emerald-700 inline-flex items-center gap-1">
                  <ShieldCheck className="w-4 h-4" />
                  Guardrail Verified
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
                <div>
                  <div className="font-semibold text-slate-700">Department &amp; Service Rule</div>
                  <div className="text-slate-900 mt-0.5">{result.analysis.department}</div>
                  <div className="text-slate-500 mt-0.5">
                    {result.analysis.serviceStandardRule} · SLA {result.analysis.slaDays} days
                  </div>
                </div>
                <div>
                  <div className="font-semibold text-slate-700">
                    Near-Duplicate &amp; Premature Closure Risk
                  </div>
                  <div className="text-slate-900 mt-0.5 font-mono tabular-nums">
                    {result.analysis.isNearDuplicate
                      ? `Match: ${result.analysis.nearDuplicateTicketIds.join(', ') || 'Cluster cohort'} (${Math.round(result.analysis.similarityScore * 100)}%)`
                      : 'No direct duplicate match'}
                  </div>
                  <div
                    className={`mt-0.5 font-medium ${
                      result.analysis.prematureClosureRisk === 'high'
                        ? 'text-red-700'
                        : result.analysis.prematureClosureRisk === 'moderate'
                          ? 'text-amber-700'
                          : 'text-emerald-700'
                    }`}
                  >
                    Premature Closure Risk: {result.analysis.prematureClosureRisk.toUpperCase()}
                  </div>
                </div>
              </div>

              <div className="space-y-2 border-t border-slate-100 pt-4 text-xs">
                <div>
                  <span className="font-semibold text-slate-700">English Summary: </span>
                  <span className="text-slate-800">{result.analysis.englishSummary}</span>
                </div>
                <div>
                  <span className="font-semibold text-slate-700">Hindi Summary: </span>
                  <span className="text-slate-800">{result.analysis.hindiSummary}</span>
                </div>
              </div>

              <div className="p-4 bg-slate-50 rounded-lg space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <div className="text-xs font-semibold text-slate-900">
                    Matched Root-Cause Cluster: {result.analysis.matchedClusterTitle}
                  </div>
                  {result.analysis.matchedClusterId && (
                    <button
                      onClick={() => onSelectCluster(result.analysis.matchedClusterId!)}
                      className="inline-flex items-center gap-1 text-xs font-medium text-blue-800 hover:text-blue-950 whitespace-nowrap cursor-pointer"
                    >
                      Open Cluster
                      <ArrowUpRight className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
                <p className="text-xs text-slate-700 leading-relaxed">
                  {result.analysis.rootCauseHypothesis}
                </p>
              </div>

              <div>
                <div className="text-xs font-semibold text-slate-700 mb-1.5">
                  Explainable Evidence Cues
                </div>
                <ul className="space-y-1 text-xs text-slate-700 list-disc pl-4">
                  {result.analysis.explainableRationale.map((item, idx) => (
                    <li key={idx}>{item}</li>
                  ))}
                </ul>
              </div>

              <div className="border-t border-slate-100 pt-4">
                <div className="text-xs font-semibold text-slate-700 mb-1">
                  Recommended Preventive Intervention
                </div>
                <p className="text-sm text-slate-900 leading-relaxed">
                  {result.analysis.recommendedIntervention}
                </p>
              </div>
            </div>
          )}
        </section>
      </div>
    </div>
  );
};
