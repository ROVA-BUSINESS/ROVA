import { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Upload, Lock, Sparkles, CheckCircle2, AlertTriangle, ChevronDown, ChevronRight,
  FileText, ShieldCheck, ArrowUpRight, ArrowDownLeft, Check, X, Plus,
  FolderOpen, ArrowRight, RotateCcw, Landmark, ExternalLink, ClipboardList,
} from 'lucide-react';
import {
  PIT_JURISDICTION_LIST,
  resolvePitJurisdiction,
  type PitJurisdictionConfig,
} from '../../config/pitJurisdictions';
import { buildStateFilingGuides, resolveStateTaxGuide } from '../../config/stateTaxDirectory';
import { NIGERIAN_STATES } from '../../lib/rovaPayrollWorkbook';
import { supabase, type Account, type Category } from '../../lib/supabase';
import { useAuth } from '../../contexts/AuthContext';
import { formatCurrency, formatDate } from '../../lib/format';
import { invalidateOnTransactionMutation } from '../../lib/queryClient';
import {
  parseCsvBankStatement,
  parsePdfBankStatement,
  StatementPasswordError,
  type ParsedStatementResult,
} from '../../lib/bankStatementPdfParser';
import {
  buildStagedItemsWithPreDetection,
  buildTransactionGroups,
  type PitBucket,
  type StagedStatementItem,
  type StatementClassificationMode,
  type TransactionGroup,
} from '../../lib/statementGroupingEngine';
import Card from '../ui/Card';
import Button from '../ui/Button';
import Badge from '../ui/Badge';
import Input from '../ui/Input';

interface AccessState {
  loading: boolean;
  allowed: boolean;
  canUseFinancialRecords: boolean;
  canUsePitMode: boolean;
  reason: string;
}

interface AiSuggestionResult {
  categoryId: string | null;
  categoryName: string;
  classificationType: StagedStatementItem['classificationType'];
  pitBucket: PitBucket;
  confidence: number;
  reasoning: string;
}

interface Props {
  accounts: Account[];
  categories: Category[];
  initialMode?: StatementClassificationMode;
  surface?: 'banking' | 'tax' | 'auto';
  onFinalized?: () => void;
}

const QUICK_EXPENSE_KEYWORDS = [
  { label: 'Utilities', keys: ['utilities', 'electricity', 'power', 'water'] },
  { label: 'Airtime & Data', keys: ['airtime', 'internet', 'data', 'telecom'] },
  { label: 'Food & Meals', keys: ['food', 'meal', 'grocer', 'refreshment', 'welfare'] },
  { label: 'Fuel & Generator', keys: ['fuel', 'diesel', 'petrol', 'generator'] },
  { label: 'Transportation', keys: ['transport', 'logistics', 'travel', 'delivery', 'dispatch'] },
  { label: 'Rent', keys: ['rent', 'lease', 'workspace'] },
  { label: 'Salaries & Wages', keys: ['salaries', 'wages', 'payroll', 'staff'] },
  { label: 'Inventory & Stock', keys: ['inventory', 'purchases', 'stock', 'direct costs', 'cogs'] },
  { label: 'Supplier Payments', keys: ['supplier', 'vendor', 'wholesale'] },
  { label: 'Marketing & Ads', keys: ['marketing', 'advert', 'promo', 'social media'] },
  { label: 'Software & Subscriptions', keys: ['software', 'subscription', 'saas', 'hosting', 'domain'] },
  { label: 'Office Supplies', keys: ['office', 'stationery', 'printing'] },
  { label: 'Repairs & Maintenance', keys: ['repair', 'maintenance', 'servicing'] },
  { label: 'Professional & Legal', keys: ['professional', 'legal', 'accounting', 'consulting'] },
  { label: 'Taxes & Levies', keys: ['tax', 'vat', 'paye', 'wht', 'levy', 'firs', 'lirs'] },
  { label: 'Bank Charges', keys: ['bank charges', 'bank fee', 'stamp duty', 'sms alert', 'maintenance fee'] },
  { label: 'Loan Repayment', keys: ['loan repayment', 'loan'], classType: 'loan' as const },
  { label: 'Equipment & Assets', keys: ['equipment', 'fixed asset', 'laptop', 'furniture'], classType: 'asset_purchase' as const },
  { label: 'Owner Drawings / Personal', keys: ['drawing', 'personal', 'owner'] },
  { label: 'Pocket Money / Gift', keys: ['pocket money', 'gift', 'allowance', 'family', 'personal'] },
  { label: 'Internal Transfer', keys: ['transfer', 'savings', 'cashbox', 'owealth'], classType: 'transfer' as const },
  { label: 'Other Expense', keys: ['miscellaneous', 'other'] },
];

const QUICK_INCOME_KEYWORDS = [
  { label: 'Sales Revenue', keys: ['sales', 'revenue', 'pos'] },
  { label: 'Service Income', keys: ['service', 'retainer', 'project'] },
  { label: 'Salary / Employment', keys: ['salary', 'employment', 'payroll'] },
  { label: 'Consulting / Freelance', keys: ['consulting', 'freelance', 'advisory'] },
  { label: 'Commission & Referrals', keys: ['commission', 'referral', 'affiliate'] },
  { label: 'Rental Income', keys: ['rental', 'rent income'] },
  { label: 'Interest & Dividends', keys: ['interest', 'dividend', 'investment'] },
  { label: 'Capital Contribution', keys: ['capital', 'equity', 'owner funding'], classType: 'capital_contribution' as const },
  { label: 'Loan Received', keys: ['loan', 'credit facility'], classType: 'loan' as const },
  { label: 'Internal Transfer', keys: ['transfer', 'self', 'own account'], classType: 'transfer' as const },
  { label: 'Reversal / Refund', keys: ['refund', 'reversal', 'chargeback'], isReversalOrRefund: true },
  { label: 'Gift / Personal Support', keys: ['gift', 'family', 'personal support'] },
  { label: 'Other Income', keys: ['other income', 'misc income'] },
];

type PitIncomeProfile = 'salary_only' | 'business_owner' | 'both';
type StatementTaxGoal = 'books' | 'cit' | 'pit';
type WizardStage = 'purpose' | 'business_check' | 'cac_type' | 'pit_profile' | 'state_pick' | 'done';

interface GenericStateGuide {
  stateLabel: string;
  authorityCode: string;
  authorityName: string;
  portalUrl: string;
  portalName: string;
  statutoryDeadline: string;
  taxIdName: string;
  filingProcedureSteps: string[];
  requiredDocs: string[];
}

const PIT_EXPENSE_OPTIONS: {
  id: string;
  value: PitBucket;
  label: string;
  deductible: boolean;
  classType: StagedStatementItem['classificationType'];
}[] = [
  { id: 'pit_cogs', value: 'business_expense', label: 'Stock / Cost of Sales', deductible: true, classType: 'ordinary' },
  { id: 'pit_shop_rent', value: 'business_expense', label: 'Shop / Office Rent', deductible: true, classType: 'ordinary' },
  { id: 'pit_salaries', value: 'business_expense', label: 'Staff Salaries & Wages', deductible: true, classType: 'ordinary' },
  { id: 'pit_utilities', value: 'business_expense', label: 'Utilities, Fuel & Power', deductible: true, classType: 'ordinary' },
  { id: 'pit_logistics', value: 'business_expense', label: 'Transport & Logistics', deductible: true, classType: 'ordinary' },
  { id: 'pit_marketing', value: 'business_expense', label: 'Marketing, Data & Software', deductible: true, classType: 'ordinary' },
  { id: 'pit_other_biz', value: 'business_expense', label: 'Other Allowable Business Expense', deductible: true, classType: 'ordinary' },
  { id: 'pit_rent_relief', value: 'tax_relief', label: 'Rent Paid (Rent Relief)', deductible: true, classType: 'ordinary' },
  { id: 'pit_pension', value: 'tax_relief', label: 'Pension Contribution (Relief)', deductible: true, classType: 'ordinary' },
  { id: 'pit_nhf_nhis', value: 'tax_relief', label: 'NHF / NHIS / Health Insurance', deductible: true, classType: 'ordinary' },
  { id: 'pit_life_assurance', value: 'tax_relief', label: 'Life Assurance Premium', deductible: true, classType: 'ordinary' },
  { id: 'pit_personal_exp', value: 'expense_excluded', label: 'Personal Expense (Not Deductible)', deductible: false, classType: 'owner_drawings' },
  { id: 'pit_pocket_gift', value: 'expense_excluded', label: 'Pocket Money / Gift', deductible: false, classType: 'owner_drawings' },
  { id: 'pit_own_transfer_out', value: 'personal_transfer', label: 'Internal Transfer (Own Account)', deductible: false, classType: 'transfer' },
  { id: 'pit_loan_repay', value: 'loan', label: 'Loan Repayment', deductible: false, classType: 'loan' },
];

const PIT_BUCKET_OPTIONS: {
  id: string;
  value: PitBucket;
  label: string;
  taxable: boolean;
  classType: StagedStatementItem['classificationType'];
  profiles?: PitIncomeProfile[];
}[] = [
  { id: 'employment_income', value: 'employment_income', label: 'Employment / Salary', taxable: true, classType: 'ordinary', profiles: ['salary_only', 'both'] },
  { id: 'business_sales', value: 'business_income', label: 'Business / Sales Revenue', taxable: true, classType: 'ordinary', profiles: ['business_owner', 'both'] },
  { id: 'service_freelance', value: 'business_income', label: 'Service / Consulting / Freelance', taxable: true, classType: 'ordinary', profiles: ['business_owner', 'both'] },
  { id: 'commission_referrals', value: 'business_income', label: 'Commission & Referrals', taxable: true, classType: 'ordinary', profiles: ['business_owner', 'both'] },
  { id: 'rental_income', value: 'other_taxable_income', label: 'Rental Income', taxable: true, classType: 'ordinary' },
  { id: 'interest_dividends', value: 'other_taxable_income', label: 'Interest & Dividends', taxable: true, classType: 'ordinary' },
  { id: 'other_taxable_income', value: 'other_taxable_income', label: 'Other Taxable Income', taxable: true, classType: 'ordinary' },
  { id: 'personal_transfer', value: 'personal_transfer', label: 'Personal Transfer (Friend / Family)', taxable: false, classType: 'transfer' },
  { id: 'gift_support', value: 'personal_transfer', label: 'Gift / Family Support', taxable: false, classType: 'transfer' },
  { id: 'own_account_transfer', value: 'personal_transfer', label: 'Internal Transfer (Own Account)', taxable: false, classType: 'transfer' },
  { id: 'loan_received', value: 'loan', label: 'Loan Received (Non-Taxable)', taxable: false, classType: 'loan' },
  { id: 'loan_repaid_to_me', value: 'loan', label: 'Loan Repayment Received', taxable: false, classType: 'loan' },
  { id: 'capital_contribution', value: 'capital_contribution', label: 'Capital Contribution', taxable: false, classType: 'capital_contribution', profiles: ['business_owner', 'both'] },
  { id: 'refund_non_income', value: 'refund_non_income', label: 'Refund / Reversal', taxable: false, classType: 'ordinary' },
];

async function getAuthHeaders(): Promise<Record<string, string>> {
  const { data } = await supabase.auth.getSession();
  const token = data.session?.access_token || '';
  return {
    'Content-Type': 'application/json',
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
  };
}

