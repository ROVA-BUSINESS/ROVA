import type { Category } from './supabase';
import type { ExtractedStatementRow } from './bankStatementPdfParser';

export type StatementClassificationMode = 'financial_records' | 'pit';
export type ItemClassificationStatus = 'unclassified' | 'auto_suggested' | 'confirmed' | 'excluded' | 'duplicate';
export type PitBucket =
  | ''
  | 'employment_income'
  | 'business_income'
  | 'other_taxable_income'
  | 'business_expense'
  | 'tax_relief'
  | 'loan'
  | 'personal_transfer'
  | 'capital_contribution'
  | 'refund_non_income'
  | 'expense_excluded';

export interface StagedStatementItem {
  id: string;
  rowIndex: number;
  txDate: string;
  description: string;
  reference: string;
  counterparty: string;
  groupKey: string;
  direction: 'in' | 'out';
  amount: number;
  runningBalance: number | null;
  classificationStatus: ItemClassificationStatus;
  categoryId: string | null;
  categoryName: string;
  classificationType: 'ordinary' | 'asset_purchase' | 'owner_drawings' | 'capital_contribution' | 'loan' | 'transfer';
  pitBucket: PitBucket;
  isInternalTransfer: boolean;
  isReversalOrRefund: boolean;
  isDuplicate: boolean;
  duplicateReason: string;
  needsManualAttention: boolean;
  aiConfidence: number | null;
  aiExplanation: string;
  userExplanation: string;
  postedTransactionId?: string | null;
}

export interface TransactionGroup {
  groupKey: string;
  counterparty: string;
  direction: 'in' | 'out';
  items: StagedStatementItem[];
  count: number;
  totalAmount: number;
  confirmedCount: number;
  autoSuggestedCount: number;
  unclassifiedCount: number;
  duplicateCount: number;
  excludedCount: number;
  needsManualAttention: boolean;
  suggestedCategoryName: string;
  suggestedPitBucket: PitBucket;
  isInternalTransfer: boolean;
}

const COUNTERPARTY_NOISE_WORDS = new Set([
  'transfer', 'trf', 'nip', 'fip', 'inward', 'outward', 'from', 'to', 'by', 'via', 'for', 'of', 'the',
  'payment', 'pymt', 'credit', 'debit', 'cr', 'dr', 'sent', 'received', 'instant', 'mobile', 'online',
  'bank', 'opay', 'palmpay', 'moniepoint', 'kuda', 'gtb', 'gtbank', 'uba', 'zenith', 'access',
  'firstbank', 'fbn', 'fidelity', 'wema', 'alat', 'stanbic', 'sterling', 'fcmb', 'polaris', 'union',
  'ecobank', 'keystone', 'providus', 'vfd', 'microfinance', 'mfb', 'nigeria', 'ng', 'ngn',
  'ref', 'trx', 'txn', 'id', 'app', 'wallet', 'account', 'acct', 'mr', 'mrs', 'miss', 'ms',
  'chief', 'engr', 'pastor', 'alhaji', 'hajiya', 'interbank', 'electronic',
]);

const GENERIC_SERVICE_RE =
  /(data|airtime|card|pos|web|atm|cashbox|spend|save|loan|charge|interest|refund|reversal|stamp duty|levy|electricity|unknown)/i;

/**
 * Extracts clean, deduplicated alphabetic name/source tokens from a counterparty string,
 * stripping Nigerian bank names, transfer boilerplate, honorifics, and numeric refs.
 */
function extractSourceTokens(counterparty: string): {
  tokens: string[];
  isGeneric: boolean;
  cleaned: string;
} {
  const cleaned = String(counterparty || 'unknown')
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

  const isGeneric = GENERIC_SERVICE_RE.test(cleaned);
  if (isGeneric) {
    const rawWords = cleaned.split(' ').filter((w) => w.length > 1);
    return { tokens: Array.from(new Set(rawWords)), isGeneric: true, cleaned };
  }

  const words = cleaned
    .split(' ')
    .filter((w) => w.length > 1 && !/^\d+$/.test(w) && !/\d{3,}/.test(w) && !COUNTERPARTY_NOISE_WORDS.has(w));

  const deduped = Array.from(new Set(words));
  return { tokens: deduped, isGeneric: false, cleaned };
}

