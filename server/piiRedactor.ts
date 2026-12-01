import crypto from 'crypto';
import type { RedactionSummary } from '../src/types/grievance.ts';

export interface RedactionResult {
  redactedText: string;
  redactions: RedactionSummary[];
  inputHash: string;
  totalRedactedCount: number;
}

/**
 * Deterministic PII redaction before text is sent to Gemini or stored in memory/logs.
 * Strips Indian phone numbers, Aadhaar/Samagra IDs, bank accounts, emails, explicit names, and house addresses.
 */
export function redactPii(rawText: string): RedactionResult {
  const inputHash = crypto.createHash('sha256').update(rawText).digest('hex').slice(0, 16);
  let text = rawText;
  const counts: Record<string, number> = {};

  const applyPattern = (regex: RegExp, replacement: string, label: string) => {
    let matches = 0;
    text = text.replace(regex, (fullMatch, ...args) => {
      matches += 1;
      // If regex uses a prefix capture group (like "मेरा नाम "), preserve the prefix
      if (args.length >= 3 && typeof args[0] === 'string' && replacement.includes('$1')) {
        return replacement.replace('$1', args[0]);
      }
      return replacement;
    });
    if (matches > 0) {
      counts[label] = (counts[label] ?? 0) + matches;
    }
  };

  // 1. Indian mobile / helpline callback numbers (+91 or 10 digits starting 6-9)
  applyPattern(/(?:\+91[\s-]?)?[6-9]\d{9}\b/g, '[REDACTED_PHONE]', 'phone_number');
  applyPattern(/(?:\+91[\s-]?)?[6-9]\d{4}[\s-]\d{5}\b/g, '[REDACTED_PHONE]', 'phone_number');

  // 2. Aadhaar (12 digits with optional spaces/hyphens)
  applyPattern(/\b\d{4}[\s-]?\d{4}[\s-]?\d{4}\b/g, '[REDACTED_AADHAAR]', 'aadhaar_number');

  // 3. Samagra ID (8 or 9 digit MP household/member IDs) & Ration / Consumer IDs
  applyPattern(
    /\b(?:samagra|समग्र|sssm|family\s*id|member\s*id|consumer\s*no|खाता\s*क्र|राशन\s*कार्ड)[\s:#-]*([A-Z0-9-]{6,14})\b/gi,
    '[REDACTED_ID]',
    'citizen_id'
  );
  applyPattern(/\b\d{8,11}\b/g, '[REDACTED_ID]', 'numeric_identifier');

  // 4. Email addresses
  applyPattern(/[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/g, '[REDACTED_EMAIL]', 'email');

  // 5. Explicit Hindi & English person-name declarations
  applyPattern(
    /((?:my name is|name:|applicant:|complainant:|नाम\s*[:\-]?|मैं\s+))([A-Za-z\u0900-\u097F]+(?:\s+[A-Za-z\u0900-\u097F]+){0,2})/gi,
    '$1[REDACTED_NAME]',
    'person_name'
  );
  applyPattern(
    /((?:s\/o|w\/o|d\/o|पुत्र|पत्नी|पिता)\s+श्री?\s*)([A-Za-z\u0900-\u097F]+(?:\s+[A-Za-z\u0900-\u097F]+){0,2})/gi,
    '$1[REDACTED_NAME]',
    'relative_name'
  );

  // 6. Specific House / Plot numbers
  applyPattern(
    /\b(?:h\.?\s*no\.?|house\s*no\.?|plot\s*no\.?|मकान\s*नंबर|मकान\s*क्र\.?)\s*[:#-]?\s*[A-Z0-9\/-]+/gi,
    '[REDACTED_ADDR]',
    'street_address'
  );

  const redactions: RedactionSummary[] = Object.entries(counts).map(([type, count]) => ({
    type,
    count,
  }));

  const totalRedactedCount = redactions.reduce((acc, item) => acc + item.count, 0);

  return {
    redactedText: text,
    redactions,
    inputHash,
    totalRedactedCount,
  };
}
