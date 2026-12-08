import type { Category } from './supabase';
import type { ExtractedStatementRow } from './bankStatementPdfParser';

export type StatementClassificationMode = 'financial_records' | 'pit';
export type ItemClassificationStatus = 'unclassified' | 'auto_suggested' | 'confirmed' | 'excluded' | 'duplicate';
export type PitBucket =
  | ''
  | 'employment_income'
  | 'business_income'
  | 'other_taxable_income'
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

/**
 * Normalizes Nigerian counterparty names so name-order swaps
 * (e.g. "BOLAJI OMOTAYO OMONIYI" vs "OMONIYI BOLAJI OMOTAYO")
 * group together cleanly!
 */
export function buildCanonicalGroupKey(counterparty: string, direction: 'in' | 'out'): string {
  const cleaned = String(counterparty || 'unknown')
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

  const words = cleaned.split(' ').filter((w) => w.length > 1);
  // For 2-4 word person names (no business/service keywords), sort tokens so order swaps match
  const isGenericService = /(data|airtime|card|pos|web|atm|cashbox|spend|save|loan|charge|interest|interbank|refund|transfer|limited|ltd|plc|enterprise|ventures|church|bookshop|cafe|trading|systems)/i.test(
    cleaned
  );

  const keyCore =
    !isGenericService && words.length >= 2 && words.length <= 4
      ? [...words].sort().join('_')
      : words.join('_') || 'unknown';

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
      const cat = findCategory(categories, ['airtime', 'internet', 'data', 'utilities', 'telecom'], 'expense');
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
 * Groups staged items by counterparty & direction, sorted by frequency (highest to lowest).
 */
export function buildTransactionGroups(items: StagedStatementItem[]): TransactionGroup[] {
  const map = new Map<string, StagedStatementItem[]>();
  for (const item of items) {
    const arr = map.get(item.groupKey) || [];
    arr.push(item);
    map.set(item.groupKey, arr);
  }

  const groups: TransactionGroup[] = [];
  for (const [groupKey, groupItems] of map.entries()) {
    const first = groupItems[0];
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
      counterparty: first.counterparty || first.description,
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