/**
 * Returns true if two non-generic token lists represent the same person/source:
 * - Identical sorted token sets (handles name-order swaps: "SEGUN ERIOLUWA" vs "ERIOLUWA SEGUN")
 * - At least 2 matching tokens (exact or >=4-char prefix match for truncated bank PDF names,
 *   e.g. "SEGUN ERIOLUWA" vs "SEGUN ERIOLUWA OMONIYI" or "SEGUN ERIOLUW")
 */
function areSameSourceTokens(a: string[], b: string[]): boolean {
  if (a.length === 0 || b.length === 0) return false;
  if (a.length === 1 && b.length === 1) {
    return a[0] === b[0];
  }

  const tokenMatches = (t1: string, t2: string) => {
    if (t1 === t2) return true;
    if (t1.length >= 4 && t2.length >= 4) {
      return t1.startsWith(t2) || t2.startsWith(t1);
    }
    return false;
  };

  let matches = 0;
  const usedB = new Set<number>();
  for (const ta of a) {
    const idx = b.findIndex((tb, i) => !usedB.has(i) && tokenMatches(ta, tb));
    if (idx >= 0) {
      usedB.add(idx);
      matches++;
    }
  }

  // Two or more shared name tokens (e.g. first + surname, even if middle name / bank suffix differs)
  if (matches >= 2) return true;
  // Exact full match for 1-token edge case when subset matches completely
  return matches === a.length && matches === b.length;
}

/**
 * Normalizes Nigerian counterparty names so name-order swaps, bank-name suffixes,
 * and narration boilerplate (e.g. "TRANSFER FROM SEGUN ERIOLUWA OPAY" vs "ERIOLUWA SEGUN")
 * group together cleanly — strictly separated by direction ('in' vs 'out').
 */
export function buildCanonicalGroupKey(counterparty: string, direction: 'in' | 'out'): string {
  const { tokens, isGeneric, cleaned } = extractSourceTokens(counterparty);

  if (isGeneric) {
    const words = cleaned.split(' ').filter((w) => w.length > 1);
    return `${direction}::${words.join('_') || 'unknown'}`;
  }

  const keyCore =
    tokens.length >= 2 && tokens.length <= 5
      ? [...tokens].sort().join('_')
      : tokens.join('_') || cleaned.replace(/\s+/g, '_') || 'unknown';

  return `${direction}::${keyCore}`;
}

function isOwnNameMatch(counterparty: string, ownerNames: string[]): boolean {
  const cpWords = String(counterparty || '')
    .toLowerCase()
    .replace(/[^a-z\s]/g, ' ')
    .split(/\s+/)
    .filter((w) => w.length >= 3);
  if (cpWords.length < 2) return false;

  for (const ownerName of ownerNames) {
    const ownerWords = String(ownerName || '')
      .toLowerCase()
      .replace(/[^a-z\s]/g, ' ')
      .split(/\s+/)
      .filter((w) => w.length >= 3);
    if (ownerWords.length < 2) continue;

    const overlap = cpWords.filter((w) =>
      ownerWords.some((ow) => ow === w || ow.startsWith(w) || w.startsWith(ow))
    );
    if (overlap.length >= 2) return true;
  }
  return false;
}

function findCategory(
  categories: Category[],
  keywords: string[],
  preferredType: 'income' | 'expense'
): { id: string | null; name: string } {
  const sameType = categories.filter((c) => c.type === preferredType);
  const match =
    sameType.find((c) => keywords.some((k) => c.name.toLowerCase().includes(k))) ||
    categories.find((c) => keywords.some((k) => c.name.toLowerCase().includes(k)));
  return match ? { id: match.id, name: match.name } : { id: null, name: '' };
}

