import { autoClassify } from './categorise';
import { extractAmountFromText } from './format';

export interface ParsedVoiceDraft {
  id: string;
  rawSegment: string;
  type: 'income' | 'expense';
  amount: number;
  description: string;
  suggestedCategory: string;
  paymentMethod: 'cash' | 'transfer';
  date: string;
}

const INCOME_VERB_RE =
  /\b(sold|sell|sale|sales|received|receive|got paid|paid me|customer paid|client paid|income|revenue|deposit|collected|earning|earned|invoice paid|settlement|transfer in)\b/i;

const EXPENSE_VERB_RE =
  /\b(spent|spend|bought|buy|paid for|paid\s+(?:a|an|the)?\s*[a-z]|expense|cost|restock|purchase|fuel|diesel|petrol|rent|salary|salaries|wages|nepa|phcn|electricity|data|airtime|dispatch|delivery|rider|transport|uber|bolt|repair|maintenance|food|lunch|bill)\b/i;

const TRANSFER_HINT_RE =
  /\b(transfer|bank|pos|opay|palmpay|moniepoint|gtb|gtbank|access|zenith|uba|first bank|kuda|fcmb|paystack|online|card)\b/i;

const CASH_HINT_RE = /\b(cash|hand|drawer|physical money|notes)\b/i;

function makeId(): string {
  return `vd_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
}

function isoDateDaysAgo(days: number): string {
  const d = new Date();
  d.setDate(d.getDate() - days);
  return d.toISOString().split('T')[0];
}

/**
 * Extracts spoken amounts including Nigerian shorthand like "50k", "1.5 million",
 * "250 thousand", "₦12,500", or plain spoken digits.
 */
export function extractSpokenAmount(text: string): number | null {
  if (!text) return null;

  const millionMatch = text.match(/\b(\d+(?:\.\d+)?)\s*(?:m|million|mil)\b/i);
  if (millionMatch) {
    const val = parseFloat(millionMatch[1]) * 1_000_000;
    if (!isNaN(val) && val > 0) return val;
  }

  const thousandWordMatch = text.match(/\b(\d+(?:,\d{3})*(?:\.\d+)?)\s*thousand\b/i);
  if (thousandWordMatch) {
    const val = parseFloat(thousandWordMatch[1].replace(/,/g, '')) * 1000;
    if (!isNaN(val) && val > 0) return val;
  }

  const kMatch = text.match(/\b(\d+(?:\.\d+)?)\s*k\b/i);
  if (kMatch) {
    const val = parseFloat(kMatch[1]) * 1000;
    if (!isNaN(val) && val > 0) return val;
  }

  const nairaMatch = text.match(
    /(?:(?:₦|ngn|naira)\s*([0-9,]+(?:\.[0-9]{1,2})?))|([0-9,]+(?:\.[0-9]{1,2})?)\s*(?:ngn|naira)\b/i
  );
  if (nairaMatch) {
    const raw = (nairaMatch[1] || nairaMatch[2] || '').replace(/,/g, '');
    const val = parseFloat(raw);
    if (!isNaN(val) && val > 0) return val;
  }

  // Prefer price prepositions ("for 195,000", "worth 50,000") ahead of quantity ("Sold 3 bags")
  const pricePropMatch = text.match(
    /\b(?:for|worth|total(?:ling)?|amount(?:ing)?\s+to|price(?:d)?\s+at)\s+(?:of\s+)?(?:₦|ngn|naira)?\s*([1-9][0-9,]*(?:\.[0-9]{1,2})?)/i
  );
  if (pricePropMatch) {
    const val = parseFloat(pricePropMatch[1].replace(/,/g, ''));
    if (!isNaN(val) && val > 0) return val;
  }

  const fromShared = extractAmountFromText(text);
  if (fromShared !== null && fromShared > 0) return fromShared;

  const smallAction = text.match(
    /\b(?:paid|spent|sold|bought|received)\s+(?:₦|ngn|naira)?\s*(\d{2,})(?:\.[0-9]{1,2})?/i
  );
  if (smallAction) {
    const val = parseFloat(smallAction[1]);
    if (!isNaN(val) && val > 0) return val;
  }

  return null;
}

/**
 * Splits a continuous dictated transcript into separate transaction phrases.
 */
export function splitVoiceTranscriptSegments(transcript: string): string[] {
  const cleaned = (transcript || '').trim();
  if (!cleaned) return [];

  // Split on newlines, semicolons, sentence boundaries, spoken transition words
  // ("and then", ", then", "then <verb>", "and also", "after that", "next"),
  // or ", and <verb>" / ", <verb>".
  const verbLookahead = '(?=(?:i\\s+)?(?:sold|sell|bought|buy|paid|spent|spend|received|receive|collected|got|transferred|fuel|rent|dispatch)\\b)';
  const pattern = new RegExp(
    `(?:\\r?\\n|;|(?<=\\d|\\w)\\.\\s+|,?\\s*\\b(?:and then|and also|after that)\\b\\s*|\\s*,\\s*\\bthen\\b\\s*|\\s+\\bthen\\b\\s+${verbLookahead}|\\s+(?:and|,\\s*and)\\s+${verbLookahead}|,\\s*${verbLookahead})`,
    'i'
  );

  const rawParts = cleaned
    .split(pattern)
    .map((s) => s.trim())
    .filter(Boolean);

  return rawParts.length > 0 ? rawParts : [cleaned];
}

function cleanSpokenDescription(segment: string): string {
  const stripped = segment
    .replace(/^(?:and|then|also|uh|um|okay|so)\s+/i, '')
    .replace(/\s+/g, ' ')
    .trim();
  if (!stripped) return 'Voice Recorded Transaction';
  return stripped.charAt(0).toUpperCase() + stripped.slice(1);
}

/**
 * Converts spoken dictation text into structured, editable transaction drafts.
 */
export function parseVoiceTranscriptToDrafts(transcript: string): ParsedVoiceDraft[] {
  const segments = splitVoiceTranscriptSegments(transcript);
  const drafts: ParsedVoiceDraft[] = [];

  for (const seg of segments) {
    const amount = extractSpokenAmount(seg);
    // Keep segment if it has an amount or looks like a standalone entry with multiple segments
    if (!amount && segments.length > 1) continue;

    const auto = autoClassify(seg);
    let type: 'income' | 'expense' = auto.type;
    if (INCOME_VERB_RE.test(seg) && !EXPENSE_VERB_RE.test(seg)) {
      type = 'income';
    } else if (EXPENSE_VERB_RE.test(seg)) {
      type = 'expense';
    }

    let suggestedCategory = auto.categoryName;
    if (!suggestedCategory) {
      suggestedCategory = type === 'income' ? 'Sales / Service Revenue' : 'Miscellaneous Expense';
    }

    let paymentMethod: 'cash' | 'transfer' = 'cash';
    if (TRANSFER_HINT_RE.test(seg) && !CASH_HINT_RE.test(seg)) {
      paymentMethod = 'transfer';
    } else if (TRANSFER_HINT_RE.test(seg) && /\b(?:transfer|pos|bank|opay|moniepoint|palmpay)\b/i.test(seg)) {
      paymentMethod = 'transfer';
    }

    let date = isoDateDaysAgo(0);
    if (/\byesterday\b/i.test(seg)) {
      date = isoDateDaysAgo(1);
    }

    drafts.push({
      id: makeId(),
      rawSegment: seg,
      type,
      amount: amount || 0,
      description: cleanSpokenDescription(seg),
      suggestedCategory,
      paymentMethod,
      date,
    });
  }

  return drafts;
}