export default function AiBankStatementProcessor({
  accounts,
  categories: initialCategories,
  initialMode = 'financial_records',
  surface = 'auto',
  onFinalized,
}: Props) {
  const navigate = useNavigate();
  const { user, profile, isStaff, staffData } = useAuth();
  const effectiveUserId = isStaff && staffData ? staffData.owner_id : user?.id;

  const [categories, setCategories] = useState<Category[]>(initialCategories);
  useEffect(() => {
    setCategories(initialCategories);
  }, [initialCategories]);

  // 1. Backend-verified access control
  const [access, setAccess] = useState<AccessState>({
    loading: true,
    allowed: false,
    canUseFinancialRecords: false,
    canUsePitMode: false,
    reason: '',
  });

  const [mode, setMode] = useState<StatementClassificationMode>(initialMode);
  const [modeConfirmed, setModeConfirmed] = useState<boolean>(false);
  const [taxGoal, setTaxGoal] = useState<StatementTaxGoal>('books');
  const [pitIncomeProfile, setPitIncomeProfile] = useState<PitIncomeProfile | null>(null);
  const [filingState, setFilingState] = useState<string>('');
  const [pendingSetup, setPendingSetup] = useState<{
    mode: StatementClassificationMode;
    goal: StatementTaxGoal;
    pitProfile: PitIncomeProfile | null;
  } | null>(null);
  const [otherStateChoice, setOtherStateChoice] = useState<string>('Ogun');
  const [setupStage, setSetupStage] = useState<WizardStage>('purpose');
  const [selectedAccountId, setSelectedAccountId] = useState<string>(accounts[0]?.id || '');

  const modeStorageKey = effectiveUserId ? `rova_statement_import_mode_${effectiveUserId}` : null;
  const taxGoalStorageKey = effectiveUserId ? `rova_statement_tax_goal_${effectiveUserId}` : null;
  const pitProfileStorageKey = effectiveUserId ? `rova_pit_income_profile_${effectiveUserId}` : null;
  const filingStateStorageKey = effectiveUserId ? `rova_statement_filing_state_${effectiveUserId}` : null;

  const confirmAndStickSetup = (
    chosenMode: StatementClassificationMode,
    chosenGoal: StatementTaxGoal,
    chosenPitProfile: PitIncomeProfile | null,
    chosenState?: string
  ) => {
    setMode(chosenMode);
    setTaxGoal(chosenGoal);
    setPitIncomeProfile(chosenPitProfile);
    if (chosenState !== undefined) {
      setFilingState(chosenState);
    }
    setPendingSetup(null);
    setModeConfirmed(true);
    setSetupStage('done');
    try {
      if (modeStorageKey) localStorage.setItem(modeStorageKey, chosenMode);
      if (taxGoalStorageKey) localStorage.setItem(taxGoalStorageKey, chosenGoal);
      if (pitProfileStorageKey) {
        if (chosenPitProfile) localStorage.setItem(pitProfileStorageKey, chosenPitProfile);
        else localStorage.removeItem(pitProfileStorageKey);
      }
      if (filingStateStorageKey && chosenState !== undefined) {
        if (chosenState) localStorage.setItem(filingStateStorageKey, chosenState);
        else localStorage.removeItem(filingStateStorageKey);
      }
    } catch {
      // ignore storage errors
    }
  };

  const resetModeSetup = () => {
    setModeConfirmed(false);
    setPendingSetup(null);
    setSetupStage(surface === 'tax' ? 'business_check' : 'purpose');
  };

  const needsPitProfileChoice = mode === 'pit' && modeConfirmed && !pitIncomeProfile;
  const needsPitStateChoice = mode === 'pit' && modeConfirmed && Boolean(pitIncomeProfile) && !filingState;
  const pitSkipsMoneyOut = mode === 'pit' && pitIncomeProfile === 'salary_only';
  const resolvedPitJurisdiction: PitJurisdictionConfig | null = useMemo(
    () => (filingState ? resolvePitJurisdiction(filingState) : null),
    [filingState]
  );
  const filingStateDisplayLabel = resolvedPitJurisdiction
    ? `${resolvedPitJurisdiction.stateLabel} (${resolvedPitJurisdiction.authorityCode})`
    : filingState
    ? `${filingState} State IRS`
    : '';
  const pitProfileLabel =
    pitIncomeProfile === 'salary_only'
      ? 'Salary Earner'
      : pitIncomeProfile === 'business_owner'
      ? 'Business Owner'
      : pitIncomeProfile === 'both'
      ? 'Salary + Business'
      : '';
  const activeModeBadgeLabel =
    mode === 'pit'
      ? `PIT Tax Mode${pitProfileLabel ? ` · ${pitProfileLabel}` : ''}${filingStateDisplayLabel ? ` · ${filingStateDisplayLabel}` : ''}`
      : taxGoal === 'cit'
      ? 'Company Tax (CIT) · Financial Records'
      : 'RovaFlow Books · Financial Records';

  // Upload & Password Unlock state (password is NEVER persisted)
  const [pendingFile, setPendingFile] = useState<File | null>(null);
  const [needsPassword, setNeedsPassword] = useState(false);
  const [pdfPassword, setPdfPassword] = useState('');
  const [uploadError, setUploadError] = useState('');
  const [parsing, setParsing] = useState(false);

  // Active Import Session state
  const [activeImportId, setActiveImportId] = useState<string | null>(null);
  const [importMeta, setImportMeta] = useState<{
    fileName: string;
    bankName: string;
    accountHolderName: string;
    statementPeriod: string;
    pageCount: number;
    skippedOpeningBalanceCount: number;
  } | null>(null);
  const [items, setItems] = useState<StagedStatementItem[]>([]);
  const [recentImports, setRecentImports] = useState<any[]>([]);
  const [classifyToast, setClassifyToast] = useState<{
    id: number;
    message: string;
    undoIds?: string[];
    kind: 'success' | 'info';
  } | null>(null);
  const classifyToastTimerRef = useRef<number | null>(null);

  const showClassifyToast = (message: string, kind: 'success' | 'info' = 'success', undoIds?: string[]) => {
    if (classifyToastTimerRef.current !== null) {
      window.clearTimeout(classifyToastTimerRef.current);
    }
    setClassifyToast({ id: Date.now(), message, undoIds, kind });
    classifyToastTimerRef.current = window.setTimeout(() => {
      setClassifyToast(null);
      classifyToastTimerRef.current = null;
    }, 4000);
  };

  // Review Workspace Filters & Expansion
  const [classificationTab, setClassificationTab] = useState<'unclassified' | 'classified'>('unclassified');
  const [directionFilter, setDirectionFilter] = useState<'all' | 'in' | 'out' | 'attention'>('all');
  const [expandedGroups, setExpandedGroups] = useState<Record<string, boolean>>({});
  const [groupRowSort, setGroupRowSort] = useState<Record<string, 'date_desc' | 'amount_desc' | 'amount_asc'>>({});
  const [groupMinAmount, setGroupMinAmount] = useState<Record<string, string>>({});
  const [selectedItemIds, setSelectedItemIds] = useState<Set<string>>(new Set());

  // AI Explanation State (per group or single unknown transaction)
  const [groupExplanations, setGroupExplanations] = useState<Record<string, string>>({});
  const [groupSuggestions, setGroupSuggestions] = useState<Record<string, AiSuggestionResult>>({});
  const [loadingAiKey, setLoadingAiKey] = useState<string | null>(null);
  const [unknownTxId, setUnknownTxId] = useState<string | null>(null);
  const [unknownTxPrompt, setUnknownTxPrompt] = useState('');
  const [unknownTxSuggestion, setUnknownTxSuggestion] = useState<AiSuggestionResult | null>(null);

  // Custom Category inline creator
  const [customCatName, setCustomCatName] = useState('');
  const [creatingCat, setCreatingCat] = useState(false);

  // Finalization state
  const [finalizing, setFinalizing] = useState(false);
  const [finalizeResult, setFinalizeResult] = useState<any | null>(null);

  // Check backend access & load recent drafts
  useEffect(() => {
    if (!effectiveUserId) return;
    let cancelled = false;

    async function init() {
      try {
        const headers = await getAuthHeaders();
        const res = await fetch('/api/statement/access', { headers });
        const data = await res.json();
        if (!cancelled) {
          if (res.ok && data.success) {
            setAccess({
              loading: false,
              allowed: Boolean(data.allowed),
              canUseFinancialRecords: Boolean(data.canUseFinancialRecords),
              canUsePitMode: Boolean(data.canUsePitMode),
              reason: data.reason || '',
            });
            // Load saved PIT income profile, filing state & tax goal if any
            let savedPitProf: PitIncomeProfile | null = null;
            let savedTaxGoal: StatementTaxGoal | null = null;
            let savedFilingState = '';
            try {
              if (effectiveUserId) {
                const rawP = localStorage.getItem(`rova_pit_income_profile_${effectiveUserId}`);
                if (rawP === 'salary_only' || rawP === 'business_owner' || rawP === 'both') {
                  savedPitProf = rawP;
                }
                const rawG = localStorage.getItem(`rova_statement_tax_goal_${effectiveUserId}`);
                if (rawG === 'books' || rawG === 'cit' || rawG === 'pit') {
                  savedTaxGoal = rawG;
                }
                const rawS = localStorage.getItem(`rova_statement_filing_state_${effectiveUserId}`);
                if (rawS) savedFilingState = rawS;
              }
            } catch {
              savedPitProf = null;
            }
            if (savedPitProf) setPitIncomeProfile(savedPitProf);
            if (savedTaxGoal) setTaxGoal(savedTaxGoal);
            if (savedFilingState) setFilingState(savedFilingState);

            if (surface === 'banking') {
              // Banking & Payments: strictly normal bookkeeping statement import & classification
              setMode('financial_records');
              setTaxGoal('books');
              setPitIncomeProfile(null);
              setModeConfirmed(true);
              setSetupStage('done');
            } else if (surface === 'tax') {
              // Tax section: PIT & CIT financial statement classification workflow
              if (savedTaxGoal === 'cit' && data.canUseFinancialRecords) {
                setMode('financial_records');
                setTaxGoal('cit');
                setModeConfirmed(true);
                setSetupStage('done');
              } else if (data.canUsePitMode) {
                setMode('pit');
                setTaxGoal('pit');
                if (savedPitProf && savedFilingState) {
                  setModeConfirmed(true);
                  setSetupStage('done');
                } else {
                  setModeConfirmed(false);
                  setSetupStage(!savedPitProf ? 'business_check' : 'state_pick');
                }
              } else {
                setModeConfirmed(false);
                setSetupStage('business_check');
              }
            } else if (!data.canUseFinancialRecords && data.canUsePitMode) {
              setMode('pit');
              setTaxGoal('pit');
              setModeConfirmed(true);
              setSetupStage(!savedPitProf ? 'pit_profile' : !savedFilingState ? 'state_pick' : 'done');
            } else if (data.canUseFinancialRecords && !data.canUsePitMode) {
              setMode('financial_records');
              setTaxGoal(savedTaxGoal || 'books');
              setModeConfirmed(true);
              setSetupStage('done');
            } else if (data.canUseFinancialRecords && data.canUsePitMode) {
              let saved: string | null = null;
              try {
                if (effectiveUserId) {
                  saved = localStorage.getItem(`rova_statement_import_mode_${effectiveUserId}`);
                }
              } catch {
                saved = null;
              }
              if (saved === 'financial_records' || saved === 'pit') {
                setMode(saved);
                setModeConfirmed(true);
                setSetupStage(
                  saved === 'pit' && !savedPitProf
                    ? 'pit_profile'
                    : saved === 'pit' && !savedFilingState
                    ? 'state_pick'
                    : 'done'
                );
              } else {
                setModeConfirmed(false);
                setSetupStage('purpose');
              }
            }
          } else {
            setAccess({
              loading: false,
              allowed: false,
              canUseFinancialRecords: false,
              canUsePitMode: false,
              reason: data.error || 'Access verification failed.',
            });
          }
        }
      } catch {
        if (!cancelled) {
          setAccess({
            loading: false,
            allowed: false,
            canUseFinancialRecords: false,
            canUsePitMode: false,
            reason: 'Unable to verify statement access right now.',
          });
        }
      }

      // Load recent imports for resume/audit
      const { data: recent } = await supabase
        .from('statement_imports')
        .select('*')
        .eq('user_id', effectiveUserId)
        .order('created_at', { ascending: false })
        .limit(6);
      if (!cancelled && recent) {
        setRecentImports(recent);
      }
    }

    void init();
    return () => {
      cancelled = true;
    };
  }, [effectiveUserId]);

  useEffect(() => {
    if (!selectedAccountId && accounts.length > 0) {
      setSelectedAccountId(accounts[0].id);
    }
  }, [accounts, selectedAccountId]);

  // Dynamic quick-select buttons sourced from user's real Rova Chart of Accounts / Categories
  const quickExpenseButtons = useMemo(() => {
    const expCats = categories.filter((c) => c.type === 'expense');
    return QUICK_EXPENSE_KEYWORDS.map((tpl) => {
      const matched = expCats.find((c) =>
        tpl.keys.some((k) => c.name.toLowerCase().includes(k))
      );
      return {
        label: matched?.name || tpl.label,
        categoryId: matched?.id || null,
        classificationType: (tpl.classType || 'ordinary') as StagedStatementItem['classificationType'],
        isReversalOrRefund: Boolean((tpl as any).isReversalOrRefund),
      };
    });
  }, [categories]);

  const quickIncomeButtons = useMemo(() => {
    const incCats = categories.filter((c) => c.type === 'income');
    return QUICK_INCOME_KEYWORDS.map((tpl) => {
      const matched = incCats.find((c) =>
        tpl.keys.some((k) => c.name.toLowerCase().includes(k))
      );
      return {
        label: matched?.name || tpl.label,
        categoryId: matched?.id || null,
        classificationType: (tpl.classType || 'ordinary') as StagedStatementItem['classificationType'],
        isReversalOrRefund: Boolean((tpl as any).isReversalOrRefund),
      };
    });
  }, [categories]);

  // Processing Dashboard metrics
  const stats = useMemo(() => {
    const totalExtracted = items.length;
    const grouped = buildTransactionGroups(items);
    const classified = items.filter((i) => i.classificationStatus === 'confirmed').length;
    const duplicates = items.filter((i) => i.classificationStatus === 'duplicate').length;
    const excluded = items.filter((i) => i.classificationStatus === 'excluded').length;
    const awaitingReview = items.filter(
      (i) => i.classificationStatus === 'unclassified' || i.classificationStatus === 'auto_suggested'
    ).length;
    const manualAttention = items.filter(
      (i) =>
        i.needsManualAttention &&
        i.classificationStatus !== 'confirmed' &&
        i.classificationStatus !== 'excluded' &&
        i.classificationStatus !== 'duplicate'
    ).length;
    return {
      totalExtracted,
      totalGroups: grouped.length,
      classified,
      duplicates,
      excluded,
      awaitingReview,
      manualAttention,
    };
  }, [items]);

  // Groups confirmed/classified statement rows into their respective accounting & tax statements
  const statementAllocation = useMemo(() => {
    const pit = {
      employmentIncome: 0,
      businessIncome: 0,
      otherTaxableIncome: 0,
      businessExpenses: 0,
      taxReliefs: 0,
      loans: 0,
      personalTransfers: 0,
      capitalContributions: 0,
      refunds: 0,
      excludedPersonalExpenses: 0,
    };
    const books = {
      operatingRevenue: 0,
      operatingExpenses: 0,
      fixedAssetAdditions: 0,
      loansIn: 0,
      loansOut: 0,
      capitalContributions: 0,
      ownerDrawings: 0,
      internalTransfers: 0,
      totalCashIn: 0,
      totalCashOut: 0,
    };

    for (const item of items) {
      if (item.classificationStatus !== 'confirmed') continue;
      const amt = Number(item.amount) || 0;

      // PIT Statements breakdown
      const b = item.pitBucket || (item.direction === 'out' ? 'expense_excluded' : 'other_taxable_income');
      if (b === 'employment_income') pit.employmentIncome += amt;
      else if (b === 'business_income') pit.businessIncome += amt;
      else if (b === 'other_taxable_income') pit.otherTaxableIncome += amt;
      else if (b === 'business_expense') pit.businessExpenses += amt;
      else if (b === 'tax_relief') pit.taxReliefs += amt;
      else if (b === 'loan') pit.loans += amt;
      else if (b === 'personal_transfer') pit.personalTransfers += amt;
      else if (b === 'capital_contribution') pit.capitalContributions += amt;
      else if (b === 'refund_non_income') pit.refunds += amt;
      else pit.excludedPersonalExpenses += amt;

      // Financial Records / CIT 3-Statement breakdown (Income Statement, Balance Sheet, Cash Flow)
      if (item.direction === 'in') books.totalCashIn += amt;
      else books.totalCashOut += amt;

      if (item.isInternalTransfer || item.classificationType === 'transfer') {
        books.internalTransfers += amt;
      } else if (item.classificationType === 'asset_purchase') {
        books.fixedAssetAdditions += amt;
      } else if (item.classificationType === 'capital_contribution') {
        books.capitalContributions += amt;
      } else if (item.classificationType === 'owner_drawings') {
        books.ownerDrawings += amt;
      } else if (item.classificationType === 'loan') {
        if (item.direction === 'in') books.loansIn += amt;
        else books.loansOut += amt;
      } else if (item.direction === 'in') {
        books.operatingRevenue += amt;
      } else {
        books.operatingExpenses += amt;
      }
    }

    const pitTotalAssessableIncome = pit.employmentIncome + pit.businessIncome + pit.otherTaxableIncome;
    const pitTotalDeductible = pit.businessExpenses + pit.taxReliefs;
    const pitNetTaxableIncome = Math.max(0, pitTotalAssessableIncome - pitTotalDeductible);
    const pitTotalNonTaxableReceipts = pit.loans + pit.personalTransfers + pit.capitalContributions + pit.refunds;

    const booksNetProfit = books.operatingRevenue - books.operatingExpenses;
    const booksNetCashFlow = books.totalCashIn - books.totalCashOut;

    return {
      pit: {
        ...pit,
        totalAssessableIncome: pitTotalAssessableIncome,
        totalDeductible: pitTotalDeductible,
        netTaxableIncome: pitNetTaxableIncome,
        totalNonTaxableReceipts: pitTotalNonTaxableReceipts,
      },
      books: {
        ...books,
        netProfit: booksNetProfit,
        netCashFlow: booksNetCashFlow,
      },
    };
  }, [items]);

  // Step-by-step filing guidance tailored to the state (or FIRS CIT) chosen before classifying
  const activeStateFilingGuide: GenericStateGuide = useMemo(() => {
    if (mode === 'financial_records' && taxGoal === 'cit') {
      return {
        stateLabel: filingState ? `${filingState} (Federal CIT)` : 'Nigeria (Federal CIT)',
        authorityCode: 'FIRS / NRS',
        authorityName: 'Federal Inland Revenue Service / Nigeria Revenue Service (FIRS / NRS)',
        portalUrl: 'https://taxpromax.firs.gov.ng',
        portalName: 'FIRS TaxPro-Max Portal',
        statutoryDeadline: 'June 30 each year (for December 31 accounting year-end; within 6 months of FYE)',
        taxIdName: 'Company TIN & CAC RC Number',
        filingProcedureSteps: [
          'Sign in to FIRS TaxPro-Max (taxpromax.firs.gov.ng) with your Company TIN.',
          'Open "Taxes Due" -> "Companies Income Tax (CIT)" and select the Assessment Year.',
          'Verify your ROVA Profit or Loss, Balance Sheet, and Cash Flow figures (or click "Continue to CIT Self-Assessment" below to auto-fill CIT_template_2026.xlsx).',
          'Upload your Financial Statements & Self-Assessment schedules. Companies with ≤ ₦100M annual turnover are taxed at 0% CIT under NTA 2025 (nil return still required).',
          'Submit on TaxPro-Max to download your filing acknowledgement (and Remita RRR if tax is payable).',
        ],
        requiredDocs: [
          'Company TIN & CAC Incorporation Certificate (RC Number)',
          'Audited / Certified Financial Statements (Income Statement, Balance Sheet & Cash Flow — ready in ROVA Reports)',
          'Capital Allowance & Tax Computation Schedule (CIT_template_2026.xlsx)',
        ],
      };
    }

    if (resolvedPitJurisdiction) {
      const docKey = pitIncomeProfile === 'salary_only' ? 'individual' : 'business_name';
      return {
        stateLabel: resolvedPitJurisdiction.stateLabel,
        authorityCode: resolvedPitJurisdiction.authorityCode,
        authorityName: resolvedPitJurisdiction.authorityName,
        portalUrl: resolvedPitJurisdiction.portalUrl,
        portalName: resolvedPitJurisdiction.portalName,
        statutoryDeadline: resolvedPitJurisdiction.statutoryDeadline,
        taxIdName: resolvedPitJurisdiction.individualTaxIdRequirement.idName,
        filingProcedureSteps: resolvedPitJurisdiction.filingProcedureSteps,
        requiredDocs: resolvedPitJurisdiction.requiredSupportingDocuments[docKey],
      };
    }

    const stLabel = filingState || 'Lagos';
    const stateEntry = resolveStateTaxGuide(stLabel);
    const pitStepGuide = buildStateFilingGuides(stateEntry.stateName).pit_annual;
    return {
      stateLabel: stateEntry.stateName,
      authorityCode: stateEntry.authorityCode,
      authorityName: stateEntry.authorityName,
      portalUrl: stateEntry.portalUrl,
      portalName: stateEntry.portalName,
      statutoryDeadline: pitStepGuide.deadline,
      taxIdName: stateEntry.taxIdName,
      filingProcedureSteps: pitStepGuide.steps,
      requiredDocs: pitStepGuide.requiredDocuments,
    };
  }, [mode, taxGoal, filingState, resolvedPitJurisdiction, pitIncomeProfile]);

  const { groups, unclassifiedGroupCount, classifiedGroupCount } = useMemo(() => {
    const rawAll = buildTransactionGroups(items);
    // Purely salary earners in PIT mode do not need to classify Money Out
    const all = pitSkipsMoneyOut ? rawAll.filter((g) => g.direction === 'in') : rawAll;
    const isGroupClassified = (g: TransactionGroup) => {
      const active = g.items.filter(
        (i) => i.classificationStatus !== 'excluded' && i.classificationStatus !== 'duplicate'
      );
      return active.length === 0 || g.confirmedCount >= active.length;
    };

    const unclassifiedAll = all.filter((g) => !isGroupClassified(g));
    const classifiedAll = all.filter((g) => isGroupClassified(g));
    const tabBase = classificationTab === 'unclassified' ? unclassifiedAll : classifiedAll;

    let filtered = tabBase;
    if (directionFilter === 'in') filtered = tabBase.filter((g) => g.direction === 'in');
    else if (directionFilter === 'out') filtered = tabBase.filter((g) => g.direction === 'out');
    else if (directionFilter === 'attention') filtered = tabBase.filter((g) => g.needsManualAttention);
    else if (mode === 'pit') {
      // PIT mode prioritizes Money In receipts first, followed by Money Out for business owners
      filtered = [...tabBase].sort((a, b) => {
        if (a.direction !== b.direction) return a.direction === 'in' ? -1 : 1;
        return b.count - a.count;
      });
    }

    return {
      groups: filtered,
      unclassifiedGroupCount: unclassifiedAll.length,
      classifiedGroupCount: classifiedAll.length,
    };
  }, [items, classificationTab, directionFilter, mode, pitSkipsMoneyOut]);

  // Process uploaded PDF or CSV file
  async function processFile(file: File, passwordAttempt?: string) {
    if (!effectiveUserId) return;
    setUploadError('');
    setParsing(true);
    setFinalizeResult(null);

    try {
      const ext = file.name.split('.').pop()?.toLowerCase() || '';
      if (ext !== 'pdf' && ext !== 'csv') {
        throw new Error('Unsupported file format. Please upload a PDF or CSV bank statement.');
      }

      const parsed: ParsedStatementResult =
        ext === 'pdf'
          ? await parsePdfBankStatement(file, passwordAttempt)
          : await parseCsvBankStatement(file);

      // Immediately wipe password from memory after unlock!
      setPdfPassword('');
      setNeedsPassword(false);

      if (parsed.rows.length === 0) {
        throw new Error(
          'No transactions could be extracted from this file. If this is a scanned image PDF, export a digital PDF or CSV statement from your bank app (e.g. PalmPay or OPay) and upload it.'
        );
      }

      // Fetch existing transactions once to flag duplicates against live ledger
      const { data: existingTxs } = await supabase
        .from('transactions')
        .select('reference, date, amount, type')
        .eq('user_id', effectiveUserId)
        .order('date', { ascending: false })
        .limit(1500);

      const existingRefSet = new Set(
        (existingTxs || [])
          .map((t: any) => String(t.reference || '').trim().toLowerCase())
          .filter(Boolean)
      );
      const existingSigSet = new Set(
        (existingTxs || []).map(
          (t: any) => `${String(t.date || '').slice(0, 10)}|${Number(t.amount || 0).toFixed(2)}|${t.type}`
        )
      );

      const ownerNames = [
        parsed.accountHolderName,
        profile?.full_name || '',
        profile?.business_name || '',
      ].filter(Boolean);

      const staged = buildStagedItemsWithPreDetection({
        rows: parsed.rows,
        mode,
        categories,
        ownerNames,
        existingRefSet,
        existingSigSet,
      });

      // Preserve original statement in private Supabase Storage for audit
      let storagePath = '';
      try {
        const safeName = file.name.replace(/[^a-zA-Z0-9._-]/g, '_');
        const path = `${effectiveUserId}/${Date.now()}-${safeName}`;
        const { error: upErr } = await supabase.storage
          .from('bank-statements')
          .upload(path, file, { upsert: false });
        if (!upErr) storagePath = path;
      } catch {
        // Non-fatal if bucket not yet configured
      }

      const totalIn = staged.filter((s) => s.direction === 'in').reduce((sum, s) => sum + s.amount, 0);
      const totalOut = staged.filter((s) => s.direction === 'out').reduce((sum, s) => sum + s.amount, 0);
      const stagedGroups = buildTransactionGroups(staged);

      // Persist import header + staged rows in DB so progress is saved & auditable
      const { data: impRow, error: impErr } = await supabase
        .from('statement_imports')
        .insert({
          user_id: effectiveUserId,
          mode,
          bank_name: parsed.bankName,
          account_id: selectedAccountId || null,
          account_holder_name: parsed.accountHolderName,
          account_number: parsed.accountNumber,
          statement_period: parsed.statementPeriod,
          file_name: file.name,
          file_type: ext,
          file_size_bytes: file.size,
          storage_path: storagePath,
          status: 'reviewing',
          total_extracted: staged.length,
          total_grouped: stagedGroups.length,
          total_classified: 0,
          total_awaiting_review: staged.filter((s) => s.classificationStatus !== 'duplicate').length,
          total_manual_attention: staged.filter((s) => s.needsManualAttention).length,
          total_money_in: Math.round(totalIn * 100) / 100,
          total_money_out: Math.round(totalOut * 100) / 100,
        })
        .select('*')
        .single();

      if (impErr || !impRow) {
        throw new Error(impErr?.message || 'Failed to save statement import record.');
      }

      // Batch insert staged rows in chunks of 200
      const insertedItems: StagedStatementItem[] = [];
      for (let i = 0; i < staged.length; i += 200) {
        const chunk = staged.slice(i, i + 200).map((s) => ({
          import_id: impRow.id,
          user_id: effectiveUserId,
          row_index: s.rowIndex,
          tx_date: s.txDate,
          description: s.description,
          reference: s.reference,
          counterparty: s.counterparty,
          group_key: s.groupKey,
          direction: s.direction,
          amount: s.amount,
          running_balance: s.runningBalance,
          classification_status: s.classificationStatus,
          category_id: s.categoryId,
          category_name: s.categoryName,
          classification_type: s.classificationType,
          pit_bucket: s.pitBucket,
          is_internal_transfer: s.isInternalTransfer,
          is_reversal_or_refund: s.isReversalOrRefund,
          is_duplicate: s.isDuplicate,
          duplicate_reason: s.duplicateReason,
          needs_manual_attention: s.needsManualAttention,
          ai_confidence: s.aiConfidence,
          ai_explanation: s.aiExplanation,
          user_explanation: s.userExplanation,
        }));
        const { data: dbRows, error: chunkErr } = await supabase
          .from('statement_import_items')
          .insert(chunk)
          .select('*');
        if (chunkErr) throw chunkErr;
        for (const r of dbRows || []) {
          insertedItems.push(mapDbItemToStaged(r));
        }
      }

      void supabase.from('statement_audit_logs').insert({
        user_id: effectiveUserId,
        import_id: impRow.id,
        action: 'uploaded_and_extracted',
        details: {
          fileName: file.name,
          bankName: parsed.bankName,
          mode,
          extractedCount: insertedItems.length,
          groupsCount: stagedGroups.length,
        },
      });

      setActiveImportId(impRow.id);
      setImportMeta({
        fileName: file.name,
        bankName: parsed.bankName,
        accountHolderName: parsed.accountHolderName,
        statementPeriod: parsed.statementPeriod,
        pageCount: parsed.pageCount,
        skippedOpeningBalanceCount: parsed.skippedOpeningBalanceCount,
      });
      setItems(insertedItems);
      setRecentImports((prev) => [impRow, ...prev.slice(0, 5)]);
      setPendingFile(null);
    } catch (err: any) {
      if (err instanceof StatementPasswordError) {
        setPendingFile(file);
        setNeedsPassword(true);
        setUploadError(err.message);
      } else {
        setUploadError(err?.message || 'Failed to parse bank statement.');
      }
    } finally {
      setParsing(false);
    }
  }

  function mapDbItemToStaged(r: any): StagedStatementItem {
    return {
      id: r.id,
      rowIndex: r.row_index,
      txDate: r.tx_date,
      description: r.description || '',
      reference: r.reference || '',
      counterparty: r.counterparty || '',
      groupKey: r.group_key || '',
      direction: r.direction,
      amount: Number(r.amount) || 0,
      runningBalance: r.running_balance != null ? Number(r.running_balance) : null,
      classificationStatus: r.classification_status,
      categoryId: r.category_id || null,
      categoryName: r.category_name || '',
      classificationType: r.classification_type || 'ordinary',
      pitBucket: (r.pit_bucket || '') as PitBucket,
      isInternalTransfer: Boolean(r.is_internal_transfer),
      isReversalOrRefund: Boolean(r.is_reversal_or_refund),
      isDuplicate: Boolean(r.is_duplicate),
      duplicateReason: r.duplicate_reason || '',
      needsManualAttention: Boolean(r.needs_manual_attention),
      aiConfidence: r.ai_confidence != null ? Number(r.ai_confidence) : null,
      aiExplanation: r.ai_explanation || '',
      userExplanation: r.user_explanation || '',
      postedTransactionId: r.posted_transaction_id || null,
    };
  }

  async function resumeImport(imp: any) {
    if (!effectiveUserId) return;
    setParsing(true);
    setFinalizeResult(null);
    try {
      const { data: rows, error } = await supabase
        .from('statement_import_items')
        .select('*')
        .eq('import_id', imp.id)
        .eq('user_id', effectiveUserId)
        .order('row_index', { ascending: true });
      if (error) throw error;
      setMode(imp.mode || 'financial_records');
      setModeConfirmed(true);
      setActiveImportId(imp.id);
      setImportMeta({
        fileName: imp.file_name,
        bankName: imp.bank_name || 'Bank Statement',
        accountHolderName: imp.account_holder_name || '',
        statementPeriod: imp.statement_period || '',
        pageCount: 1,
        skippedOpeningBalanceCount: 0,
      });
      setItems((rows || []).map(mapDbItemToStaged));
    } catch (err: any) {
      setUploadError(err?.message || 'Unable to load saved statement import.');
    } finally {
      setParsing(false);
    }
  }

  // Persist item updates to DB + local state
  async function applyClassificationToIds(
    targetIds: string[],
    update: {
      classificationStatus: StagedStatementItem['classificationStatus'];
      categoryId?: string | null;
      categoryName?: string;
      classificationType?: StagedStatementItem['classificationType'];
      pitBucket?: PitBucket;
      isInternalTransfer?: boolean;
      isReversalOrRefund?: boolean;
      userExplanation?: string;
    }
  ) {
    if (targetIds.length === 0) return;
    const idSet = new Set(targetIds);
    const matchedItems = items.filter((it) => idSet.has(it.id));
    const sampleCounterparty = matchedItems[0]?.counterparty || matchedItems[0]?.description || 'Transaction';
    const resolvedCatLabel =
      update.categoryName ||
      matchedItems[0]?.categoryName ||
      (update.isInternalTransfer ? 'Internal Transfer' : 'Classified');

    if (update.classificationStatus === 'confirmed') {
      showClassifyToast(
        `Classified "${sampleCounterparty}" (${targetIds.length} ${targetIds.length === 1 ? 'row' : 'rows'}) as ${resolvedCatLabel}`,
        'success',
        targetIds
      );
    } else if (update.classificationStatus === 'unclassified') {
      showClassifyToast(
        `Moved ${targetIds.length} ${targetIds.length === 1 ? 'row' : 'rows'} back to Unclassified`,
        'info'
      );
    } else if (update.classificationStatus === 'excluded') {
      showClassifyToast(
        `Excluded "${sampleCounterparty}" (${targetIds.length} ${targetIds.length === 1 ? 'row' : 'rows'})`,
        'info',
        targetIds
      );
    }

    setItems((prev) =>
      prev.map((it) =>
        idSet.has(it.id)
          ? {
              ...it,
              classificationStatus: update.classificationStatus,
              categoryId: update.categoryId !== undefined ? update.categoryId : it.categoryId,
              categoryName: update.categoryName !== undefined ? update.categoryName : it.categoryName,
              classificationType: update.classificationType ?? it.classificationType,
              pitBucket: update.pitBucket !== undefined ? update.pitBucket : it.pitBucket,
              isInternalTransfer:
                update.isInternalTransfer !== undefined
                  ? update.isInternalTransfer
                  : update.classificationType === 'transfer'
                  ? true
                  : it.isInternalTransfer,
              isReversalOrRefund:
                update.isReversalOrRefund !== undefined
                  ? update.isReversalOrRefund
                  : it.isReversalOrRefund,
              userExplanation: update.userExplanation !== undefined ? update.userExplanation : it.userExplanation,
              needsManualAttention: false,
            }
          : it
      )
    );

    // Persist in background
    const dbPatch: Record<string, any> = {
      classification_status: update.classificationStatus,
      needs_manual_attention: false,
      updated_at: new Date().toISOString(),
    };
    if (update.categoryId !== undefined) dbPatch.category_id = update.categoryId;
    if (update.categoryName !== undefined) dbPatch.category_name = update.categoryName;
    if (update.classificationType !== undefined) dbPatch.classification_type = update.classificationType;
    if (update.pitBucket !== undefined) dbPatch.pit_bucket = update.pitBucket;
    if (update.isInternalTransfer !== undefined) dbPatch.is_internal_transfer = update.isInternalTransfer;
    if (update.isReversalOrRefund !== undefined) dbPatch.is_reversal_or_refund = update.isReversalOrRefund;
    if (update.userExplanation !== undefined) dbPatch.user_explanation = update.userExplanation;

    await supabase.from('statement_import_items').update(dbPatch).in('id', targetIds);
  }

  // Reverse / undo classification and move items back to the Unclassified tab
  async function handleReverseClassification(targetIds: string[]) {
    await applyClassificationToIds(targetIds, {
      classificationStatus: 'unclassified',
      categoryId: null,
      categoryName: '',
      classificationType: 'ordinary',
      pitBucket: '',
      isInternalTransfer: false,
      isReversalOrRefund: false,
    });
  }

  // AI-Assisted Group Classification (Requirement #5)
  async function handleAskAiForGroup(group: TransactionGroup) {
    setLoadingAiKey(group.groupKey);
    try {
      const headers = await getAuthHeaders();
      const res = await fetch('/api/statement/classify', {
        method: 'POST',
        headers,
        body: JSON.stringify({
          mode,
          direction: group.direction,
          counterparty: group.counterparty,
          sampleDescriptions: group.items.slice(0, 5).map((i) => i.description),
          transactionCount: group.count,
          totalAmount: group.totalAmount,
          userExplanation: groupExplanations[group.groupKey] || '',
          categories: categories.map((c) => ({ id: c.id, name: c.name, type: c.type })),
        }),
      });
      const data = await res.json();
      if (res.ok && data.suggestion) {
        setGroupSuggestions((prev) => ({ ...prev, [group.groupKey]: data.suggestion }));
      } else {
        alert(data.error || 'AI suggestion unavailable right now.');
      }
    } catch (err: any) {
      alert(err?.message || 'Failed to get AI suggestion.');
    } finally {
      setLoadingAiKey(null);
    }
  }

  // AI Classification of Unknown Single Transaction (Requirement #7)
  async function handleAskAiForSingleTx(item: StagedStatementItem) {
    if (!unknownTxPrompt.trim()) return;
    setLoadingAiKey(item.id);
    try {
      const headers = await getAuthHeaders();
      const res = await fetch('/api/statement/classify', {
        method: 'POST',
        headers,
        body: JSON.stringify({
          mode,
          direction: item.direction,
          counterparty: item.counterparty,
          sampleDescriptions: [item.description],
          transactionCount: 1,
          totalAmount: item.amount,
          userExplanation: unknownTxPrompt.trim(),
          categories: categories.map((c) => ({ id: c.id, name: c.name, type: c.type })),
        }),
      });
      const data = await res.json();
      if (res.ok && data.suggestion) {
        setUnknownTxSuggestion(data.suggestion);
      }
    } finally {
      setLoadingAiKey(null);
    }
  }

  // Create custom category on the fly (Requirement #6)
  async function handleCreateCustomCategory(direction: 'in' | 'out', applyToIds: string[]) {
    if (!customCatName.trim() || !effectiveUserId) return;
    setCreatingCat(true);
    try {
      const catType = direction === 'in' ? 'income' : 'expense';
      const { data: created, error } = await supabase
        .from('categories')
        .insert({
          user_id: effectiveUserId,
          name: customCatName.trim(),
          type: catType,
          color: catType === 'income' ? '#10b981' : '#8b5cf6',
        })
        .select('*')
        .single();
      if (error) throw error;
      if (created) {
        setCategories((prev) => [...prev, created as Category]);
        await applyClassificationToIds(applyToIds, {
          classificationStatus: 'confirmed',
          categoryId: created.id,
          categoryName: created.name,
          classificationType: 'ordinary',
        });
        setCustomCatName('');
      }
    } catch (err: any) {
      alert('Failed to create category: ' + (err?.message || 'Unknown error'));
    } finally {
      setCreatingCat(false);
    }
  }

  // Confirm all pre-detected auto-suggestions in 1 click
  async function handleConfirmAllAutoSuggested() {
    const autoIds = items
      .filter((i) => i.classificationStatus === 'auto_suggested')
      .map((i) => i.id);
    if (autoIds.length === 0) return;
    await applyClassificationToIds(autoIds, { classificationStatus: 'confirmed' });
  }

  // Finalize Import via backend-gated idempotent endpoint
  async function handleFinalizeImport() {
    if (!activeImportId || !effectiveUserId) return;
    setFinalizing(true);
    try {
      const headers = await getAuthHeaders();
      const res = await fetch('/api/statement/finalize', {
        method: 'POST',
        headers,
        body: JSON.stringify({ importId: activeImportId }),
      });
      const data = await res.json();
      if (!res.ok) {
        alert(data.error || 'Failed to finalize statement import.');
        return;
      }
      setFinalizeResult(data);
      invalidateOnTransactionMutation(effectiveUserId);
      onFinalized?.();
    } catch (err: any) {
      alert(err?.message || 'Failed to finalize import.');
    } finally {
      setFinalizing(false);
    }
  }

  // ── ACCESS GATE UI ──
  if (access.loading) {
    return (
      <Card>
        <div style={{ padding: 32, textAlign: 'center', color: 'var(--text-muted)', fontSize: 13 }}>
          Verifying access to AI Bank Statement Engine...
        </div>
      </Card>
    );
  }

  if (!access.allowed) {
    return (
      <Card style={{ maxWidth: 680, margin: '0 auto', textAlign: 'center', padding: 36 }}>
        <div style={{
          width: 56, height: 56, borderRadius: 16, margin: '0 auto 16px',
          background: 'var(--accent-dim)', border: '1px solid var(--accent-border)',
          display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'var(--accent-light)',
        }}>
          <Lock size={26} />
        </div>
        <h2 style={{ fontSize: 20, fontWeight: 800, margin: '0 0 8px' }}>
          AI Bank Statement Processing &amp; Classification
        </h2>
        <p style={{ fontSize: 13.5, color: 'var(--text-secondary)', lineHeight: 1.65, maxWidth: 520, margin: '0 auto 20px' }}>
          {access.reason}
        </p>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: 12, textAlign: 'left', marginBottom: 24 }}>
          <div style={{ padding: 14, borderRadius: 12, background: 'var(--bg-elevated)', border: '1px solid var(--accent-border)' }}>
            <div style={{ fontSize: 12, fontWeight: 700, color: 'var(--accent-light)', marginBottom: 4 }}>ROVA Business Plan</div>
            <div style={{ fontSize: 18, fontWeight: 800, fontFamily: 'Space Grotesk, sans-serif' }}>₦15,000 / mo</div>
            <div style={{ fontSize: 12, color: 'var(--text-muted)', marginTop: 4 }}>
              Unlocks both Financial Records Mode and Personal Income Tax Mode (or ₦500/day).
            </div>
          </div>
          <div style={{ padding: 14, borderRadius: 12, background: 'var(--bg-elevated)', border: '1px solid var(--bg-border)' }}>
            <div style={{ fontSize: 12, fontWeight: 700, color: 'var(--text-primary)', marginBottom: 4 }}>Tax Filing Service</div>
            <div style={{ fontSize: 18, fontWeight: 800, fontFamily: 'Space Grotesk, sans-serif' }}>₦5,000 one-time</div>
            <div style={{ fontSize: 12, color: 'var(--text-muted)', marginTop: 4 }}>
              Unlocks Personal Income Tax Mode &amp; dedicated PIT Statement Ledger.
            </div>
          </div>
        </div>
        <Button variant="primary" onClick={() => navigate('/app/billing')}>
          Upgrade or Pay for Tax Filing
        </Button>
      </Card>
    );
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
      {/* Top Mode & Account Bar */}
      <Card>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 14 }}>
          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 4 }}>
              <Sparkles size={18} color="var(--accent-light)" />
              <h2 style={{ fontSize: 17, fontWeight: 800, margin: 0 }}>
                {surface === 'tax'
                  ? 'Tax Bank Statement & Financial Statement Classification (PIT / CIT)'
                  : 'AI Bank Statement Processing & Classification'}
              </h2>
            </div>
            <p style={{ fontSize: 12.5, color: 'var(--text-muted)', margin: 0 }}>
              {surface === 'banking'
                ? 'Upload a PDF or CSV bank statement to classify bank inflows & expenses and sync directly into your main RovaFlow books.'
                : 'Upload a PDF or CSV bank statement (including password-protected PDFs). ROVA groups repeated counterparties so you classify 100s of rows into tax & financial statements in minutes.'}
            </p>
          </div>

          {/* Locked Active Mode Badge (never flips mid-import) */}
          {modeConfirmed && !needsPitProfileChoice && !needsPitStateChoice && (
            <div style={{ display: 'inline-flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
              {surface === 'banking' ? (
                <button
                  type="button"
                  onClick={() => navigate('/app/tax/statement-ledger?tab=import')}
                  style={{
                    padding: '6px 11px',
                    borderRadius: 8,
                    fontSize: 12,
                    fontWeight: 600,
                    background: 'var(--bg-elevated)',
                    color: 'var(--accent-light)',
                    border: '1px solid var(--accent-border)',
                    cursor: 'pointer',
                  }}
                >
                  Filing PIT or CIT? Open Tax Statement Import →
                </button>
              ) : (
                <>
                  <span
                    style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: 6,
                      padding: '7px 13px',
                      borderRadius: 10,
                      fontSize: 12.5,
                      fontWeight: 700,
                      background: 'var(--accent-primary)',
                      color: '#ffffff',
                    }}
                  >
                    <Lock size={13} />
                    {activeModeBadgeLabel}
                  </span>
                  {!activeImportId && (access.canUseFinancialRecords || access.canUsePitMode) && (
                    <button
                      type="button"
                      onClick={resetModeSetup}
                      style={{
                        padding: '6px 10px',
                        borderRadius: 8,
                        fontSize: 12,
                        fontWeight: 600,
                        background: 'var(--bg-elevated)',
                        color: 'var(--text-secondary)',
                        border: '1px solid var(--bg-border)',
                        cursor: 'pointer',
                      }}
                    >
                      Change Setup
                    </button>
                  )}
                </>
              )}
            </div>
          )}
        </div>
      </Card>

      {/* ── STEP 0: GUIDED IMPORT & NIGERIAN TAX (PIT vs CIT) + STATE DETERMINATION ── */}
      {!activeImportId && (!modeConfirmed || needsPitProfileChoice || needsPitStateChoice) && (
        <Card>
          {setupStage === 'purpose' && (
            <>
              <div style={{ marginBottom: 14 }}>
                <h3 style={{ fontSize: 16, fontWeight: 800, margin: '0 0 6px' }}>
                  What are you importing this bank statement for?
                </h3>
                <p style={{ fontSize: 13, color: 'var(--text-muted)', margin: 0 }}>
                  Pick one option below — RovaFlow will guide you to the right mode (PIT, CIT, or Books) and stick to it.
                </p>
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))', gap: 14 }}>
                <button
                  type="button"
                  onClick={() => setSetupStage('business_check')}
                  style={{
                    textAlign: 'left',
                    padding: '18px 20px',
                    borderRadius: 14,
                    background: 'var(--bg-elevated)',
                    border: '1.5px solid var(--accent-border)',
                    cursor: 'pointer',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: 8,
                  }}
                >
                  <div style={{ fontSize: 14.5, fontWeight: 800, color: 'var(--text-primary)' }}>
                    File Taxes (Personal Income Tax or Company Tax)
                  </div>
                  <div style={{ fontSize: 12.5, color: 'var(--text-secondary)', lineHeight: 1.55 }}>
                    Not sure whether you should file <strong>PIT</strong> or <strong>CIT</strong>? Answer 2 quick questions about your business registration and we will set up the exact right tax workflow.
                  </div>
                  <div style={{ fontSize: 12, fontWeight: 700, color: 'var(--accent-light)', marginTop: 4 }}>
                    Start Tax Setup →
                  </div>
                </button>

                {access.canUseFinancialRecords && (
                  <button
                    type="button"
                    onClick={() => confirmAndStickSetup('financial_records', 'books', null)}
                    style={{
                      textAlign: 'left',
                      padding: '18px 20px',
                      borderRadius: 14,
                      background: 'var(--bg-elevated)',
                      border: '1.5px solid var(--bg-border)',
                      cursor: 'pointer',
                      display: 'flex',
                      flexDirection: 'column',
                      gap: 8,
                    }}
                  >
                    <div style={{ fontSize: 14.5, fontWeight: 800, color: 'var(--text-primary)' }}>
                      Add Bank Transactions to My RovaFlow Books
                    </div>
                    <div style={{ fontSize: 12.5, color: 'var(--text-secondary)', lineHeight: 1.55 }}>
                      Import your inflows &amp; expenses into your main RovaFlow ledger, Profit &amp; Loss, Balance Sheet, and Cash Flow without connecting a live bank feed.
                    </div>
                    <div style={{ fontSize: 12, fontWeight: 700, color: 'var(--accent-light)', marginTop: 4 }}>
                      Import into RovaFlow Books →
                    </div>
                  </button>
                )}
              </div>
            </>
          )}

          {setupStage === 'business_check' && (
            <>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10, marginBottom: 14, flexWrap: 'wrap' }}>
                <div>
                  <h3 style={{ fontSize: 16, fontWeight: 800, margin: '0 0 6px' }}>
                    Do you own a CAC-registered business, or are you filing as an individual?
                  </h3>
                  <p style={{ fontSize: 13, color: 'var(--text-muted)', margin: 0 }}>
                    This helps us determine whether Nigerian law requires Personal Income Tax (PIT) or Company Income Tax (CIT).
                  </p>
                </div>
                {surface !== 'tax' && (
                  <button
                    type="button"
                    onClick={() => setSetupStage('purpose')}
                    style={{
                      padding: '6px 10px',
                      borderRadius: 8,
                      fontSize: 12,
                      fontWeight: 600,
                      background: 'var(--bg-elevated)',
                      color: 'var(--text-secondary)',
                      border: '1px solid var(--bg-border)',
                      cursor: 'pointer',
                    }}
                  >
                    ← Back
                  </button>
                )}
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))', gap: 14 }}>
                <button
                  type="button"
                  onClick={() => setSetupStage('cac_type')}
                  style={{
                    textAlign: 'left',
                    padding: '18px 20px',
                    borderRadius: 14,
                    background: 'var(--bg-elevated)',
                    border: '1.5px solid var(--bg-border)',
                    cursor: 'pointer',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: 8,
                  }}
                >
                  <div style={{ fontSize: 14.5, fontWeight: 800, color: 'var(--text-primary)' }}>
                    Yes — I own a CAC-registered business
                  </div>
                  <div style={{ fontSize: 12.5, color: 'var(--text-secondary)', lineHeight: 1.55 }}>
                    Next we&apos;ll check if it&apos;s a <strong>Business Name (BN)</strong> or a <strong>Limited Liability Company (RC / Ltd)</strong> so we assign PIT or CIT accurately.
                  </div>
                  <div style={{ fontSize: 12, fontWeight: 700, color: 'var(--accent-light)', marginTop: 4 }}>
                    Continue →
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() => setSetupStage('pit_profile')}
                  style={{
                    textAlign: 'left',
                    padding: '18px 20px',
                    borderRadius: 14,
                    background: 'var(--bg-elevated)',
                    border: '1.5px solid var(--bg-border)',
                    cursor: 'pointer',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: 8,
                  }}
                >
                  <div style={{ fontSize: 14.5, fontWeight: 800, color: 'var(--text-primary)' }}>
                    No — Individual / Salary Earner / Unregistered Business
                  </div>
                  <div style={{ fontSize: 12.5, color: 'var(--text-secondary)', lineHeight: 1.55 }}>
                    Individuals, salary earners, freelancers, and unregistered businesses file <strong>Personal Income Tax (PIT)</strong> with their State IRS.
                  </div>
                  <div style={{ fontSize: 12, fontWeight: 700, color: 'var(--accent-light)', marginTop: 4 }}>
                    Set up Personal Income Tax (PIT) →
                  </div>
                </button>
              </div>
            </>
          )}

          {setupStage === 'cac_type' && (
            <>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10, marginBottom: 14, flexWrap: 'wrap' }}>
                <div>
                  <h3 style={{ fontSize: 16, fontWeight: 800, margin: '0 0 6px' }}>
                    How is your business registered with CAC?
                  </h3>
                  <p style={{ fontSize: 13, color: 'var(--text-muted)', margin: 0 }}>
                    In Nigeria, your CAC registration type determines whether you file PIT (State IRS) or CIT (FIRS / NRS).
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setSetupStage('business_check')}
                  style={{
                    padding: '6px 10px',
                    borderRadius: 8,
                    fontSize: 12,
                    fontWeight: 600,
                    background: 'var(--bg-elevated)',
                    color: 'var(--text-secondary)',
                    border: '1px solid var(--bg-border)',
                    cursor: 'pointer',
                  }}
                >
                  ← Back
                </button>
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))', gap: 14 }}>
                <button
                  type="button"
                  disabled={!access.canUseFinancialRecords}
                  onClick={() => confirmAndStickSetup('financial_records', 'cit', null, filingState || 'Federal (FIRS)')}
                  style={{
                    textAlign: 'left',
                    padding: '18px 20px',
                    borderRadius: 14,
                    background: 'var(--bg-elevated)',
                    border: '1.5px solid var(--accent-border)',
                    cursor: access.canUseFinancialRecords ? 'pointer' : 'not-allowed',
                    opacity: access.canUseFinancialRecords ? 1 : 0.55,
                    display: 'flex',
                    flexDirection: 'column',
                    gap: 8,
                  }}
                >
                  <div style={{ fontSize: 14.5, fontWeight: 800, color: 'var(--text-primary)' }}>
                    Limited Liability Company (RC Number — Ltd / PLC)
                  </div>
                  <div style={{ fontSize: 12.5, color: 'var(--text-secondary)', lineHeight: 1.55 }}>
                    Files <strong>Company Income Tax (CIT)</strong> with FIRS / NRS. We&apos;ll classify your statement into your company ledger &amp; financial statements for CIT filing.
                  </div>
                  <div style={{ fontSize: 12, fontWeight: 700, color: 'var(--accent-light)', marginTop: 4 }}>
                    Use Company Tax (CIT) Mode →
                  </div>
                </button>

                <button
                  type="button"
                  disabled={!access.canUsePitMode}
                  onClick={() => {
                    setPendingSetup({ mode: 'pit', goal: 'pit', pitProfile: 'business_owner' });
                    setSetupStage('state_pick');
                  }}
                  style={{
                    textAlign: 'left',
                    padding: '18px 20px',
                    borderRadius: 14,
                    background: 'var(--bg-elevated)',
                    border: '1.5px solid var(--bg-border)',
                    cursor: access.canUsePitMode ? 'pointer' : 'not-allowed',
                    opacity: access.canUsePitMode ? 1 : 0.55,
                    display: 'flex',
                    flexDirection: 'column',
                    gap: 8,
                  }}
                >
                  <div style={{ fontSize: 14.5, fontWeight: 800, color: 'var(--text-primary)' }}>
                    Business Name / Enterprise (BN Number — Sole Proprietor)
                  </div>
                  <div style={{ fontSize: 12.5, color: 'var(--text-secondary)', lineHeight: 1.55 }}>
                    In Nigeria, a CAC Business Name files <strong>Personal Income Tax (PIT)</strong> — not CIT. We&apos;ll open PIT Mode with both Money In &amp; allowable business expenses enabled.
                  </div>
                  <div style={{ fontSize: 12, fontWeight: 700, color: 'var(--accent-light)', marginTop: 4 }}>
                    Use PIT Mode (Business Owner) →
                  </div>
                </button>
              </div>
            </>
          )}

          {setupStage === 'pit_profile' && (
            <>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10, marginBottom: 14, flexWrap: 'wrap' }}>
                <div>
                  <h3 style={{ fontSize: 16, fontWeight: 800, margin: '0 0 6px' }}>
                    For Personal Income Tax (PIT): are you purely a salary earner, a business owner, or both?
                  </h3>
                  <p style={{ fontSize: 13, color: 'var(--text-muted)', margin: 0 }}>
                    This tailors your categories and hides Money Out if you are purely a salary earner.
                  </p>
                </div>
                {access.canUseFinancialRecords && (
                  <button
                    type="button"
                    onClick={() => setSetupStage('business_check')}
                    style={{
                      padding: '6px 10px',
                      borderRadius: 8,
                      fontSize: 12,
                      fontWeight: 600,
                      background: 'var(--bg-elevated)',
                      color: 'var(--text-secondary)',
                      border: '1px solid var(--bg-border)',
                      cursor: 'pointer',
                    }}
                  >
                    ← Back
                  </button>
                )}
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: 12 }}>
                <button
                  type="button"
                  onClick={() => {
                    setPendingSetup({ mode: 'pit', goal: 'pit', pitProfile: 'salary_only' });
                    setSetupStage('state_pick');
                  }}
                  style={{
                    textAlign: 'left',
                    padding: '16px 18px',
                    borderRadius: 14,
                    background: 'var(--bg-elevated)',
                    border: '1.5px solid var(--bg-border)',
                    cursor: 'pointer',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: 6,
                  }}
                >
                  <div style={{ fontSize: 14, fontWeight: 800, color: 'var(--text-primary)' }}>
                    Purely a Salary Earner
                  </div>
                  <div style={{ fontSize: 12.5, color: 'var(--text-secondary)', lineHeight: 1.5 }}>
                    Classify <strong>Money In only</strong>. Everyday Money Out spending and business/inventory categories are hidden.
                  </div>
                  <div style={{ fontSize: 12, fontWeight: 700, color: 'var(--accent-light)', marginTop: 4 }}>
                    Select Salary Earner →
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setPendingSetup({ mode: 'pit', goal: 'pit', pitProfile: 'business_owner' });
                    setSetupStage('state_pick');
                  }}
                  style={{
                    textAlign: 'left',
                    padding: '16px 18px',
                    borderRadius: 14,
                    background: 'var(--bg-elevated)',
                    border: '1.5px solid var(--bg-border)',
                    cursor: 'pointer',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: 6,
                  }}
                >
                  <div style={{ fontSize: 14, fontWeight: 800, color: 'var(--text-primary)' }}>
                    Business Owner / Freelancer
                  </div>
                  <div style={{ fontSize: 12.5, color: 'var(--text-secondary)', lineHeight: 1.5 }}>
                    Classify <strong>both Money In &amp; Money Out</strong> so allowable business expenses reduce your taxable profit.
                  </div>
                  <div style={{ fontSize: 12, fontWeight: 700, color: 'var(--accent-light)', marginTop: 4 }}>
                    Select Business Owner →
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setPendingSetup({ mode: 'pit', goal: 'pit', pitProfile: 'both' });
                    setSetupStage('state_pick');
                  }}
                  style={{
                    textAlign: 'left',
                    padding: '16px 18px',
                    borderRadius: 14,
                    background: 'var(--bg-elevated)',
                    border: '1.5px solid var(--bg-border)',
                    cursor: 'pointer',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: 6,
                  }}
                >
                  <div style={{ fontSize: 14, fontWeight: 800, color: 'var(--text-primary)' }}>
                    Both (Salary + Business)
                  </div>
                  <div style={{ fontSize: 12.5, color: 'var(--text-secondary)', lineHeight: 1.5 }}>
                    Separate salary from business inflows and classify allowable business expenses &amp; tax reliefs on Money Out.
                  </div>
                  <div style={{ fontSize: 12, fontWeight: 700, color: 'var(--accent-light)', marginTop: 4 }}>
                    Select Both →
                  </div>
                </button>
              </div>
            </>
          )}

          {setupStage === 'state_pick' && (
            <>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10, marginBottom: 14, flexWrap: 'wrap' }}>
                <div>
                  <h3 style={{ fontSize: 16, fontWeight: 800, margin: '0 0 6px' }}>
                    Which State do you file your Personal Income Tax (PIT) in?
                  </h3>
                  <p style={{ fontSize: 13, color: 'var(--text-muted)', margin: 0 }}>
                    Pick your state of residence before classifying so ROVA prepares the exact step-by-step State IRS filing guide once you finish.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setSetupStage('pit_profile')}
                  style={{
                    padding: '6px 10px',
                    borderRadius: 8,
                    fontSize: 12,
                    fontWeight: 600,
                    background: 'var(--bg-elevated)',
                    color: 'var(--text-secondary)',
                    border: '1px solid var(--bg-border)',
                    cursor: 'pointer',
                  }}
                >
                  ← Back
                </button>
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(210px, 1fr))', gap: 12, marginBottom: 16 }}>
                {PIT_JURISDICTION_LIST.map((j) => (
                  <button
                    key={j.stateCode}
                    type="button"
                    onClick={() =>
                      confirmAndStickSetup(
                        pendingSetup?.mode || 'pit',
                        pendingSetup?.goal || 'pit',
                        pendingSetup?.pitProfile || pitIncomeProfile || 'business_owner',
                        j.stateCode
                      )
                    }
                    style={{
                      textAlign: 'left',
                      padding: '15px 17px',
                      borderRadius: 14,
                      background: 'var(--bg-elevated)',
                      border: '1.5px solid var(--accent-border)',
                      cursor: 'pointer',
                      display: 'flex',
                      flexDirection: 'column',
                      gap: 5,
                    }}
                  >
                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
                      <strong style={{ fontSize: 14, color: 'var(--text-primary)' }}>{j.stateLabel}</strong>
                      <span style={{ fontSize: 11, fontWeight: 800, color: 'var(--accent-light)' }}>{j.authorityCode}</span>
                    </div>
                    <div style={{ fontSize: 12, color: 'var(--text-muted)', lineHeight: 1.45 }}>
                      {j.portalName} · {j.individualTaxIdRequirement.idName}
                    </div>
                  </button>
                ))}
              </div>

              <div
                style={{
                  padding: '14px 16px',
                  borderRadius: 12,
                  background: 'var(--bg-elevated)',
                  border: '1px solid var(--bg-border)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  flexWrap: 'wrap',
                  gap: 10,
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: 10, flex: '1 1 240px' }}>
                  <Landmark size={16} color="var(--accent-light)" />
                  <span style={{ fontSize: 12.5, fontWeight: 600, color: 'var(--text-secondary)' }}>
                    Another Nigerian State:
                  </span>
                  <select
                    value={otherStateChoice}
                    onChange={(e) => setOtherStateChoice(e.target.value)}
                    style={{
                      padding: '8px 10px',
                      borderRadius: 8,
                      border: '1px solid var(--bg-border)',
                      background: 'var(--bg-card)',
                      color: 'var(--text-primary)',
                      fontSize: 13,
                    }}
                  >
                    {NIGERIAN_STATES.filter(
                      (st) => !['Lagos', 'FCT Abuja', 'Kano', 'Rivers'].includes(st)
                    ).map((st) => (
                      <option key={st} value={st}>
                        {st}
                      </option>
                    ))}
                  </select>
                </div>
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={() =>
                    confirmAndStickSetup(
                      pendingSetup?.mode || 'pit',
                      pendingSetup?.goal || 'pit',
                      pendingSetup?.pitProfile || pitIncomeProfile || 'business_owner',
                      otherStateChoice
                    )
                  }
                >
                  Use {otherStateChoice} State IRS →
                </Button>
              </div>
            </>
          )}
        </Card>
      )}

      {/* ── STEP 1: UPLOAD VIEW (when no active import is loaded and mode + PIT profile + state are confirmed) ── */}
      {!activeImportId && modeConfirmed && !needsPitProfileChoice && !needsPitStateChoice && (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))', gap: 16 }}>
          <Card>
            <h3 style={{ fontSize: 15, fontWeight: 700, margin: '0 0 12px' }}>Upload Bank Statement (PDF or CSV)</h3>

            {mode === 'financial_records' && accounts.length > 0 && (
              <div style={{ marginBottom: 14 }}>
                <label style={{ display: 'block', fontSize: 12, fontWeight: 600, color: 'var(--text-secondary)', marginBottom: 6 }}>
                  Target Bank Account (for reconciliation)
                </label>
                <select
                  value={selectedAccountId}
                  onChange={(e) => setSelectedAccountId(e.target.value)}
                  style={{
                    width: '100%', padding: '9px 12px', borderRadius: 9,
                    background: 'var(--bg-elevated)', border: '1px solid var(--bg-border)',
                    color: 'var(--text-primary)', fontSize: 13,
                  }}
                >
                  <option value="">No specific account (general ledger)</option>
                  {accounts.map((a) => (
                    <option key={a.id} value={a.id}>{a.name}</option>
                  ))}
                </select>
              </div>
            )}

            <label
              style={{
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                justifyContent: 'center',
                gap: 10,
                padding: '32px 20px',
                borderRadius: 12,
                border: '2px dashed var(--accent-border)',
                background: 'var(--bg-elevated)',
                cursor: parsing ? 'wait' : 'pointer',
                textAlign: 'center',
              }}
            >
              <Upload size={28} color="var(--accent-light)" />
              <div style={{ fontSize: 14, fontWeight: 700, color: 'var(--text-primary)' }}>
                {parsing ? 'Extracting & grouping transactions...' : 'Click to upload PDF or CSV statement'}
              </div>
              <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>
                Supports PalmPay, OPay, Moniepoint, GTBank, Access, Zenith, UBA, First Bank &amp; Kuda (up to 20 MB)
              </div>
              <input
                type="file"
                accept=".pdf,.csv,application/pdf,text/csv"
                disabled={parsing}
                style={{ display: 'none' }}
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  if (f) void processFile(f);
                  e.target.value = '';
                }}
              />
            </label>

            {/* Password-Protected PDF Unlock Prompt (Password is NEVER stored) */}
            {needsPassword && pendingFile && (
              <div style={{ marginTop: 14, padding: 14, borderRadius: 10, background: 'rgba(168,85,247,0.08)', border: '1px solid var(--accent-border)' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 13, fontWeight: 700, marginBottom: 8 }}>
                  <Lock size={15} color="var(--accent-light)" /> Unlock Password-Protected PDF ({pendingFile.name})
                </div>
                <div style={{ display: 'flex', gap: 8, alignItems: 'flex-end', flexWrap: 'wrap' }}>
                  <div style={{ flex: 1, minWidth: 180 }}>
                    <Input
                      type="password"
                      value={pdfPassword}
                      onChange={(e) => setPdfPassword(e.target.value)}
                      placeholder="Enter PDF password (not saved)"
                    />
                  </div>
                  <Button
                    variant="primary"
                    loading={parsing}
                    onClick={() => void processFile(pendingFile, pdfPassword)}
                  >
                    Unlock &amp; Extract
                  </Button>
                </div>
              </div>
            )}

            {uploadError && (
              <div style={{ marginTop: 12, padding: 12, borderRadius: 9, background: 'var(--error-dim)', border: '1px solid rgba(239,68,68,0.3)', color: 'var(--error)', fontSize: 12.5, display: 'flex', gap: 8, alignItems: 'flex-start' }}>
                <AlertTriangle size={15} style={{ flexShrink: 0, marginTop: 2 }} />
                <span>{uploadError}</span>
              </div>
            )}

            <div style={{ marginTop: 14, padding: 12, borderRadius: 10, background: 'var(--bg-elevated)', border: '1px solid var(--bg-border)', fontSize: 12, color: 'var(--text-secondary)', lineHeight: 1.55 }}>
              <strong>PalmPay &amp; OPay tip:</strong> Download your PDF or CSV account statement directly from the PalmPay or OPay app (Me → Statements) and upload it here. Internal wallet moves (CashBox, Spend &amp; Save, OWealth) and own-name transfers are automatically pre-tagged so they never inflate your profit or tax.
            </div>
          </Card>

          {/* Recent / Resumable Statement Imports */}
          <Card>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 12 }}>
              <h3 style={{ fontSize: 15, fontWeight: 700, margin: 0 }}>Recent Statement Imports</h3>
              {mode === 'pit' && (
                <Button variant="secondary" size="sm" onClick={() => navigate('/app/tax/statement-ledger')}>
                  Open PIT Ledger →
                </Button>
              )}
            </div>
            {recentImports.length === 0 ? (
              <div style={{ textAlign: 'center', padding: '36px 16px', color: 'var(--text-muted)', fontSize: 13 }}>
                <FolderOpen size={28} style={{ margin: '0 auto 8px', opacity: 0.45 }} />
                No statement imports yet. Upload a PDF or CSV on the left to begin.
              </div>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                {recentImports.map((imp) => (
                  <div
                    key={imp.id}
                    style={{
                      padding: '11px 13px',
                      borderRadius: 10,
                      background: 'var(--bg-elevated)',
                      border: '1px solid var(--bg-border)',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      gap: 10,
                      flexWrap: 'wrap',
                    }}
                  >
                    <div style={{ minWidth: 0 }}>
                      <div style={{ fontSize: 13.5, fontWeight: 700, color: 'var(--text-primary)' }}>
                        {imp.bank_name || 'Bank'} · {imp.file_name}
                      </div>
                      <div style={{ fontSize: 11.5, color: 'var(--text-muted)', marginTop: 2 }}>
                        {imp.total_extracted} txns · {imp.mode === 'pit' ? 'PIT Mode' : 'Financial Records'} · {formatDate(imp.created_at)}
                      </div>
                    </div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                      <Badge variant={imp.status === 'finalized' ? 'success' : 'warning'}>
                        {imp.status}
                      </Badge>
                      <Button variant="secondary" size="sm" onClick={() => void resumeImport(imp)}>
                        {imp.status === 'finalized' ? 'Review' : 'Resume'}
                      </Button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </Card>
        </div>
      )}

      {/* ── STEP 2: PROCESSING DASHBOARD & AI GROUP CLASSIFICATION WORKSPACE ── */}
      {activeImportId && importMeta && (
        <>
          {/* Statement Metadata + Processing Dashboard Counters */}
          <Card>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: 12, marginBottom: 16 }}>
              <div>
                <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                  <FileText size={16} color="var(--accent-light)" />
                  <span style={{ fontSize: 15, fontWeight: 800 }}>
                    {importMeta.bankName} — {importMeta.fileName}
                  </span>
                  <Badge variant="purple">
                    {mode === 'pit' ? 'Personal Income Tax Mode' : 'Financial Records Mode'}
                  </Badge>
                </div>
                <div style={{ fontSize: 12, color: 'var(--text-muted)', marginTop: 4 }}>
                  {importMeta.accountHolderName ? `Account Holder: ${importMeta.accountHolderName} · ` : ''}
                  {importMeta.statementPeriod ? `Period: ${importMeta.statementPeriod} · ` : ''}
                  {importMeta.pageCount} page{importMeta.pageCount === 1 ? '' : 's'}
                  {importMeta.skippedOpeningBalanceCount > 0
                    ? ` · ${importMeta.skippedOpeningBalanceCount} opening/summary row(s) safely ignored`
                    : ''}
                </div>
              </div>

              <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                {items.some((i) => i.classificationStatus === 'auto_suggested') && (
                  <Button variant="secondary" size="sm" icon={<CheckCircle2 size={13} />} onClick={handleConfirmAllAutoSuggested}>
                    Confirm All Pre-Tagged ({items.filter((i) => i.classificationStatus === 'auto_suggested').length})
                  </Button>
                )}
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={() => {
                    setActiveImportId(null);
                    setItems([]);
                    setFinalizeResult(null);
                    setSelectedItemIds(new Set());
                  }}
                >
                  Upload Another
                </Button>
                <Button
                  variant="primary"
                  size="sm"
                  loading={finalizing}
                  disabled={stats.classified === 0}
                  onClick={handleFinalizeImport}
                >
                  {mode === 'pit' ? 'Finalize to PIT Tax Ledger' : `Finalize & Post (${stats.classified})`}
                </Button>
              </div>
            </div>

            {/* 5 Processing Dashboard Counters (Requirement #9) */}
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(140px, 1fr))', gap: 10 }}>
              {[
                { label: 'Extracted', value: stats.totalExtracted, color: 'var(--text-primary)' },
                { label: 'Counterparty Groups', value: stats.totalGroups, color: 'var(--accent-light)' },
                { label: 'Classified', value: stats.classified, color: 'var(--success)' },
                { label: 'Awaiting Review', value: stats.awaitingReview, color: '#f59e0b' },
                { label: 'Manual Attention', value: stats.manualAttention, color: 'var(--error)' },
              ].map((m) => (
                <div key={m.label} style={{ padding: '10px 12px', borderRadius: 10, background: 'var(--bg-elevated)', border: '1px solid var(--bg-border)' }}>
                  <div style={{ fontSize: 10.5, textTransform: 'uppercase', fontWeight: 600, color: 'var(--text-muted)' }}>{m.label}</div>
                  <div style={{ fontSize: 20, fontWeight: 800, fontFamily: 'Space Grotesk, sans-serif', color: m.color, marginTop: 2 }}>{m.value}</div>
                </div>
              ))}
            </div>

            {/* Finalization Success + Classified Statements + State Filing Guidance */}
            {finalizeResult && (
              <div style={{ marginTop: 14, display: 'flex', flexDirection: 'column', gap: 14 }}>
                <div style={{ padding: 14, borderRadius: 12, background: 'rgba(16,185,129,0.12)', border: '1px solid rgba(16,185,129,0.35)', display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 12 }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 10, fontSize: 13, color: 'var(--text-primary)' }}>
                    <ShieldCheck size={18} color="#10b981" />
                    {finalizeResult.mode === 'pit' ? (
                      <span>
                        <strong>Finalized to PIT Statement Ledger!</strong> Taxable Income:{' '}
                        <strong>{formatCurrency(finalizeResult.pitSummary?.totalTaxableIncome ?? statementAllocation.pit.totalAssessableIncome)}</strong> · Net Taxable:{' '}
                        <strong>{formatCurrency(finalizeResult.pitSummary?.netTaxableIncome ?? statementAllocation.pit.netTaxableIncome)}</strong> · Non-Taxable Excluded:{' '}
                        <strong>{formatCurrency(finalizeResult.pitSummary?.totalNonTaxableReceipts ?? statementAllocation.pit.totalNonTaxableReceipts)}</strong>
                      </span>
                    ) : (
                      <span>
                        <strong>Import Finalized &amp; Allocated to Statements!</strong> {finalizeResult.inserted || 0} posted, {finalizeResult.updated || 0} updated, {finalizeResult.skippedDuplicates || 0} duplicates skipped.
                      </span>
                    )}
                  </div>
                  {finalizeResult.mode === 'pit' ? (
                    <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                      <Button
                        variant="primary"
                        size="sm"
                        icon={<ArrowRight size={13} />}
                        onClick={() => {
                          try {
                            sessionStorage.setItem(
                              'rova_pit_statement_handoff',
                              JSON.stringify({
                                totalTaxableIncome: finalizeResult.pitSummary?.totalTaxableIncome ?? statementAllocation.pit.totalAssessableIncome,
                                totalNonTaxableReceipts: finalizeResult.pitSummary?.totalNonTaxableReceipts ?? statementAllocation.pit.totalNonTaxableReceipts,
                                businessExpenses: finalizeResult.pitSummary?.business_expense ?? statementAllocation.pit.businessExpenses,
                                taxReliefs: finalizeResult.pitSummary?.tax_relief ?? statementAllocation.pit.taxReliefs,
                                pitIncomeProfile,
                                filingState,
                                savedAt: Date.now(),
                              })
                            );
                          } catch {
                            // ignore storage errors
                          }
                          const stateParam = resolvedPitJurisdiction ? `?state=${resolvedPitJurisdiction.stateCode}` : '';
                          navigate(`/app/tax/pit/new${stateParam}`);
                        }}
                      >
                        Continue to PIT Self-Assessment
                      </Button>
                      <Button variant="secondary" size="sm" icon={<ArrowRight size={13} />} onClick={() => navigate('/app/tax/statement-ledger')}>
                        Open PIT Statement Ledger
                      </Button>
                    </div>
                  ) : (
                    <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                      {taxGoal === 'cit' && (
                        <Button variant="primary" size="sm" icon={<ArrowRight size={13} />} onClick={() => navigate('/app/tax/cit/new')}>
                          Continue to CIT Self-Assessment
                        </Button>
                      )}
                      <Button variant="secondary" size="sm" icon={<ArrowRight size={13} />} onClick={() => navigate('/app/reports')}>
                        View P&amp;L, Balance Sheet &amp; Cash Flow
                      </Button>
                      <Button variant={taxGoal === 'cit' ? 'secondary' : 'primary'} size="sm" icon={<ArrowRight size={13} />} onClick={() => navigate('/app/transactions')}>
                        View in Transactions
                      </Button>
                    </div>
                  )}
                </div>

                {/* ── Classified Into Respective Statements ── */}
                <div style={{ padding: 16, borderRadius: 12, background: 'var(--bg-elevated)', border: '1px solid var(--bg-border)' }}>
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 8, marginBottom: 12 }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                      <ClipboardList size={16} color="var(--accent-light)" />
                      <strong style={{ fontSize: 13.5, color: 'var(--text-primary)' }}>
                        Classified Into Your Respective Statements
                      </strong>
                    </div>
                    <span style={{ fontSize: 11.5, color: 'var(--text-muted)' }}>
                      {finalizeResult.mode === 'pit'
                        ? 'Grouped for Personal Income Tax (Form A / Direct Assessment)'
                        : 'Allocated across Income Statement (P&L), Balance Sheet & Cash Flow'}
                    </span>
                  </div>

                  {finalizeResult.mode === 'pit' ? (
                    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))', gap: 12 }}>
                      <div style={{ padding: 13, borderRadius: 10, background: 'var(--bg-card)', border: '1px solid var(--bg-border)' }}>
                        <div style={{ fontSize: 11, fontWeight: 700, textTransform: 'uppercase', color: '#10b981', marginBottom: 8 }}>
                          1. Taxable Income Statement
                        </div>
                        <div style={{ display: 'flex', flexDirection: 'column', gap: 5, fontSize: 12.5 }}>
                          <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                            <span style={{ color: 'var(--text-secondary)' }}>Employment / Salary</span>
                            <strong>{formatCurrency(finalizeResult.pitSummary?.employment_income ?? statementAllocation.pit.employmentIncome)}</strong>
                          </div>
                          <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                            <span style={{ color: 'var(--text-secondary)' }}>Business / Freelance</span>
                            <strong>{formatCurrency(finalizeResult.pitSummary?.business_income ?? statementAllocation.pit.businessIncome)}</strong>
                          </div>
                          <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                            <span style={{ color: 'var(--text-secondary)' }}>Other Taxable Income</span>
                            <strong>{formatCurrency(finalizeResult.pitSummary?.other_taxable_income ?? statementAllocation.pit.otherTaxableIncome)}</strong>
                          </div>
                          <div style={{ borderTop: '1px solid var(--bg-border)', paddingTop: 6, marginTop: 4, display: 'flex', justifyContent: 'space-between', fontWeight: 800 }}>
                            <span>Total Assessable Income</span>
                            <span style={{ color: '#10b981' }}>{formatCurrency(finalizeResult.pitSummary?.totalTaxableIncome ?? statementAllocation.pit.totalAssessableIncome)}</span>
                          </div>
                        </div>
                      </div>

                      <div style={{ padding: 13, borderRadius: 10, background: 'var(--bg-card)', border: '1px solid var(--bg-border)' }}>
                        <div style={{ fontSize: 11, fontWeight: 700, textTransform: 'uppercase', color: 'var(--accent-light)', marginBottom: 8 }}>
                          2. Allowable Deductions &amp; Reliefs
                        </div>
                        <div style={{ display: 'flex', flexDirection: 'column', gap: 5, fontSize: 12.5 }}>
                          <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                            <span style={{ color: 'var(--text-secondary)' }}>Allowable Business Expenses</span>
                            <strong>{formatCurrency(finalizeResult.pitSummary?.business_expense ?? statementAllocation.pit.businessExpenses)}</strong>
                          </div>
                          <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                            <span style={{ color: 'var(--text-secondary)' }}>Tax Reliefs (Rent, Pension, NHF)</span>
                            <strong>{formatCurrency(finalizeResult.pitSummary?.tax_relief ?? statementAllocation.pit.taxReliefs)}</strong>
                          </div>
                          <div style={{ borderTop: '1px solid var(--bg-border)', paddingTop: 6, marginTop: 4, display: 'flex', justifyContent: 'space-between', fontWeight: 800 }}>
                            <span>Net Chargeable Income</span>
                            <span style={{ color: 'var(--accent-light)' }}>{formatCurrency(finalizeResult.pitSummary?.netTaxableIncome ?? statementAllocation.pit.netTaxableIncome)}</span>
                          </div>
                        </div>
                      </div>

                      <div style={{ padding: 13, borderRadius: 10, background: 'var(--bg-card)', border: '1px solid var(--bg-border)' }}>
                        <div style={{ fontSize: 11, fontWeight: 700, textTransform: 'uppercase', color: '#60a5fa', marginBottom: 8 }}>
                          3. Non-Taxable &amp; Excluded Statement
                        </div>
                        <div style={{ display: 'flex', flexDirection: 'column', gap: 5, fontSize: 12.5 }}>
                          <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                            <span style={{ color: 'var(--text-secondary)' }}>Loans Received / Repaid</span>
                            <strong>{formatCurrency(finalizeResult.pitSummary?.loan ?? statementAllocation.pit.loans)}</strong>
                          </div>
                          <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                            <span style={{ color: 'var(--text-secondary)' }}>Personal Transfers &amp; Gifts</span>
                            <strong>{formatCurrency(finalizeResult.pitSummary?.personal_transfer ?? statementAllocation.pit.personalTransfers)}</strong>
                          </div>
                          <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                            <span style={{ color: 'var(--text-secondary)' }}>Capital / Refunds / Non-Deductible</span>
                            <strong>
                              {formatCurrency(
                                (finalizeResult.pitSummary?.capital_contribution ?? statementAllocation.pit.capitalContributions) +
                                (finalizeResult.pitSummary?.refund_non_income ?? statementAllocation.pit.refunds) +
                                (finalizeResult.pitSummary?.expense_excluded ?? statementAllocation.pit.excludedPersonalExpenses)
                              )}
                            </strong>
                          </div>
                        </div>
                      </div>
                    </div>
                  ) : (
                    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))', gap: 12 }}>
                      <div style={{ padding: 13, borderRadius: 10, background: 'var(--bg-card)', border: '1px solid var(--bg-border)' }}>
                        <div style={{ fontSize: 11, fontWeight: 700, textTransform: 'uppercase', color: '#10b981', marginBottom: 8 }}>
                          1. Income Statement (Profit &amp; Loss)
                        </div>
                        <div style={{ display: 'flex', flexDirection: 'column', gap: 5, fontSize: 12.5 }}>
                          <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                            <span style={{ color: 'var(--text-secondary)' }}>Operating Revenue</span>
                            <strong>{formatCurrency(statementAllocation.books.operatingRevenue)}</strong>
                          </div>
                          <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                            <span style={{ color: 'var(--text-secondary)' }}>Operating Expenses</span>
                            <strong>{formatCurrency(statementAllocation.books.operatingExpenses)}</strong>
                          </div>
                          <div style={{ borderTop: '1px solid var(--bg-border)', paddingTop: 6, marginTop: 4, display: 'flex', justifyContent: 'space-between', fontWeight: 800 }}>
                            <span>Net Operating Profit</span>
                            <span style={{ color: statementAllocation.books.netProfit >= 0 ? '#10b981' : '#ef4444' }}>
                              {formatCurrency(statementAllocation.books.netProfit)}
                            </span>
                          </div>
                        </div>
                      </div>

                      <div style={{ padding: 13, borderRadius: 10, background: 'var(--bg-card)', border: '1px solid var(--bg-border)' }}>
                        <div style={{ fontSize: 11, fontWeight: 700, textTransform: 'uppercase', color: 'var(--accent-light)', marginBottom: 8 }}>
                          2. Balance Sheet Items (SFP)
                        </div>
                        <div style={{ display: 'flex', flexDirection: 'column', gap: 5, fontSize: 12.5 }}>
                          <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                            <span style={{ color: 'var(--text-secondary)' }}>Fixed Assets Acquired</span>
                            <strong>{formatCurrency(statementAllocation.books.fixedAssetAdditions)}</strong>
                          </div>
                          <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                            <span style={{ color: 'var(--text-secondary)' }}>Loans (In / Repaid)</span>
                            <strong>{formatCurrency(statementAllocation.books.loansIn + statementAllocation.books.loansOut)}</strong>
                          </div>
                          <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                            <span style={{ color: 'var(--text-secondary)' }}>Owner Capital / Drawings</span>
                            <strong>{formatCurrency(statementAllocation.books.capitalContributions + statementAllocation.books.ownerDrawings)}</strong>
                          </div>
                        </div>
                      </div>

                      <div style={{ padding: 13, borderRadius: 10, background: 'var(--bg-card)', border: '1px solid var(--bg-border)' }}>
                        <div style={{ fontSize: 11, fontWeight: 700, textTransform: 'uppercase', color: '#60a5fa', marginBottom: 8 }}>
                          3. Cash Flow Statement Summary
                        </div>
                        <div style={{ display: 'flex', flexDirection: 'column', gap: 5, fontSize: 12.5 }}>
                          <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                            <span style={{ color: 'var(--text-secondary)' }}>Total Cash Inflows</span>
                            <strong>{formatCurrency(statementAllocation.books.totalCashIn)}</strong>
                          </div>
                          <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                            <span style={{ color: 'var(--text-secondary)' }}>Total Cash Outflows</span>
                            <strong>{formatCurrency(statementAllocation.books.totalCashOut)}</strong>
                          </div>
                          <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                            <span style={{ color: 'var(--text-secondary)' }}>Internal Transfers Excluded</span>
                            <strong>{formatCurrency(statementAllocation.books.internalTransfers)}</strong>
                          </div>
                          <div style={{ borderTop: '1px solid var(--bg-border)', paddingTop: 6, marginTop: 4, display: 'flex', justifyContent: 'space-between', fontWeight: 800 }}>
                            <span>Net Cash Flow</span>
                            <span>{formatCurrency(statementAllocation.books.netCashFlow)}</span>
                          </div>
                        </div>
                      </div>
                    </div>
                  )}
                </div>

                {/* ── Step-by-Step Filing Guide for Selected State (PIT) or FIRS/NRS (CIT) ── */}
                {(finalizeResult.mode === 'pit' || taxGoal === 'cit') && (
                  <div style={{ padding: 16, borderRadius: 12, background: 'rgba(124,58,237,0.06)', border: '1px solid rgba(124,58,237,0.24)' }}>
                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 10, marginBottom: 12 }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                        <div style={{ width: 32, height: 32, borderRadius: 8, background: 'var(--accent-primary)', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#fff', flexShrink: 0 }}>
                          <Landmark size={16} />
                        </div>
                        <div>
                          <div style={{ fontSize: 14, fontWeight: 800, color: 'var(--text-primary)' }}>
                            Step-by-Step Filing Guide — {activeStateFilingGuide.stateLabel} ({activeStateFilingGuide.authorityCode})
                          </div>
                          <div style={{ fontSize: 12, color: 'var(--text-secondary)' }}>
                            {activeStateFilingGuide.authorityName} · Deadline: <strong>{activeStateFilingGuide.statutoryDeadline}</strong>
                          </div>
                        </div>
                      </div>

                      <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                        {finalizeResult.mode === 'pit' && (
                          <select
                            aria-label="Filing state"
                            value={filingState}
                            onChange={(e) => {
                              const next = e.target.value;
                              setFilingState(next);
                              try {
                                if (filingStateStorageKey) localStorage.setItem(filingStateStorageKey, next);
                              } catch {
                                // ignore storage errors
                              }
                            }}
                            style={{
                              padding: '6px 10px',
                              borderRadius: 8,
                              border: '1px solid var(--bg-border)',
                              background: 'var(--bg-card)',
                              color: 'var(--text-primary)',
                              fontSize: 12,
                              fontWeight: 600,
                            }}
                          >
                            {PIT_JURISDICTION_LIST.map((j) => (
                              <option key={j.stateCode} value={j.stateCode}>
                                {j.stateLabel} ({j.authorityCode})
                              </option>
                            ))}
                            {NIGERIAN_STATES.filter((st) => !['Lagos', 'FCT Abuja', 'Kano', 'Rivers'].includes(st)).map((st) => (
                              <option key={st} value={st}>
                                {st} State IRS
                              </option>
                            ))}
                          </select>
                        )}
                        <a
                          href={activeStateFilingGuide.portalUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          style={{
                            display: 'inline-flex', alignItems: 'center', gap: 5,
                            padding: '7px 12px', borderRadius: 8,
                            background: 'var(--bg-card)', border: '1px solid var(--bg-border)',
                            color: 'var(--accent-light)', fontSize: 12, fontWeight: 700, textDecoration: 'none',
                          }}
                        >
                          Open {activeStateFilingGuide.portalName}
                          <ExternalLink size={12} />
                        </a>
                      </div>
                    </div>

                    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))', gap: 14 }}>
                      <div style={{ padding: 13, borderRadius: 10, background: 'var(--bg-card)', border: '1px solid var(--bg-border)' }}>
                        <div style={{ fontSize: 12, fontWeight: 800, color: 'var(--text-primary)', marginBottom: 8 }}>
                          Follow These Steps to File ({activeStateFilingGuide.taxIdName})
                        </div>
                        <ol style={{ margin: 0, paddingLeft: 18, display: 'flex', flexDirection: 'column', gap: 6, fontSize: 12.5, color: 'var(--text-secondary)', lineHeight: 1.5 }}>
                          {activeStateFilingGuide.filingProcedureSteps.map((stepText, idx) => (
                            <li key={idx}>{stepText}</li>
                          ))}
                        </ol>
                      </div>

                      <div style={{ padding: 13, borderRadius: 10, background: 'var(--bg-card)', border: '1px solid var(--bg-border)' }}>
                        <div style={{ fontSize: 12, fontWeight: 800, color: 'var(--text-primary)', marginBottom: 8 }}>
                          Documents Needed Before Submitting
                        </div>
                        <ul style={{ margin: 0, paddingLeft: 18, display: 'flex', flexDirection: 'column', gap: 6, fontSize: 12.5, color: 'var(--text-secondary)', lineHeight: 1.5 }}>
                          {activeStateFilingGuide.requiredDocs.map((doc, idx) => (
                            <li key={idx}>{doc}</li>
                          ))}
                        </ul>
                      </div>
                    </div>
                  </div>
                )}
              </div>
            )}
          </Card>

          {/* ── TWO CLASSIFICATION TABS: Unclassified vs. Classified ── */}
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              flexWrap: 'wrap',
              gap: 12,
              padding: '6px',
              borderRadius: 12,
              background: 'var(--bg-elevated)',
              border: '1px solid var(--bg-border)',
            }}
          >
            <div style={{ display: 'flex', gap: 6, flex: 1, flexWrap: 'wrap' }}>
              <button
                type="button"
                onClick={() => setClassificationTab('unclassified')}
                style={{
                  flex: 1,
                  minWidth: 180,
                  padding: '10px 16px',
                  borderRadius: 9,
                  fontSize: 13,
                  fontWeight: 700,
                  background: classificationTab === 'unclassified' ? 'var(--accent-primary)' : 'transparent',
                  color: classificationTab === 'unclassified' ? '#ffffff' : 'var(--text-secondary)',
                  border: 'none',
                  cursor: 'pointer',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: 8,
                }}
              >
                <span>Unclassified</span>
                <span
                  style={{
                    padding: '2px 8px',
                    borderRadius: 99,
                    fontSize: 11.5,
                    background: classificationTab === 'unclassified' ? 'rgba(255,255,255,0.22)' : 'var(--bg-card)',
                    color: classificationTab === 'unclassified' ? '#ffffff' : 'var(--text-primary)',
                  }}
                >
                  {unclassifiedGroupCount} group{unclassifiedGroupCount === 1 ? '' : 's'} · {stats.awaitingReview} txn{stats.awaitingReview === 1 ? '' : 's'}
                </span>
              </button>

              <button
                type="button"
                onClick={() => setClassificationTab('classified')}
                style={{
                  flex: 1,
                  minWidth: 180,
                  padding: '10px 16px',
                  borderRadius: 9,
                  fontSize: 13,
                  fontWeight: 700,
                  background: classificationTab === 'classified' ? 'var(--success)' : 'transparent',
                  color: classificationTab === 'classified' ? '#ffffff' : 'var(--text-secondary)',
                  border: 'none',
                  cursor: 'pointer',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: 8,
                }}
              >
                <CheckCircle2 size={14} />
                <span>Classified</span>
                <span
                  style={{
                    padding: '2px 8px',
                    borderRadius: 99,
                    fontSize: 11.5,
                    background: classificationTab === 'classified' ? 'rgba(255,255,255,0.22)' : 'var(--bg-card)',
                    color: classificationTab === 'classified' ? '#ffffff' : 'var(--text-primary)',
                  }}
                >
                  {classifiedGroupCount} group{classifiedGroupCount === 1 ? '' : 's'} · {stats.classified} txn{stats.classified === 1 ? '' : 's'}
                </span>
              </button>
            </div>
          </div>

          {/* Direction Filter + Bulk Selection Bar */}
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 10 }}>
            <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
              {[
                { id: 'all' as const, label: `All (${groups.length})` },
                { id: 'in' as const, label: 'Money In' },
                ...(!pitSkipsMoneyOut ? [{ id: 'out' as const, label: 'Money Out' }] : []),
                { id: 'attention' as const, label: `Needs Attention (${stats.manualAttention})` },
              ].map((f) => (
                <button
                  key={f.id}
                  type="button"
                  onClick={() => setDirectionFilter(f.id)}
                  style={{
                    padding: '6px 12px',
                    borderRadius: 99,
                    fontSize: 12,
                    fontWeight: directionFilter === f.id ? 700 : 500,
                    background: directionFilter === f.id ? 'var(--accent-dim)' : 'var(--bg-card)',
                    color: directionFilter === f.id ? 'var(--accent-light)' : 'var(--text-secondary)',
                    border: `1px solid ${directionFilter === f.id ? 'var(--accent-primary)' : 'var(--bg-border)'}`,
                    cursor: 'pointer',
                  }}
                >
                  {f.label}
                </button>
              ))}
            </div>

            {/* Bulk Multi-Select Toolbar (Requirement #6) */}
            {selectedItemIds.size > 0 && (
              <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap', padding: '6px 12px', borderRadius: 10, background: 'var(--accent-dim)', border: '1px solid var(--accent-border)' }}>
                <span style={{ fontSize: 12, fontWeight: 700, color: 'var(--accent-light)' }}>
                  {selectedItemIds.size} selected
                </span>
                <select
                  defaultValue=""
                  onChange={(e) => {
                    const val = e.target.value;
                    if (!val) return;
                    const cat = categories.find((c) => c.id === val);
                    if (cat) {
                      void applyClassificationToIds(Array.from(selectedItemIds), {
                        classificationStatus: 'confirmed',
                        categoryId: cat.id,
                        categoryName: cat.name,
                      });
                      setSelectedItemIds(new Set());
                    }
                    e.target.value = '';
                  }}
                  style={{
                    padding: '5px 8px', borderRadius: 7, background: 'var(--bg-card)',
                    border: '1px solid var(--bg-border)', color: 'var(--text-primary)', fontSize: 12,
                  }}
                >
                  <option value="">Bulk-assign category...</option>
                  {categories.map((c) => (
                    <option key={c.id} value={c.id}>{c.name} ({c.type})</option>
                  ))}
                </select>
                <button
                  type="button"
                  onClick={() => setSelectedItemIds(new Set())}
                  style={{ background: 'none', border: 'none', color: 'var(--text-muted)', cursor: 'pointer', fontSize: 12 }}
                >
                  Clear
                </button>
              </div>
            )}
          </div>

          {/* ── GROUPED TRANSACTIONS LIST (Sorted by frequency highest → lowest) ── */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            {groups.length === 0 && (
              <Card style={{ padding: 32, textAlign: 'center' }}>
                {classificationTab === 'unclassified' ? (
                  <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 10 }}>
                    <CheckCircle2 size={28} color="var(--success)" />
                    <div style={{ fontSize: 15, fontWeight: 700 }}>
                      {unclassifiedGroupCount === 0
                        ? 'All groups are classified!'
                        : 'No unclassified groups match this filter.'}
                    </div>
                    <div style={{ fontSize: 12.5, color: 'var(--text-secondary)' }}>
                      {unclassifiedGroupCount === 0
                        ? 'Review your work in the Classified tab or click Finalize above.'
                        : 'Try switching the Money In / Money Out filter above.'}
                    </div>
                    {unclassifiedGroupCount === 0 && (
                      <Button variant="secondary" size="sm" onClick={() => setClassificationTab('classified')}>
                        View Classified ({classifiedGroupCount})
                      </Button>
                    )}
                  </div>
                ) : (
                  <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 10 }}>
                    <FolderOpen size={26} color="var(--text-muted)" />
                    <div style={{ fontSize: 15, fontWeight: 700 }}>No classified groups yet</div>
                    <div style={{ fontSize: 12.5, color: 'var(--text-secondary)' }}>
                      Classify a counterparty group in the Unclassified tab and it will move here automatically.
                    </div>
                    <Button variant="primary" size="sm" onClick={() => setClassificationTab('unclassified')}>
                      Go to Unclassified ({unclassifiedGroupCount})
                    </Button>
                  </div>
                )}
              </Card>
            )}
            {groups.map((group) => {
              const isExpanded = Boolean(expandedGroups[group.groupKey]);
              const aiSug = groupSuggestions[group.groupKey];
              const activeIds = group.items
                .filter((i) => i.classificationStatus !== 'excluded' && i.classificationStatus !== 'duplicate')
                .map((i) => i.id);
              const allConfirmed = activeIds.length > 0 && group.confirmedCount >= activeIds.length;
              const quickButtons = group.direction === 'in' ? quickIncomeButtons : quickExpenseButtons;
              const uniqueConfirmedCats = Array.from(
                new Set(
                  group.items
                    .filter((i) => i.classificationStatus === 'confirmed')
                    .map((i) => i.categoryName || (i.isInternalTransfer ? 'Internal Transfer' : i.isReversalOrRefund ? 'Reversal / Refund' : 'Classified'))
                    .filter(Boolean)
                )
              );
              const confirmedLabel =
                uniqueConfirmedCats.length > 0
                  ? uniqueConfirmedCats.slice(0, 2).join(', ') + (uniqueConfirmedCats.length > 2 ? ` +${uniqueConfirmedCats.length - 2}` : '')
                  : group.suggestedCategoryName || 'Classified';
              const suggestedLabel =
                group.suggestedCategoryName ||
                (group.isInternalTransfer ? 'Internal Transfer' : 'Category');
              const sampleReason = group.items.find((i) => i.aiExplanation)?.aiExplanation || '';
              const uniqueNarrations = Array.from(
                new Set(
                  group.items
                    .map((i) => (i.description || '').trim())
                    .filter((d) => d.length > 0)
                )
              );

              return (
                <Card
                  key={group.groupKey}
                  style={{
                    padding: 0,
                    overflow: 'hidden',
                    borderColor: allConfirmed ? 'rgba(16,185,129,0.35)' : group.needsManualAttention ? 'rgba(245,158,11,0.4)' : 'var(--bg-border)',
                  }}
                >
                  {/* Group Header */}
                  <div style={{ padding: '14px 16px', display: 'flex', flexDirection: 'column', gap: 12 }}>
                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 10 }}>
                      <div
                        onClick={() => setExpandedGroups((p) => ({ ...p, [group.groupKey]: !p[group.groupKey] }))}
                        style={{ display: 'flex', alignItems: 'center', gap: 10, cursor: 'pointer', minWidth: 0, flex: 1 }}
                      >
                        {isExpanded ? <ChevronDown size={16} color="var(--text-muted)" /> : <ChevronRight size={16} color="var(--text-muted)" />}
                        <div style={{
                          width: 32, height: 32, borderRadius: 9, flexShrink: 0,
                          display: 'flex', alignItems: 'center', justifyContent: 'center',
                          background: group.direction === 'in' ? 'rgba(16,185,129,0.14)' : 'rgba(239,68,68,0.12)',
                          color: group.direction === 'in' ? '#10b981' : '#ef4444',
                        }}>
                          {group.direction === 'in' ? <ArrowDownLeft size={16} /> : <ArrowUpRight size={16} />}
                        </div>
                        <div style={{ minWidth: 0 }}>
                          <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                            <span style={{ fontSize: 14.5, fontWeight: 800, color: 'var(--text-primary)' }}>
                              {group.counterparty}
                            </span>
                            <span style={{ fontSize: 11.5, fontWeight: 700, padding: '2px 8px', borderRadius: 99, background: 'var(--accent-dim)', color: 'var(--accent-light)' }}>
                              {group.count} transaction{group.count === 1 ? '' : 's'}
                            </span>
                            {allConfirmed ? (
                              <Badge variant="success">Classified as: {confirmedLabel}</Badge>
                            ) : group.isInternalTransfer ? (
                              <Badge variant="purple">Auto-Tagged: Internal Transfer (Excluded from P&amp;L/Tax)</Badge>
                            ) : group.suggestedCategoryName ? (
                              <Badge variant="warning">Suggested Category: {suggestedLabel}</Badge>
                            ) : null}
                          </div>
                          {uniqueNarrations.length > 0 && (
                            <div
                              style={{
                                fontSize: 12.5,
                                color: 'var(--text-secondary)',
                                marginTop: 4,
                                lineHeight: 1.4,
                                wordBreak: 'break-word',
                              }}
                            >
                              <span style={{ color: 'var(--text-muted)', fontWeight: 600 }}>Narration: </span>
                              {uniqueNarrations.slice(0, 2).join('  •  ')}
                              {uniqueNarrations.length > 2 && (
                                <span style={{ color: 'var(--text-muted)', fontSize: 11.5 }}>
                                  {' '}(+{uniqueNarrations.length - 2} more)
                                </span>
                              )}
                            </div>
                          )}
                          <div style={{ fontSize: 11.5, color: 'var(--text-muted)', marginTop: 3 }}>
                            {group.direction === 'in' ? 'Money In' : 'Money Out'}
                            {sampleReason && !allConfirmed ? ` · ${sampleReason}` : ''}
                            {' · '}Click to inspect {group.count} individual row{group.count === 1 ? '' : 's'}
                          </div>
                        </div>
                      </div>

                      <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
                        <div style={{
                          fontSize: 16, fontWeight: 800, fontFamily: 'Space Grotesk, sans-serif',
                          color: group.direction === 'in' ? 'var(--success)' : 'var(--text-primary)',
                        }}>
                          {group.direction === 'in' ? '+' : '-'}{formatCurrency(group.totalAmount)}
                        </div>
                        {allConfirmed ? (
                          <Button
                            variant="secondary"
                            size="sm"
                            icon={<RotateCcw size={13} />}
                            onClick={() => void handleReverseClassification(activeIds)}
                          >
                            Reverse to Unclassified
                          </Button>
                        ) : group.autoSuggestedCount > 0 ? (
                          <Button
                            variant="primary"
                            size="sm"
                            icon={<Check size={13} />}
                            onClick={() =>
                              void applyClassificationToIds(
                                group.items.filter((i) => i.classificationStatus === 'auto_suggested').map((i) => i.id),
                                { classificationStatus: 'confirmed' }
                              )
                            }
                          >
                            Confirm as &ldquo;{suggestedLabel}&rdquo; ({group.autoSuggestedCount})
                          </Button>
                        ) : null}
                      </div>
                    </div>

                    {/* Quick-Select Category Buttons (Requirement #6) OR PIT Buckets (Requirement #4B) */}
                    {!allConfirmed && activeIds.length > 0 && (
                      <div style={{ display: 'flex', flexDirection: 'column', gap: 10, paddingTop: 6, borderTop: '1px solid var(--bg-border)' }}>
                        {mode === 'pit' && group.direction === 'out' && !pitSkipsMoneyOut ? (
                          <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                            {PIT_EXPENSE_OPTIONS.map((opt) => (
                              <button
                                key={opt.id}
                                type="button"
                                onClick={() =>
                                  void applyClassificationToIds(activeIds, {
                                    classificationStatus: 'confirmed',
                                    categoryName: opt.label,
                                    classificationType: opt.classType,
                                    pitBucket: opt.value,
                                    isInternalTransfer: opt.classType === 'transfer',
                                  })
                                }
                                style={{
                                  padding: '6px 11px',
                                  borderRadius: 8,
                                  fontSize: 12,
                                  fontWeight: 600,
                                  background: opt.deductible ? 'rgba(16,185,129,0.12)' : 'var(--bg-elevated)',
                                  color: opt.deductible ? '#10b981' : 'var(--text-secondary)',
                                  border: `1px solid ${opt.deductible ? 'rgba(16,185,129,0.35)' : 'var(--bg-border)'}`,
                                  cursor: 'pointer',
                                }}
                              >
                                {opt.label}
                              </button>
                            ))}
                            <select
                              defaultValue=""
                              onChange={(e) => {
                                const catId = e.target.value;
                                if (!catId) return;
                                const cat = categories.find((c) => c.id === catId);
                                if (cat) {
                                  void applyClassificationToIds(activeIds, {
                                    classificationStatus: 'confirmed',
                                    categoryId: cat.id,
                                    categoryName: cat.name,
                                    classificationType: 'ordinary',
                                    pitBucket: 'business_expense',
                                  });
                                }
                                e.target.value = '';
                              }}
                              style={{
                                padding: '5px 9px',
                                borderRadius: 8,
                                fontSize: 12,
                                background: 'var(--bg-elevated)',
                                color: 'var(--text-secondary)',
                                border: '1px solid var(--bg-border)',
                                cursor: 'pointer',
                              }}
                            >
                              <option value="">More expense categories…</option>
                              {categories
                                .filter((c) => c.type === 'expense')
                                .map((c) => (
                                  <option key={c.id} value={c.id}>
                                    {c.name}
                                  </option>
                                ))}
                            </select>
                          </div>
                        ) : mode === 'pit' && group.direction === 'in' ? (
                          <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                            {PIT_BUCKET_OPTIONS.filter(
                              (opt) => !opt.profiles || !pitIncomeProfile || opt.profiles.includes(pitIncomeProfile)
                            ).map((opt) => (
                              <button
                                key={opt.id}
                                type="button"
                                onClick={() =>
                                  void applyClassificationToIds(activeIds, {
                                    classificationStatus: 'confirmed',
                                    categoryName: opt.label,
                                    classificationType: opt.classType,
                                    pitBucket: opt.value,
                                    isInternalTransfer: opt.classType === 'transfer',
                                    isReversalOrRefund: opt.value === 'refund_non_income',
                                  })
                                }
                                style={{
                                  padding: '6px 11px',
                                  borderRadius: 8,
                                  fontSize: 12,
                                  fontWeight: 600,
                                  background: opt.taxable ? 'var(--accent-dim)' : 'var(--bg-elevated)',
                                  color: opt.taxable ? 'var(--accent-light)' : 'var(--text-secondary)',
                                  border: `1px solid ${opt.taxable ? 'var(--accent-border)' : 'var(--bg-border)'}`,
                                  cursor: 'pointer',
                                }}
                              >
                                {opt.label}
                              </button>
                            ))}
                            {/* Full COA Category Dropdown (filtered by PIT income profile) */}
                            <select
                              defaultValue=""
                              onChange={(e) => {
                                const catId = e.target.value;
                                if (!catId) return;
                                const cat = categories.find((c) => c.id === catId);
                                if (cat) {
                                  void applyClassificationToIds(activeIds, {
                                    classificationStatus: 'confirmed',
                                    categoryId: cat.id,
                                    categoryName: cat.name,
                                    classificationType: 'ordinary',
                                    pitBucket: pitIncomeProfile === 'salary_only' ? 'other_taxable_income' : 'business_income',
                                  });
                                }
                                e.target.value = '';
                              }}
                              style={{
                                padding: '5px 9px',
                                borderRadius: 8,
                                fontSize: 12,
                                background: 'var(--bg-elevated)',
                                color: 'var(--text-secondary)',
                                border: '1px solid var(--bg-border)',
                                cursor: 'pointer',
                              }}
                            >
                              <option value="">More categories…</option>
                              {categories
                                .filter((c) => {
                                  if (c.type !== 'income') return false;
                                  const name = c.name.toLowerCase();
                                  if (pitIncomeProfile === 'salary_only') {
                                    return !/(inventory|stock|cogs|sales|business|customer|invoice|retainer|consulting|wholesale|commission|capital)/i.test(name);
                                  }
                                  if (pitIncomeProfile === 'business_owner') {
                                    return !/(employment|salary|wages|payroll)/i.test(name);
                                  }
                                  return true;
                                })
                                .map((c) => (
                                  <option key={c.id} value={c.id}>
                                    {c.name}
                                  </option>
                                ))}
                            </select>
                          </div>
                        ) : (
                          <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                            {quickButtons.map((btn) => (
                              <button
                                key={btn.label}
                                type="button"
                                onClick={() =>
                                  void applyClassificationToIds(activeIds, {
                                    classificationStatus: 'confirmed',
                                    categoryId: btn.categoryId,
                                    categoryName: btn.label,
                                    classificationType: btn.classificationType,
                                    isInternalTransfer: btn.classificationType === 'transfer',
                                    isReversalOrRefund: Boolean(btn.isReversalOrRefund),
                                    pitBucket: btn.isReversalOrRefund ? 'refund_non_income' : undefined,
                                  })
                                }
                                style={{
                                  padding: '5px 11px',
                                  borderRadius: 8,
                                  fontSize: 12,
                                  fontWeight: 600,
                                  background: 'var(--bg-elevated)',
                                  color: 'var(--text-primary)',
                                  border: '1px solid var(--bg-border)',
                                  cursor: 'pointer',
                                }}
                              >
                                {btn.label}
                              </button>
                            ))}
                            {/* Full COA Category Dropdown */}
                            <select
                              defaultValue=""
                              onChange={(e) => {
                                const catId = e.target.value;
                                if (!catId) return;
                                const cat = categories.find((c) => c.id === catId);
                                if (cat) {
                                  void applyClassificationToIds(activeIds, {
                                    classificationStatus: 'confirmed',
                                    categoryId: cat.id,
                                    categoryName: cat.name,
                                    classificationType: 'ordinary',
                                  });
                                }
                                e.target.value = '';
                              }}
                              style={{
                                padding: '4px 8px', borderRadius: 7, fontSize: 12,
                                background: 'var(--bg-card)', border: '1px solid var(--bg-border)', color: 'var(--text-secondary)',
                              }}
                            >
                              <option value="">More COA categories...</option>
                              {categories
                                .filter((c) => c.type === (group.direction === 'in' ? 'income' : 'expense'))
                                .map((c) => (
                                  <option key={c.id} value={c.id}>{c.name}</option>
                                ))}
                            </select>

                            {/* Inline Custom Category */}
                            <div style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                              <input
                                value={customCatName}
                                onChange={(e) => setCustomCatName(e.target.value)}
                                placeholder="+ Custom category"
                                style={{
                                  width: 130, padding: '4px 8px', borderRadius: 7, fontSize: 12,
                                  background: 'var(--bg-card)', border: '1px solid var(--bg-border)', color: 'var(--text-primary)',
                                }}
                              />
                              {customCatName.trim() && (
                                <Button
                                  variant="secondary"
                                  size="sm"
                                  loading={creatingCat}
                                  icon={<Plus size={12} />}
                                  onClick={() => void handleCreateCustomCategory(group.direction, activeIds)}
                                >
                                  Add
                                </Button>
                              )}
                            </div>
                          </div>
                        )}

                        {/* AI-Assisted Group Explanation Input (Requirement #5) */}
                        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
                          <input
                            value={groupExplanations[group.groupKey] || ''}
                            onChange={(e) =>
                              setGroupExplanations((prev) => ({ ...prev, [group.groupKey]: e.target.value }))
                            }
                            placeholder={`What do these ${group.count} "${group.counterparty}" transactions represent? (e.g. My employer pays my salary here)`}
                            style={{
                              flex: 1, minWidth: 240, padding: '8px 11px', borderRadius: 8,
                              background: 'var(--bg-elevated)', border: '1px solid var(--bg-border)',
                              color: 'var(--text-primary)', fontSize: 12.5, outline: 'none',
                            }}
                          />
                          <Button
                            variant="secondary"
                            size="sm"
                            loading={loadingAiKey === group.groupKey}
                            icon={<Sparkles size={13} />}
                            onClick={() => void handleAskAiForGroup(group)}
                          >
                            Ask ROVA AI
                          </Button>
                        </div>

                        {/* AI Suggestion Confirmation Box */}
                        {aiSug && (() => {
                          const conf = Number(aiSug.confidence ?? 0);
                          const isUnsure =
                            conf < 0.75 ||
                            /needs your confirmation|not sure|unsure|unclear|verify whether/i.test(aiSug.reasoning || '');
                          const sampleRows = group.items
                            .filter((it) => (it.description || '').trim().length > 0)
                            .slice(0, 5);
                          return (
                            <div
                              style={{
                                padding: '10px 12px',
                                borderRadius: 9,
                                background: isUnsure ? 'rgba(245,158,11,0.08)' : 'rgba(168,85,247,0.1)',
                                border: `1px solid ${isUnsure ? 'rgba(245,158,11,0.35)' : 'var(--accent-border)'}`,
                                display: 'flex',
                                flexDirection: 'column',
                                gap: 8,
                              }}
                            >
                              <div
                                style={{
                                  display: 'flex',
                                  alignItems: 'center',
                                  justifyContent: 'space-between',
                                  flexWrap: 'wrap',
                                  gap: 10,
                                }}
                              >
                                <div style={{ fontSize: 12.5 }}>
                                  <strong style={{ color: isUnsure ? '#f59e0b' : 'var(--accent-light)' }}>
                                    {isUnsure
                                      ? `AI Best Guess: ${aiSug.categoryName} (${Math.round(conf * 100)}% — not fully sure)`
                                      : `AI Suggests: ${aiSug.categoryName}`}
                                  </strong>
                                  {!isUnsure && (
                                    <span style={{ color: 'var(--text-muted)', marginLeft: 8 }}>
                                      ({Math.round(conf * 100)}% confidence)
                                    </span>
                                  )}
                                  <div style={{ fontSize: 12, color: 'var(--text-secondary)', marginTop: 2 }}>
                                    {isUnsure
                                      ? `${aiSug.reasoning ? `${aiSug.reasoning} ` : ''}Pick the right class above, or inspect individual rows if these transfers have different purposes.`
                                      : aiSug.reasoning}
                                  </div>
                                </div>
                                {!isUnsure ? (
                                  <Button
                                    variant="primary"
                                    size="sm"
                                    icon={<Check size={13} />}
                                    onClick={() => {
                                      void applyClassificationToIds(activeIds, {
                                        classificationStatus: 'confirmed',
                                        categoryId: aiSug.categoryId,
                                        categoryName: aiSug.categoryName,
                                        classificationType: aiSug.classificationType,
                                        pitBucket: aiSug.pitBucket,
                                        isInternalTransfer: aiSug.classificationType === 'transfer',
                                        userExplanation: groupExplanations[group.groupKey] || '',
                                      });
                                      setGroupSuggestions((prev) => {
                                        const next = { ...prev };
                                        delete next[group.groupKey];
                                        return next;
                                      });
                                    }}
                                  >
                                    Confirm &amp; Apply to {activeIds.length}
                                  </Button>
                                ) : (
                                  group.count > 1 && !isExpanded && (
                                    <Button
                                      variant="secondary"
                                      size="sm"
                                      onClick={() =>
                                        setExpandedGroups((p) => ({ ...p, [group.groupKey]: true }))
                                      }
                                    >
                                      Inspect &amp; Split {group.count} Rows
                                    </Button>
                                  )
                                )}
                              </div>

                              {/* Show multiple statement descriptions right here when AI is unsure */}
                              {isUnsure && sampleRows.length > 0 && (
                                <div
                                  style={{
                                    padding: '8px 10px',
                                    borderRadius: 8,
                                    background: 'var(--bg-card)',
                                    border: '1px solid var(--bg-border)',
                                    display: 'flex',
                                    flexDirection: 'column',
                                    gap: 4,
                                  }}
                                >
                                  <div style={{ fontSize: 11, fontWeight: 700, color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.03em' }}>
                                    Statement Descriptions ({group.count} {group.count === 1 ? 'transaction' : 'transactions'})
                                  </div>
                                  {sampleRows.map((row) => (
                                    <div
                                      key={row.id}
                                      style={{
                                        fontSize: 12,
                                        color: 'var(--text-secondary)',
                                        display: 'flex',
                                        alignItems: 'baseline',
                                        justifyContent: 'space-between',
                                        gap: 10,
                                      }}
                                    >
                                      <span style={{ wordBreak: 'break-word' }}>
                                        • {row.txDate ? `${row.txDate}: ` : ''}{row.description}
                                      </span>
                                      <span style={{ fontWeight: 700, color: 'var(--text-primary)', whiteSpace: 'nowrap', flexShrink: 0 }}>
                                        {formatCurrency(row.amount)}
                                      </span>
                                    </div>
                                  ))}
                                  {group.items.length > sampleRows.length && (
                                    <div style={{ fontSize: 11.5, color: 'var(--text-muted)', marginTop: 2 }}>
                                      + {group.items.length - sampleRows.length} more transaction{group.items.length - sampleRows.length === 1 ? '' : 's'} in this group
                                    </div>
                                  )}
                                </div>
                              )}
                            </div>
                          );
                        })()}
                      </div>
                    )}
                  </div>

                  {/* Expanded Individual Transactions (Inspect, Sort by Amount, Filter, Override, Exclude, Unknown Tx AI) */}
                  {isExpanded && (() => {
                    const rowSort = groupRowSort[group.groupKey] || 'date_desc';
                    const minAmtRaw = groupMinAmount[group.groupKey] || '';
                    const minAmtNum = Number(minAmtRaw.replace(/,/g, '')) || 0;
                    const visibleItems = [...group.items]
                      .filter((it) => (minAmtNum > 0 ? it.amount >= minAmtNum : true))
                      .sort((a, b) => {
                        if (rowSort === 'amount_desc') return b.amount - a.amount;
                        if (rowSort === 'amount_asc') return a.amount - b.amount;
                        return (b.txDate || '').localeCompare(a.txDate || '');
                      });
                    const unclassifiedVisibleIds = visibleItems
                      .filter((it) => it.classificationStatus === 'unclassified' || it.classificationStatus === 'auto_suggested')
                      .map((it) => it.id);
                    const visibleIds = visibleItems.map((it) => it.id);
                    const selectedInGroupCount = visibleIds.filter((id) => selectedItemIds.has(id)).length;

                    return (
                    <div style={{ borderTop: '1px solid var(--bg-border)', background: 'var(--bg-elevated)', maxHeight: 440, overflowY: 'auto' }}>
                      {/* Per-Group Sort, Min-Amount Filter & Quick-Select Toolbar */}
                      <div
                        style={{
                          position: 'sticky',
                          top: 0,
                          zIndex: 2,
                          padding: '8px 16px',
                          background: 'var(--bg-card)',
                          borderBottom: '1px solid var(--bg-border)',
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'space-between',
                          flexWrap: 'wrap',
                          gap: 8,
                        }}
                      >
                        <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                          <span style={{ fontSize: 11, fontWeight: 700, color: 'var(--text-muted)' }}>Sort:</span>
                          {([
                            { id: 'date_desc', label: 'Newest' },
                            { id: 'amount_desc', label: 'Largest Amount' },
                            { id: 'amount_asc', label: 'Smallest' },
                          ] as const).map((opt) => (
                            <button
                              key={opt.id}
                              type="button"
                              onClick={() => setGroupRowSort((p) => ({ ...p, [group.groupKey]: opt.id }))}
                              style={{
                                padding: '4px 9px',
                                borderRadius: 6,
                                fontSize: 11,
                                fontWeight: rowSort === opt.id ? 700 : 500,
                                background: rowSort === opt.id ? 'var(--accent-dim)' : 'var(--bg-elevated)',
                                color: rowSort === opt.id ? 'var(--accent-light)' : 'var(--text-secondary)',
                                border: `1px solid ${rowSort === opt.id ? 'var(--accent-primary)' : 'var(--bg-border)'}`,
                                cursor: 'pointer',
                              }}
                            >
                              {opt.label}
                            </button>
                          ))}
                          <input
                            type="number"
                            min="0"
                            value={minAmtRaw}
                            onChange={(e) => setGroupMinAmount((p) => ({ ...p, [group.groupKey]: e.target.value }))}
                            placeholder="Min ₦ amount..."
                            style={{
                              width: 115,
                              padding: '4px 8px',
                              borderRadius: 6,
                              fontSize: 11.5,
                              background: 'var(--bg-elevated)',
                              border: '1px solid var(--bg-border)',
                              color: 'var(--text-primary)',
                            }}
                          />
                          {minAmtNum > 0 && (
                            <span style={{ fontSize: 11, color: 'var(--text-muted)' }}>
                              Showing {visibleItems.length} of {group.items.length}
                            </span>
                          )}
                        </div>

                        <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                          {unclassifiedVisibleIds.length > 0 && (
                            <button
                              type="button"
                              onClick={() =>
                                setSelectedItemIds((prev) => {
                                  const next = new Set(prev);
                                  unclassifiedVisibleIds.forEach((id) => next.add(id));
                                  return next;
                                })
                              }
                              style={{
                                padding: '4px 9px',
                                borderRadius: 6,
                                fontSize: 11,
                                fontWeight: 700,
                                background: 'var(--accent-dim)',
                                color: 'var(--accent-light)',
                                border: '1px solid var(--accent-border)',
                                cursor: 'pointer',
                              }}
                            >
                              Select Unclassified ({unclassifiedVisibleIds.length})
                            </button>
                          )}
                          {selectedInGroupCount > 0 && (
                            <button
                              type="button"
                              onClick={() =>
                                setSelectedItemIds((prev) => {
                                  const next = new Set(prev);
                                  visibleIds.forEach((id) => next.delete(id));
                                  return next;
                                })
                              }
                              style={{
                                padding: '4px 8px',
                                borderRadius: 6,
                                fontSize: 11,
                                fontWeight: 600,
                                background: 'var(--bg-elevated)',
                                color: 'var(--text-muted)',
                                border: '1px solid var(--bg-border)',
                                cursor: 'pointer',
                              }}
                            >
                              Deselect ({selectedInGroupCount})
                            </button>
                          )}
                        </div>
                      </div>

                      {visibleItems.map((item) => {
                        const checked = selectedItemIds.has(item.id);
                        return (
                          <div
                            key={item.id}
                            style={{
                              padding: '10px 16px',
                              borderBottom: '1px solid var(--bg-border)',
                              display: 'flex',
                              flexDirection: 'column',
                              gap: 8,
                              opacity: item.classificationStatus === 'excluded' || item.classificationStatus === 'duplicate' ? 0.55 : 1,
                            }}
                          >
                            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10, flexWrap: 'wrap' }}>
                              <div style={{ display: 'flex', alignItems: 'center', gap: 10, minWidth: 0, flex: 1 }}>
                                <input
                                  type="checkbox"
                                  checked={checked}
                                  onChange={() => {
                                    setSelectedItemIds((prev) => {
                                      const next = new Set(prev);
                                      if (next.has(item.id)) next.delete(item.id);
                                      else next.add(item.id);
                                      return next;
                                    });
                                  }}
                                />
                                <div style={{ minWidth: 0 }}>
                                  <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                                    <span style={{ fontSize: 12.5, fontWeight: 600, color: 'var(--text-primary)' }}>
                                      {item.description}
                                    </span>
                                    {item.classificationStatus === 'confirmed' ? (
                                      <Badge variant="success">
                                        Classified: {item.categoryName || (item.isInternalTransfer ? 'Internal Transfer' : item.isReversalOrRefund ? 'Reversal / Refund' : 'Confirmed')}
                                      </Badge>
                                    ) : item.classificationStatus === 'auto_suggested' ? (
                                      <Badge variant="warning">
                                        Suggested: {item.categoryName || (item.isInternalTransfer ? 'Internal Transfer' : 'Review')}
                                      </Badge>
                                    ) : item.classificationStatus === 'excluded' ? (
                                      <Badge variant="default">Excluded</Badge>
                                    ) : item.classificationStatus === 'duplicate' ? (
                                      <Badge variant="error">Duplicate</Badge>
                                    ) : (
                                      <Badge variant="default">Unclassified</Badge>
                                    )}
                                  </div>
                                  <div style={{ fontSize: 11, color: 'var(--text-muted)', marginTop: 2 }}>
                                    {formatDate(item.txDate)}
                                    {item.reference ? ` · Ref: ${item.reference}` : ''}
                                    {item.duplicateReason ? ` · ${item.duplicateReason}` : ''}
                                  </div>
                                </div>
                              </div>

                              <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                                <span style={{ fontSize: 13, fontWeight: 700, fontFamily: 'Space Grotesk, sans-serif' }}>
                                  {formatCurrency(item.amount)}
                                </span>
                                {item.classificationStatus === 'confirmed' && (
                                  <button
                                    type="button"
                                    title="Undo classification and move back to Unclassified"
                                    onClick={() => void handleReverseClassification([item.id])}
                                    style={{
                                      padding: '4px 8px', borderRadius: 6, fontSize: 11, fontWeight: 600,
                                      background: 'rgba(245,158,11,0.12)', color: '#f59e0b',
                                      border: '1px solid rgba(245,158,11,0.35)', cursor: 'pointer',
                                      display: 'inline-flex', alignItems: 'center', gap: 4,
                                    }}
                                  >
                                    <RotateCcw size={11} /> Reverse
                                  </button>
                                )}
                                {item.direction === 'in' && !item.isReversalOrRefund && item.classificationStatus !== 'excluded' && (
                                  <button
                                    type="button"
                                    title="Mark this income as a Reversal / Refund (not taxable revenue)"
                                    onClick={() =>
                                      void applyClassificationToIds([item.id], {
                                        classificationStatus: 'confirmed',
                                        categoryId: null,
                                        categoryName: 'Reversal / Refund',
                                        classificationType: 'ordinary',
                                        pitBucket: 'refund_non_income',
                                        isReversalOrRefund: true,
                                      })
                                    }
                                    style={{
                                      padding: '4px 8px', borderRadius: 6, fontSize: 11, fontWeight: 600,
                                      background: 'var(--bg-card)', color: 'var(--text-secondary)',
                                      border: '1px solid var(--bg-border)', cursor: 'pointer',
                                    }}
                                  >
                                    Mark Reversal
                                  </button>
                                )}
                                <button
                                  type="button"
                                  onClick={() => {
                                    setUnknownTxId(unknownTxId === item.id ? null : item.id);
                                    setUnknownTxPrompt(item.userExplanation || '');
                                    setUnknownTxSuggestion(null);
                                  }}
                                  style={{
                                    padding: '4px 8px', borderRadius: 6, fontSize: 11, fontWeight: 600,
                                    background: 'var(--accent-dim)', color: 'var(--accent-light)', border: 'none', cursor: 'pointer',
                                  }}
                                >
                                  Describe to AI
                                </button>
                                <button
                                  type="button"
                                  title={item.classificationStatus === 'excluded' ? 'Include back in import' : 'Exclude exception from group'}
                                  onClick={() =>
                                    void applyClassificationToIds([item.id], {
                                      classificationStatus: item.classificationStatus === 'excluded' ? 'unclassified' : 'excluded',
                                    })
                                  }
                                  style={{
                                    padding: '4px 8px', borderRadius: 6, fontSize: 11, fontWeight: 600,
                                    background: 'var(--bg-card)', color: 'var(--text-muted)', border: '1px solid var(--bg-border)', cursor: 'pointer',
                                  }}
                                >
                                  {item.classificationStatus === 'excluded' ? 'Include' : 'Exclude'}
                                </button>
                              </div>
                            </div>

                            {/* Single Unknown Transaction Plain-English AI Helper (Requirement #7) */}
                            {unknownTxId === item.id && (
                              <div style={{ padding: 10, borderRadius: 8, background: 'var(--bg-card)', border: '1px solid var(--accent-border)', display: 'flex', flexDirection: 'column', gap: 8 }}>
                                <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                                  <input
                                    value={unknownTxPrompt}
                                    onChange={(e) => setUnknownTxPrompt(e.target.value)}
                                    placeholder='Describe in plain English (e.g. "I paid ₦50,000 for electricity")'
                                    style={{
                                      flex: 1, minWidth: 220, padding: '7px 10px', borderRadius: 7,
                                      background: 'var(--bg-elevated)', border: '1px solid var(--bg-border)',
                                      color: 'var(--text-primary)', fontSize: 12.5,
                                    }}
                                  />
                                  <Button
                                    variant="secondary"
                                    size="sm"
                                    loading={loadingAiKey === item.id}
                                    icon={<Sparkles size={12} />}
                                    onClick={() => void handleAskAiForSingleTx(item)}
                                  >
                                    Suggest Category
                                  </Button>
                                  <button type="button" onClick={() => setUnknownTxId(null)} style={{ background: 'none', border: 'none', color: 'var(--text-muted)', cursor: 'pointer' }}>
                                    <X size={14} />
                                  </button>
                                </div>
                                {unknownTxSuggestion && (() => {
                                  const singleConf = Number(unknownTxSuggestion.confidence ?? 0);
                                  const singleUnsure =
                                    singleConf < 0.75 ||
                                    /needs your confirmation|not sure|unsure|unclear|verify whether/i.test(unknownTxSuggestion.reasoning || '');
                                  return (
                                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 8, fontSize: 12 }}>
                                      <div>
                                        <strong style={{ color: singleUnsure ? '#f59e0b' : 'var(--accent-light)' }}>
                                          {singleUnsure
                                            ? `AI Unsure (${Math.round(singleConf * 100)}% confidence)`
                                            : `Suggested: ${unknownTxSuggestion.categoryName}`}
                                        </strong>
                                        <span style={{ color: 'var(--text-muted)', marginLeft: 8 }}>
                                          {singleUnsure
                                            ? `${unknownTxSuggestion.reasoning ? `${unknownTxSuggestion.reasoning} ` : ''}Please pick the exact class manually.`
                                            : unknownTxSuggestion.reasoning}
                                        </span>
                                      </div>
                                      {!singleUnsure && (
                                        <Button
                                          variant="primary"
                                          size="sm"
                                          icon={<Check size={12} />}
                                          onClick={() => {
                                            void applyClassificationToIds([item.id], {
                                              classificationStatus: 'confirmed',
                                              categoryId: unknownTxSuggestion.categoryId,
                                              categoryName: unknownTxSuggestion.categoryName,
                                              classificationType: unknownTxSuggestion.classificationType,
                                              pitBucket: unknownTxSuggestion.pitBucket,
                                              userExplanation: unknownTxPrompt.trim(),
                                            });
                                            setUnknownTxId(null);
                                            setUnknownTxSuggestion(null);
                                          }}
                                        >
                                          Confirm
                                        </Button>
                                      )}
                                    </div>
                                  );
                                })()}
                              </div>
                            )}
                          </div>
                        );
                      })}
                    </div>
                    );
                  })()}
                </Card>
              );
            })}
          </div>
        </>
      )}

      {/* Floating Classification Confirmation Toast */}
      {classifyToast && (
        <div
          key={classifyToast.id}
          role="status"
          aria-live="polite"
          style={{
            position: 'fixed',
            bottom: 24,
            left: '50%',
            transform: 'translateX(-50%)',
            zIndex: 1200,
            maxWidth: 'calc(100vw - 32px)',
            padding: '11px 16px',
            borderRadius: 12,
            background: classifyToast.kind === 'success' ? '#064e3b' : '#1e293b',
            border: `1px solid ${classifyToast.kind === 'success' ? '#10b981' : '#475569'}`,
            color: '#ffffff',
            boxShadow: '0 12px 32px rgba(0, 0, 0, 0.45)',
            display: 'flex',
            alignItems: 'center',
            gap: 10,
            fontSize: 13,
            fontWeight: 600,
          }}
        >
          <CheckCircle2 size={17} color={classifyToast.kind === 'success' ? '#34d399' : '#94a3b8'} style={{ flexShrink: 0 }} />
          <span style={{ lineHeight: 1.35 }}>{classifyToast.message}</span>
          {classifyToast.undoIds && classifyToast.undoIds.length > 0 && (
            <button
              type="button"
              onClick={() => {
                const ids = classifyToast.undoIds!;
                setClassifyToast(null);
                void handleReverseClassification(ids);
              }}
              style={{
                padding: '4px 10px',
                borderRadius: 7,
                background: 'rgba(255, 255, 255, 0.14)',
                border: '1px solid rgba(255, 255, 255, 0.25)',
                color: '#ffffff',
                fontSize: 12,
                fontWeight: 700,
                cursor: 'pointer',
                flexShrink: 0,
              }}
            >
              Undo
            </button>
          )}
          <button
            type="button"
            onClick={() => setClassifyToast(null)}
            aria-label="Dismiss notification"
            style={{
              background: 'none',
              border: 'none',
              color: 'rgba(255, 255, 255, 0.7)',
              cursor: 'pointer',
              padding: 2,
              display: 'flex',
              flexShrink: 0,
            }}
          >
            <X size={14} />
          </button>
        </div>
      )}
    </div>
  );
}