/**
 * Auto-detects & pre-tags own-account transfers, PalmPay/OPay internal savings wallets,
 * loans, refunds, bank charges, and airtime/data for 1-click user confirmation.
 */
export function buildStagedItemsWithPreDetection(params: {
  rows: ExtractedStatementRow[];
  mode: StatementClassificationMode;
  categories: Category[];
  ownerNames: string[];
  existingRefSet: Set<string>;
  existingSigSet: Set<string>;
}): StagedStatementItem[] {
  const { rows, mode, categories, ownerNames, existingRefSet, existingSigSet } = params;

  return rows.map((r, idx) => {
    const groupKey = buildCanonicalGroupKey(r.counterparty, r.direction);
    const descLower = `${r.description} ${r.counterparty}`.toLowerCase();
    const txType = r.direction === 'in' ? 'income' : 'expense';

    // Duplicate detection against existing Rova transactions
    const normRef = r.reference.trim().toLowerCase();
    const sig = `${r.txDate}|${r.amount.toFixed(2)}|${txType}`;
    const isExactRefDup = Boolean(normRef && existingRefSet.has(normRef));
    const isSigDup = !isExactRefDup && existingSigSet.has(sig);

    let classificationStatus: ItemClassificationStatus = 'unclassified';
    let categoryId: string | null = null;
    let categoryName = '';
    let classificationType: StagedStatementItem['classificationType'] = 'ordinary';
    let pitBucket: PitBucket = r.direction === 'out' ? 'expense_excluded' : '';
    let isInternalTransfer = false;
    let isReversalOrRefund = false;
    let needsManualAttention = false;
    let aiConfidence: number | null = null;
    let aiExplanation = '';

    if (isExactRefDup) {
      classificationStatus = 'duplicate';
      aiExplanation = 'Exact Transaction ID already exists in your Rova Transactions.';
    } else if (
      /(cashbox auto save|cashbox save|cashbox withdraw|spend & save deposit|spend & save withdraw|owealth|savebox)/i.test(
        descLower
      ) ||
      isOwnNameMatch(r.counterparty, ownerNames)
    ) {
      isInternalTransfer = true;
      classificationType = 'transfer';
      classificationStatus = 'auto_suggested';
      categoryName = 'Internal Transfer';
      pitBucket = 'personal_transfer';
      aiConfidence = 0.95;
      aiExplanation = isOwnNameMatch(r.counterparty, ownerNames)
        ? 'Matches your own account name — pre-tagged as Internal Transfer (excluded from P&L & Tax).'
        : 'Internal wallet / savings move — pre-tagged as Internal Transfer (excluded from P&L & Tax).';
    } else if (/(disbursement[-\s]*(installment|cash)?\s*loan|repayment[-\s]*(installment|cash)?\s*loan|auto deduct[-\s]*cash loan)/i.test(descLower)) {
      classificationType = 'loan';
      classificationStatus = 'auto_suggested';
      categoryName = r.direction === 'in' ? 'Loan Received' : 'Loan Repayment';
      pitBucket = 'loan';
      aiConfidence = 0.94;
      aiExplanation =
        r.direction === 'in'
          ? 'Loan disbursement — non-taxable liability receipt, not income.'
          : 'Loan repayment — balance sheet liability reduction.';
    } else if (/^(refund\s*-|reversal|rvsl)/i.test(descLower)) {
      isReversalOrRefund = true;
      classificationStatus = 'auto_suggested';
      categoryName = 'Refund / Reversal';
      pitBucket = 'refund_non_income';
      aiConfidence = 0.92;
      aiExplanation = 'Payment refund or reversal — non-income receipt.';
    } else if (r.direction === 'out' && /(stamp duty|electronic money transfer levy|ussd charge|sms charge|bank charge)/i.test(descLower)) {
      const cat = findCategory(categories, ['bank charges', 'bank fee', 'miscellaneous'], 'expense');
      classificationStatus = 'auto_suggested';
      categoryId = cat.id;
      categoryName = cat.name || 'Bank Charges';
      aiConfidence = 0.96;
      aiExplanation = 'Bank or statutory transaction levy.';
    } else if (r.direction === 'out' && /(buy data bundle|top up airtime|airtime|data bundle)/i.test(descLower)) {
      const cat = findCategory(categories, ['airtime', 'data', 'telecom', 'internet'], 'expense');
      classificationStatus = 'auto_suggested';
      categoryId = cat.id;
      categoryName = cat.name || 'Airtime & Data';
      aiConfidence = 0.94;
      aiExplanation = 'Recurring airtime or mobile data expense.';
    } else if (r.direction === 'out' && /\belectricity\b/i.test(descLower)) {
      const cat = findCategory(categories, ['utilities', 'electricity', 'power'], 'expense');
      classificationStatus = 'auto_suggested';
      categoryId = cat.id;
      categoryName = cat.name || 'Utilities';
      aiConfidence = 0.92;
      aiExplanation = 'Utility / electricity payment.';
    } else if (r.direction === 'in' && /(cashbox interest|trial cash interest|spend & save interest)/i.test(descLower)) {
      const cat = findCategory(categories, ['other income', 'interest'], 'income');
      classificationStatus = 'auto_suggested';
      categoryId = cat.id;
      categoryName = cat.name || 'Other Income (Interest)';
      pitBucket = 'other_taxable_income';
      aiConfidence = 0.9;
      aiExplanation = 'Small savings interest credit.';
    } else if (
      /(interbank transfer|card payment[-\s]?pos|card payment[-\s]?web|card payment[-\s]?atm)/i.test(descLower)
    ) {
      needsManualAttention = true;
      aiExplanation =
        mode === 'pit' && r.direction === 'in'
          ? 'Generic incoming transfer — confirm whether taxable income, personal transfer, or loan.'
          : 'Generic POS/Web/Interbank entry — click to describe or quick-assign a category.';
    } else if (mode === 'pit' && r.direction === 'in') {
      // In PIT mode, never blindly treat incoming person transfers as taxable income!
      needsManualAttention = true;
      aiExplanation = 'Incoming credit — confirm if Employment Income, Business Income, Personal Transfer, or Loan.';
    }

    if (isSigDup && !isExactRefDup) {
      needsManualAttention = true;
    }

    return {
      id: `local-${idx}-${r.reference || idx}`,
      rowIndex: r.rowIndex,
      txDate: r.txDate,
      description: r.description,
      reference: r.reference,
      counterparty: r.counterparty,
      groupKey,
      direction: r.direction,
      amount: r.amount,
      runningBalance: r.runningBalance,
      classificationStatus,
      categoryId,
      categoryName,
      classificationType,
      pitBucket,
      isInternalTransfer,
      isReversalOrRefund,
      isDuplicate: isExactRefDup || isSigDup,
      duplicateReason: isExactRefDup
        ? 'Exact Transaction ID already exists in Transactions'
        : isSigDup
        ? 'Potential duplicate: same date, amount & direction already in Transactions'
        : '',
      needsManualAttention,
      aiConfidence,
      aiExplanation,
      userExplanation: '',
      postedTransactionId: null,
    };
  });
}

