# LokSetu 181 — Grievance Root-Cause Intelligence

Analytics and repeat-complaint prevention workbench for Madhya Pradesh CM Helpline 181 and Public Service Management departments.

## Capabilities

- **Root-Cause Clustering & Resolution-Quality Signals**: Groups recurring complaints by underlying service-delivery failure, premature closure rates (`<24h` unverified), and same-asset reopen cycles.
- **Bilingual Hindi / English / Hinglish NLP**: Server-side analysis using `@google/genai` (`gemini-4-hydrogen`) for taxonomy mapping, MP Lok Sewa Guarantee SLA lookup, near-duplicate matching, and explainable summaries.
- **Consent-Gated Speech-to-Text**: Bilingual audio transcription (`gemini-3.5-transcribe`) strictly gated behind explicit caller consent, with immediate server-side PII scrubbing and raw audio disposal.
- **PII Redaction & Governance Audit Log**: Deterministic masking of phone numbers, Aadhaar/Samagra IDs, names, and street addresses prior to model inference, paired with an exportable CSV/JSON audit trail and zero automated adverse action.
- **Geospatial Pilot Dashboard & Officer Feedback Loop**: Interactive 5-district Madhya Pradesh pilot map (Bhopal, Indore, Jabalpur, Gwalior, Ujjain), officer diagnosis review (`Accept` / `Refine` / `Reject`), and preventive intervention tracking.

## Local Setup

1. Install dependencies:
   ```bash
   npm install
   ```
2. Configure environment variables (see `.env.example`):
   ```bash
   export GEMINI_API_KEY="your_gemini_api_key"
   ```
3. Run development server (Express + Vite on port 3000):
   ```bash
   npm run dev
   ```
4. Build and run production server:
   ```bash
   npm run build
   npm start
   ```