/**
 * Groups staged items by counterparty & direction (Money In separate from Money Out),
 * automatically merging transfers from the same source even when bank narrations vary
 * (e.g. name order swaps, middle-name differences, bank suffixes, or truncated names),
 * sorted by frequency (highest to lowest).
 */
export function buildTransactionGroups(items: StagedStatementItem[]): TransactionGroup[] {
  // Step 1: Canonical bucket pass (always keeps 'in' and 'out' strictly separate)
  const buckets: {
    groupKey: string;
    direction: 'in' | 'out';
    tokens: string[];
    isGeneric: boolean;
    items: StagedStatementItem[];
  }[] = [];

  const exactMap = new Map<string, number>();

  for (const item of items) {
    const canonicalKey = buildCanonicalGroupKey(item.counterparty || item.description, item.direction);
    const { tokens, isGeneric } = extractSourceTokens(item.counterparty || item.description);

    // Try exact canonical key match first
    const existingIdx = exactMap.get(canonicalKey);
    if (existingIdx !== undefined) {
      buckets[existingIdx].items.push(item);
      continue;
    }

    // Step 2: Same-direction fuzzy merge for non-generic person/business counterparties
    let mergedIdx = -1;
    if (!isGeneric && tokens.length >= 2) {
      for (let i = 0; i < buckets.length; i++) {
        const b = buckets[i];
        if (b.direction !== item.direction || b.isGeneric) continue;
        if (areSameSourceTokens(b.tokens, tokens)) {
          mergedIdx = i;
          // Prefer the richer (longer) token list for better subsequent matches
          if (tokens.length > b.tokens.length) {
            b.tokens = tokens;
          }
          break;
        }
      }
    }

    if (mergedIdx >= 0) {
      buckets[mergedIdx].items.push(item);
      exactMap.set(canonicalKey, mergedIdx);
    } else {
      const idx = buckets.length;
      buckets.push({
        groupKey: canonicalKey,
        direction: item.direction,
        tokens,
        isGeneric,
        items: [item],
      });
      exactMap.set(canonicalKey, idx);
    }
  }

  const groups: TransactionGroup[] = [];
  for (const bucket of buckets) {
    const groupItems = bucket.items;
    const groupKey = bucket.groupKey;
    const first = groupItems[0];
    // Pick the cleanest, most readable counterparty display label in the merged group
    const bestLabel =
      groupItems
        .map((i) => (i.counterparty || i.description || '').trim())
        .filter(Boolean)
        .sort((a, b) => b.length - a.length)[0] || first.counterparty || first.description;

    const totalAmount = groupItems.reduce((s, i) => s + (Number(i.amount) || 0), 0);
    const confirmedCount = groupItems.filter((i) => i.classificationStatus === 'confirmed').length;
    const autoSuggestedCount = groupItems.filter((i) => i.classificationStatus === 'auto_suggested').length;
    const unclassifiedCount = groupItems.filter((i) => i.classificationStatus === 'unclassified').length;
    const duplicateCount = groupItems.filter((i) => i.classificationStatus === 'duplicate').length;
    const excludedCount = groupItems.filter((i) => i.classificationStatus === 'excluded').length;
    const needsManualAttention = groupItems.some(
      (i) => i.needsManualAttention && i.classificationStatus !== 'confirmed' && i.classificationStatus !== 'excluded'
    );

    const sampleCategorized = groupItems.find((i) => i.categoryName);
    const samplePit = groupItems.find((i) => i.pitBucket);

    groups.push({
      groupKey,
      counterparty: bestLabel,
      direction: first.direction,
      items: groupItems,
      count: groupItems.length,
      totalAmount: Math.round(totalAmount * 100) / 100,
      confirmedCount,
      autoSuggestedCount,
      unclassifiedCount,
      duplicateCount,
      excludedCount,
      needsManualAttention,
      suggestedCategoryName: sampleCategorized?.categoryName || '',
      suggestedPitBucket: samplePit?.pitBucket || '',
      isInternalTransfer: groupItems.every((i) => i.isInternalTransfer),
    });
  }

  // Sort by transaction frequency (highest to lowest), then total amount
  groups.sort((a, b) => b.count - a.count || b.totalAmount - a.totalAmount);
  return groups;
}
