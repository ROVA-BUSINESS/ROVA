import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { Plus, FileText, CircleAlert as AlertCircle, CircleCheck as CheckCircle, Clock, Info, X, Download, Landmark, Code, ArrowUpRight, Sparkles, Upload, BookOpen, MapPin, Compass } from 'lucide-react';
import { supabase, type Employee, type FixedAssetRecord, type Invoice, type TaxRecord, type Transaction, type WhtCreditNoteRecord } from '../lib/supabase';
import { queryClient } from '../lib/queryClient';
import { useAuth } from '../contexts/AuthContext';
import { useTheme } from '../contexts/ThemeContext';
import { formatCurrency, formatDate } from '../lib/format';
import { downloadCSV, exportToCSV } from '../lib/export';
import Button from '../components/ui/Button';
import Badge from '../components/ui/Badge';
import Modal from '../components/ui/Modal';
import Input from '../components/ui/Input';
import { useMobile } from '../hooks/useMobile';
import { runTaxSavingsFinder } from '../lib/taxSavingsFinder';
import { TaxSavingsFinderPanel } from '../components/tax/TaxSavingsFinderPanel';
import MonthlyVatReturnModal from '../components/tax/MonthlyVatReturnModal';
import WhtScheduleModal from '../components/tax/WhtScheduleModal';
import CgtCalculatorModal from '../components/tax/CgtCalculatorModal';
import StampDutyModal from '../components/tax/StampDutyModal';
import PresumptiveTaxModal from '../components/tax/PresumptiveTaxModal';
import CacAnnualReturnsModal from '../components/tax/CacAnnualReturnsModal';
import TccReadinessModal from '../components/tax/TccReadinessModal';
import StateTaxGuideModal from '../components/tax/StateTaxGuideModal';
import TaxFilingPortalTab, { type PortalId } from '../components/tax/TaxFilingPortalTab';
import { openTaxPortalSideBySide } from '../lib/taxPortalLauncher';
import { resolveStateTaxGuide, type FilingGuideCategory } from '../config/stateTaxDirectory';
import { downloadRovaPayrollWorkbook } from '../lib/rovaPayrollWorkbook';
import { exportLirsMonthlyPayeCSV, exportLirsAnnualFormH1CSV } from '../lib/lirsExport';
import { BUILTIN_STATE_PAYE_TEMPLATES, buildUniversalPayeDataset, exportPayeByTemplate } from '../lib/payeTemplateEngine';
import { DEFAULT_TAX_RULE_VERSIONS } from '../lib/payrollRuleEngine';
import TaxDeadlineBanner, { TAX_SECTION_COMING_SOON, isTaxSectionGatedForUser } from '../components/tax/TaxDeadlineBanner';
import TaxFinderModal from '../components/tax/TaxFinderModal';
import TaxGuidedWorkflowsSection from '../components/tax/TaxGuidedWorkflowsSection';
import {
  loadTaxWorkflowState,
  saveTaxWorkflowState,
  type FinderEntitySetup,
  type PersistedTaxWorkflowState,
  type TaxFinderAnswers,
  type TaxRecommendation,
  type TaxWorkflowCategory,
} from '../config/taxYearConfig';

const NGN_TAX_TYPES = [
  {
    value: 'VAT',
    name: 'Value Added Tax',
    short: 'VAT (7.5%)',
    description: 'Charged on goods and services supplied in Nigeria. Businesses with annual turnover ≥ ₦25M must register for VAT. File monthly returns by 21st of the following month.',
    rate: '7.5%',
    authority: 'NRS',
    deadline: '21st of following month',
  },
  {
    value: 'PIT',
    name: 'Personal Income Tax (PAYE)',
    short: 'PIT / PAYE (Progressive 7–24%)',
    description: 'Tax on individuals and employees. Employers must deduct PAYE from employee salaries and remit monthly. Rate is progressive: 7% on first ₦300k up to 24% above ₦3.2M.',
    rate: 'Progressive 7–24%',
    authority: 'SIRS / FIRS',
    deadline: '10th of following month (PAYE)',
  },
  {
    value: 'CIT',
    name: 'Company Income Tax',
    short: 'CIT (0% / 27.5% + 4% Dev Levy)',
    description: 'Tax on company profits under NTA 2025. Qualifying small companies (turnover ≤ ₦100M and gross fixed assets ≤ ₦250M, excluding professional firms) pay 0%. Standard companies pay 27.5% CIT + 4% Harmonized Development Levy. File annually within 6 months of year-end.',
    rate: '0% / 27.5% + 4% Levy',
    authority: 'NRS',
    deadline: '6 months after year-end',
  },
  {
    value: 'WHT',
    name: 'Withholding Tax',
    short: 'WHT (5–10%)',
    description: 'Deducted at source when making payments to suppliers/contractors. 5% on rent, 10% on dividends/interest/royalties, 5–10% on contracts. Remit by 21st of following month.',
    rate: '5–10%',
    authority: 'FIRS / SIRS',
    deadline: '21st of following month',
  },
  {
    value: 'CGT',
    name: 'Capital Gains Tax',
    short: 'CGT (10%)',
    description: 'Charged at 10% on gains from disposal of capital assets including land, buildings, and shares. File and pay within 30 days of asset disposal.',
    rate: '10%',
    authority: 'NRS',
    deadline: '30 days after disposal',
  },
  {
    value: 'other',
    name: 'Stamp Duty / NITDA Levy / Other',
    short: 'Other Levies',
    description: 'Includes Stamp Duty on documents and electronic transactions, NITDA levy (1% of profit after tax for eligible companies), and other regulatory levies.',
    rate: 'Varies',
    authority: 'FIRS / CBN',
    deadline: 'Varies',
  },
];

const PIT_BRACKETS = [
  { min: 0, max: 300000, rate: 0.07 },
  { min: 300000, max: 600000, rate: 0.11 },
  { min: 600000, max: 1100000, rate: 0.15 },
  { min: 1100000, max: 1600000, rate: 0.19 },
  { min: 1600000, max: 3200000, rate: 0.21 },
  { min: 3200000, max: Infinity, rate: 0.24 },
];

function calcPIT(income: number): number {
  let tax = 0;
  let remaining = income;
  for (const b of PIT_BRACKETS) {
    if (remaining <= 0) break;
    const taxable = Math.min(remaining, b.max - b.min);
    tax += taxable * b.rate;
    remaining -= taxable;
  }
  return tax;
}

function calcCIT(taxableProfit: number, turnover?: number): number {
  if ((turnover ?? taxableProfit) <= 100_000_000) return 0;
  return Math.max(0, taxableProfit) * 0.275 + Math.max(0, taxableProfit) * 0.04;
}

function citLabel(income: number): string {
  if (income <= 100_000_000) return 'Small Company (0% · NTA 2025)';
  return 'Standard (27.5% CIT + 4% Dev Levy)';
}

function computeTax(grossIncome: number, deductions: number, taxType: TaxRecord['tax_type']): { taxable: number; tax: number } {
  const taxable = Math.max(0, grossIncome - deductions);
  switch (taxType) {
    case 'PIT': return { taxable, tax: calcPIT(taxable) };
    case 'VAT': return { taxable: grossIncome, tax: grossIncome * 0.075 };
    case 'CIT': return { taxable, tax: calcCIT(taxable) };
    case 'WHT': return { taxable: grossIncome, tax: grossIncome * 0.10 };
    case 'CGT': return { taxable, tax: taxable * 0.10 };
    default: return { taxable, tax: 0 };
  }
}

export default function TaxPage() {
  const navigate = useNavigate();
  const location = useLocation();
  const { user, profile } = useAuth();
  const { theme } = useTheme();
  const isDark = theme === 'dark';
  const isMobile = useMobile(1024);
  const isSmall = useMobile(640);

  const [forcePublicPreview, setForcePublicPreview] = useState(false);
  const isTesterUnlocked = TAX_SECTION_COMING_SOON && !isTaxSectionGatedForUser(user?.email, location.search);
  const isComingSoonGated = forcePublicPreview || isTaxSectionGatedForUser(user?.email, location.search);

  const [records, setRecords] = useState<TaxRecord[]>([]);
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [invoices, setInvoices] = useState<Invoice[]>([]);
  const [employees, setEmployees] = useState<Employee[]>([]);
  const [fixedAssets, setFixedAssets] = useState<FixedAssetRecord[]>([]);
  const [whtNotes, setWhtNotes] = useState<WhtCreditNoteRecord[]>([]);
  const [showSavingsFinder, setShowSavingsFinder] = useState(false);
  const [loading, setLoading] = useState(true);
  const [showModal, setShowModal] = useState(false);
  const [showVatModal, setShowVatModal] = useState(false);
  const [showWhtModal, setShowWhtModal] = useState(false);
  const [showCgtModal, setShowCgtModal] = useState(false);
  const [showStampModal, setShowStampModal] = useState(false);
  const [showPresumptiveModal, setShowPresumptiveModal] = useState(false);
  const [showCacModal, setShowCacModal] = useState(false);
  const [showTccModal, setShowTccModal] = useState(false);
  const [showStateGuideModal, setShowStateGuideModal] = useState(false);
  const [showTaxFinder, setShowTaxFinder] = useState(false);
  const [expandedWorkflowCategory, setExpandedWorkflowCategory] = useState<TaxWorkflowCategory | null>(null);
  const currentTaxYear = new Date().getFullYear();
  const [workflowState, setWorkflowState] = useState<PersistedTaxWorkflowState>(() =>
    loadTaxWorkflowState(user?.id, currentTaxYear, {
      state: (profile as any)?.state || 'Lagos',
      tin: (profile as any)?.tin || (profile as any)?.tax_id || '',
      rcBn: profile?.rc_bn_number || '',
      registrationType: profile?.registration_type,
    })
  );

  useEffect(() => {
    if (user?.id) {
      setWorkflowState(
        loadTaxWorkflowState(user.id, currentTaxYear, {
          state: (profile as any)?.state || 'Lagos',
          tin: (profile as any)?.tin || (profile as any)?.tax_id || '',
          rcBn: profile?.rc_bn_number || '',
          registrationType: profile?.registration_type,
        })
      );
    }
  }, [user?.id, currentTaxYear, profile?.rc_bn_number, profile?.registration_type]);

  function updateWorkflowState(updater: (prev: PersistedTaxWorkflowState) => PersistedTaxWorkflowState) {
    setWorkflowState((prev) => {
      const next = updater(prev);
      saveTaxWorkflowState(user?.id, currentTaxYear, next);
      return next;
    });
  }

  function handleApplyFinderRecommendations(
    answers: TaxFinderAnswers,
    recommendations: TaxRecommendation[],
    startCategory?: TaxWorkflowCategory
  ) {
    const recCats = recommendations.map((r) => r.category);
    const reasonMap: Partial<Record<TaxWorkflowCategory, string>> = {};
    for (const r of recommendations) reasonMap[r.category] = r.reason;

    updateWorkflowState((prev) => {
      const isLtd = answers.entitySetup === 'ltd_plc';
      const isNgo = answers.entitySetup === 'ngo_it';
      const isDormant = answers.revenueTier === 'dormant';
      const isHighRev = answers.revenueTier === 'above_100m';

      return {
        ...prev,
        finder: answers,
        recommendedCategories: recCats,
        recommendationReasons: reasonMap,
        pit: {
          ...prev.pit,
        },
        cit: {
          ...prev.cit,
          corporateType: isNgo ? 'ngo_it' : 'ltd_plc',
          isActive: isDormant ? 'no' : 'yes',
          isProfessionalServices: answers.isProfessionalServices ? 'yes' : 'no',
        },
        vat: {
          ...prev.vat,
          isVatRegisteredOrAboveThreshold: isHighRev ? 'yes' : prev.vat.isVatRegisteredOrAboveThreshold,
        },
        wht: {
          ...prev.wht,
          paidEligibleVendorsThisMonth: answers.whoDoYouPay.includes('contractors_vendors') ? 'yes' : 'no',
        },
        cac: {
          ...prev.cac,
          entityKind: isLtd ? 'ltd' : isNgo ? 'it' : 'bn',
        },
      };
    });

    if (startCategory) {
      setTaxView('overview');
      setExpandedWorkflowCategory(startCategory);
      setTimeout(() => {
        document.getElementById(`tax-workflow-${startCategory}`)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }, 80);
    }
  }
  const [taxView, setTaxView] = useState<'overview' | 'portal'>('overview');
  const [selectedPortalId, setSelectedPortalId] = useState<PortalId>('cit_nrs');
  const [selectedPortalState, setSelectedPortalState] = useState<string>('');
  const [portalAutoStart, setPortalAutoStart] = useState<boolean>(false);

  function launchGuidedPortal(portalId: PortalId, portalUrl: string, stateName?: string) {
    setSelectedPortalId(portalId);
    if (stateName) setSelectedPortalState(stateName);
    setPortalAutoStart(true);
    setTaxView('portal');
    openTaxPortalSideBySide(portalUrl);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }
  const [showGuide, setShowGuide] = useState(false);
  const [comingSoonNotice, setComingSoonNotice] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  function triggerComingSoon(label?: string) {
    const clean = (label || '').replace(/\s+/g, ' ').trim().slice(0, 60);
    setComingSoonNotice(
      clean
        ? `${clean}: Coming Out 2027. ROVA Tax Filing & Compliance tools are launching in 2027.`
        : 'Coming Out 2027. ROVA Tax Filing & Compliance tools are launching in 2027.'
    );
  }

  function guardTaxAction(label: string, fn: () => void) {
    if (isComingSoonGated) {
      triggerComingSoon(label);
      return;
    }
    fn();
  }

  const [payeExportState, setPayeExportState] = useState<'LAGOS' | 'KANO' | 'FCT' | 'RIVERS' | 'OGUN'>('LAGOS');

  function handleExportStatePaye(kind: 'monthly_paye' | 'form_h1') {
    if (payeExportState === 'LAGOS') {
      if (kind === 'monthly_paye') exportLirsMonthlyPayeCSV(employees);
      else exportLirsAnnualFormH1CSV(employees);
      return;
    }
    const prefixMap: Record<'KANO' | 'FCT' | 'RIVERS' | 'OGUN', string> = {
      KANO: 'kirs',
      FCT: 'fctirs',
      RIVERS: 'rirs',
      OGUN: 'ogirs',
    };
    const suffix = kind === 'monthly_paye' ? 'monthly-paye-standard' : 'form-h1-standard';
    const tpl = BUILTIN_STATE_PAYE_TEMPLATES.find((t) => t.id === `${prefixMap[payeExportState]}-${suffix}`);
    if (!tpl) return;
    const { rows } = buildUniversalPayeDataset(employees, kind, DEFAULT_TAX_RULE_VERSIONS[0]);
    const period = kind === 'monthly_paye' ? new Date().toISOString().slice(0, 7) : String(new Date().getFullYear());
    exportPayeByTemplate(rows, tpl, 'csv', profile?.business_name || profile?.full_name || 'Your Company Ltd', period);
  }
  const [form, setForm] = useState({
    tax_type: 'VAT' as TaxRecord['tax_type'],
    period_start: new Date(new Date().getFullYear(), 0, 1).toISOString().split('T')[0],
    period_end: new Date().toISOString().split('T')[0],
    gross_income: '',
    deductions: '0',
    due_date: '',
    notes: '',
  });

  function handleExportPayeTemplate(kind: 'monthly' | 'form_h1') {
    const activeEmps = employees.filter((e) => e.status !== 'terminated');
    const year = new Date().getFullYear();
    const monthLabel = `${year}-${String(new Date().getMonth() + 1).padStart(2, '0')}`;
    const multiplier = kind === 'form_h1' ? 12 : 1;

    const rows =
      activeEmps.length > 0
        ? activeEmps.map((e, idx) => {
            const gross = (Number(e.gross_salary) || 0) * multiplier;
            const pensionRate = Number(e.pension_rate ?? 8) / 100;
            const payeRate = Number(e.paye_rate ?? 7.5) / 100;
            const pension = gross * pensionRate;
            const nhf = gross * 0.025;
            const taxable = Math.max(0, gross - pension - nhf);
            const paye = gross * payeRate;
            return {
              SN: idx + 1,
              Staff_Name: e.full_name,
              Payer_ID_Or_TIN: '',
              Designation: e.role || 'Staff',
              Department: e.department || 'General',
              Period: kind === 'form_h1' ? `FY ${year} (Form H1)` : monthLabel,
              Gross_Emoluments_NGN: gross.toFixed(2),
              Pension_8Pct_NGN: pension.toFixed(2),
              NHF_2_5Pct_NGN: nhf.toFixed(2),
              NHIS_NGN: '0.00',
              Life_Assurance_NGN: '0.00',
              Taxable_Income_NGN: taxable.toFixed(2),
              PAYE_Tax_Deducted_NGN: paye.toFixed(2),
            };
          })
        : [
            {
              SN: 1,
              Staff_Name: 'Sample Employee Name',
              Payer_ID_Or_TIN: 'N-0000000',
              Designation: 'Role',
              Department: 'General',
              Period: kind === 'form_h1' ? `FY ${year} (Form H1)` : monthLabel,
              Gross_Emoluments_NGN: '0.00',
              Pension_8Pct_NGN: '0.00',
              NHF_2_5Pct_NGN: '0.00',
              NHIS_NGN: '0.00',
              Life_Assurance_NGN: '0.00',
              Taxable_Income_NGN: '0.00',
              PAYE_Tax_Deducted_NGN: '0.00',
            },
          ];

    exportToCSV(
      rows,
      kind === 'form_h1' ? `rova-paye-form-h1-${year}` : `rova-paye-monthly-schedule-${monthLabel}`
    );
  }

  useEffect(() => {
    if (user?.id) loadData(false);
  }, [user?.id]);

  async function loadData(forceRefresh = true) {
    if (!user?.id) return;
    const cacheKey = ['tax', user.id, 'bundle'] as const;
    const cached = queryClient.getQueryData<any>(cacheKey);

    if (cached && !forceRefresh) {
      setRecords(cached.records);
      setTransactions(cached.transactions);
      setInvoices(cached.invoices);
      setEmployees(cached.employees);
      setFixedAssets(cached.fixedAssets);
      setWhtNotes(cached.whtNotes);
      setLoading(false);
    } else if (!cached) {
      setLoading(true);
    }

    if (forceRefresh) {
      await queryClient.invalidateQueries({ queryKey: cacheKey });
    }

    const bundle = await queryClient.fetchQuery({
      queryKey: cacheKey,
      staleTime: 90 * 1000,
      gcTime: 15 * 60 * 1000,
      queryFn: async () => {
        const [taxRes, txRes, invRes, empRes, faRes, whtRes] = await Promise.all([
          supabase.from('tax_records').select('*').eq('user_id', user.id).order('created_at', { ascending: false }),
          supabase.from('transactions').select('*, category:categories(*)').eq('user_id', user.id),
          supabase.from('invoices').select('*').eq('user_id', user.id),
          supabase.from('employees').select('*').eq('user_id', user.id),
          supabase.from('fixed_assets').select('*').eq('user_id', user.id),
          supabase.from('wht_credit_notes').select('*').eq('user_id', user.id),
        ]);
        return {
          records: taxRes.data || [],
          transactions: txRes.data || [],
          invoices: invRes.data || [],
          employees: empRes.data || [],
          fixedAssets: faRes.data || [],
          whtNotes: whtRes.data || [],
        };
      },
    });

    setRecords(bundle.records);
    setTransactions(bundle.transactions);
    setInvoices(bundle.invoices);
    setEmployees(bundle.employees);
    setFixedAssets(bundle.fixedAssets);
    setWhtNotes(bundle.whtNotes);
    setLoading(false);
  }

  const totalIncome = transactions.filter(t => t.type === 'income').reduce((s, t) => s + t.amount, 0);
  const totalExpense = transactions.filter(t => t.type === 'expense').reduce((s, t) => s + t.amount, 0);
  const netProfit = totalIncome - totalExpense;
  const estimatedCIT = calcCIT(Math.max(0, netProfit), totalIncome);
  const outstandingLiability = records.filter(r => r.status === 'pending' || r.status === 'overdue').reduce((s, r) => s + r.calculated_tax - r.paid_tax, 0);

  const taxSavingsReport = useMemo(() => {
    return runTaxSavingsFinder({
      transactions,
      invoices,
      employees,
      fixedAssets,
      whtCreditNotes: whtNotes,
      turnover: totalIncome,
      grossFixedAssets: fixedAssets.reduce((s, a) => s + (Number(a.historical_cost) || 0), 0),
      pbt: netProfit,
    });
  }, [transactions, invoices, employees, fixedAssets, whtNotes, totalIncome, netProfit]);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setSaving(true);
    const gross = Number(form.gross_income) || totalIncome;
    const deductions = Number(form.deductions) || 0;
    const { taxable, tax } = computeTax(gross, deductions, form.tax_type);
    const { error } = await supabase.from('tax_records').insert({
      user_id: user!.id,
      tax_type: form.tax_type,
      period_start: form.period_start,
      period_end: form.period_end,
      gross_income: gross,
      deductions,
      taxable_income: taxable,
      calculated_tax: tax,
      paid_tax: 0,
      due_date: form.due_date || null,
      notes: form.notes,
      status: 'pending',
    });
    setSaving(false);
    if (!error) { setShowModal(false); loadData(); }
  }

  async function updateStatus(id: string, status: TaxRecord['status']) {
    await supabase.from('tax_records').update({ status }).eq('id', id);
    setRecords(prev => prev.map(r => r.id === id ? { ...r, status } : r));
  }

  const selectedTaxInfo = NGN_TAX_TYPES.find(t => t.value === form.tax_type);
  const previewGross = Number(form.gross_income) || 0;
  const previewTax = previewGross > 0 ? computeTax(previewGross, Number(form.deductions) || 0, form.tax_type).tax : null;

  // Color tokens matching BillingPage aesthetic
  const colors = {
    cardBg: isDark ? '#141417' : '#ffffff',
    cardBorder: isDark ? '1px solid rgba(255, 255, 255, 0.08)' : '1px solid rgba(0, 0, 0, 0.07)',
    cardShadow: isDark ? '0 4px 20px rgba(0,0,0,0.3)' : '0 2px 14px rgba(0,0,0,0.03)',
    pillBg: isDark ? '#1f1f23' : '#f4f5f7',
    pillBorder: isDark ? '1px solid rgba(255, 255, 255, 0.08)' : '1px solid rgba(0, 0, 0, 0.08)',
    textPrimary: isDark ? '#fafafa' : '#111827',
    textSecondary: isDark ? '#a1a1aa' : '#64748b',
    textMuted: isDark ? '#71717a' : '#94a3b8',
    tableHeaderBg: isDark ? '#1b1b1f' : '#f8fafc',
    purpleBadge: isDark ? 'rgba(147, 51, 234, 0.16)' : '#f3e8ff',
    purpleText: isDark ? '#c084fc' : '#7c3aed',
    greenBadge: isDark ? 'rgba(34, 197, 94, 0.16)' : '#ecfdf5',
    greenText: isDark ? '#4ade80' : '#059669',
    redBadge: isDark ? 'rgba(239, 68, 68, 0.16)' : '#fef2f2',
    redText: isDark ? '#f87171' : '#dc2626',
    amberBadge: isDark ? 'rgba(245, 158, 11, 0.16)' : '#fffbeb',
    amberText: isDark ? '#fbbf24' : '#d97706',
    blueBadge: isDark ? 'rgba(59, 130, 246, 0.16)' : '#eff6ff',
    blueText: isDark ? '#60a5fa' : '#2563eb',
    primaryBtnBg: isDark ? '#ffffff' : '#111827',
    primaryBtnText: isDark ? '#111827' : '#ffffff',
  };

  function getStatusStyle(status: TaxRecord['status']) {
    if (status === 'paid') return { bg: colors.greenBadge, color: colors.greenText };
    if (status === 'filed') return { bg: colors.blueBadge, color: colors.blueText };
    if (status === 'overdue') return { bg: colors.redBadge, color: colors.redText };
    return { bg: colors.amberBadge, color: colors.amberText };
  }

  return (
    <div
      onClickCapture={(e) => {
        if (!isComingSoonGated) return;
        const target = e.target as HTMLElement | null;
        if (!target || target.closest('[data-coming-soon-dismiss="true"]')) return;
        const interactive = target.closest('button, a, summary');
        if (interactive) {
          e.preventDefault();
          e.stopPropagation();
          const label = (interactive.textContent || '').replace(/\s+/g, ' ').trim().slice(0, 60);
          setComingSoonNotice(
            label
              ? `${label}: Coming Out 2027. ROVA Tax Filing & Compliance tools are launching in 2027.`
              : 'Coming Out 2027. ROVA Tax Filing & Compliance tools are launching in 2027.'
          );
        }
      }}
      style={{ maxWidth: 1040, margin: '0 auto', padding: isMobile ? '16px 14px 100px' : '24px 20px 100px', animation: 'fadeIn 0.25s ease' }}
    >
      {isTesterUnlocked && (
        <div
          data-coming-soon-dismiss="true"
          style={{
            marginBottom: 14,
            padding: '10px 14px',
            borderRadius: 12,
            background: isComingSoonGated ? 'rgba(245,158,11,0.12)' : 'rgba(16,185,129,0.12)',
            border: `1px solid ${isComingSoonGated ? 'rgba(245,158,11,0.35)' : 'rgba(16,185,129,0.35)'}`,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            flexWrap: 'wrap',
            gap: 10,
            fontSize: 12.5,
          }}
        >
          <span>
            {isComingSoonGated
              ? 'Previewing Public "Coming Out 2027" Gate: all other accounts currently see Coming Out 2027 on Tax Hub.'
              : 'Admin Mode Unlocked (davidomoniyi33@gmail.com): all other accounts see "Coming Out 2027".'}
          </span>
          <button
            type="button"
            data-coming-soon-dismiss="true"
            onClick={() => setForcePublicPreview((v) => !v)}
            style={{
              padding: '5px 10px',
              borderRadius: 8,
              border: colors.cardBorder,
              background: colors.cardBg,
              color: colors.textPrimary,
              fontSize: 11.5,
              fontWeight: 700,
              cursor: 'pointer',
            }}
          >
            {isComingSoonGated ? 'Back to Admin Mode' : 'Preview Public 2027 Lock'}
          </button>
        </div>
      )}

      {isComingSoonGated && comingSoonNotice && (
        <div
          role="status"
          aria-live="polite"
          style={{
            position: 'fixed',
            bottom: 24,
            left: '50%',
            transform: 'translateX(-50%)',
            zIndex: 1300,
            maxWidth: 'min(560px, calc(100vw - 32px))',
            padding: '12px 16px',
            borderRadius: 14,
            background: isDark ? '#271e0b' : '#fffbeb',
            border: `1px solid ${isDark ? 'rgba(245,158,11,0.5)' : 'rgba(217,119,6,0.45)'}`,
            color: colors.amberText,
            boxShadow: '0 12px 32px rgba(0, 0, 0, 0.35)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 12,
            fontSize: 13,
            fontWeight: 600,
          }}
        >
          <span style={{ lineHeight: 1.4 }}>{comingSoonNotice}</span>
          <button
            type="button"
            data-coming-soon-dismiss="true"
            onClick={() => setComingSoonNotice(null)}
            aria-label="Dismiss coming soon notice"
            style={{ background: 'none', border: 'none', color: colors.amberText, cursor: 'pointer', padding: 2, display: 'flex', flexShrink: 0 }}
          >
            <X size={15} />
          </button>
        </div>
      )}
      
      {/* ── Hero / Banner Header matching BillingPage ── */}
      <div style={{
        borderRadius: 22,
        padding: isMobile ? '28px 20px' : '36px 36px',
        marginBottom: 28,
        position: 'relative',
        overflow: 'hidden',
        background: isDark
          ? 'linear-gradient(135deg, rgba(245, 158, 11, 0.12) 0%, rgba(102, 45, 145, 0.18) 50%, rgba(16, 185, 129, 0.10) 100%), #141417'
          : 'linear-gradient(135deg, #fef3c7 0%, #ffedd5 40%, #ecfdf5 100%)',
        border: colors.cardBorder,
        boxShadow: colors.cardShadow,
      }}>
        {/* Subtle decorative grid mesh background */}
        <div style={{
          position: 'absolute',
          inset: 0,
          backgroundImage: isDark
            ? 'radial-gradient(rgba(255,255,255,0.06) 1px, transparent 1px)'
            : 'radial-gradient(rgba(0,0,0,0.05) 1px, transparent 1px)',
          backgroundSize: '18px 18px',
          pointerEvents: 'none',
        }} />

        <div style={{ position: 'relative', zIndex: 1, display: 'flex', flexDirection: isMobile ? 'column' : 'row', alignItems: isMobile ? 'flex-start' : 'flex-end', justifyContent: 'space-between', gap: 20 }}>
          <div style={{ maxWidth: 560 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap', marginBottom: 8 }}>
              <h1 style={{
                fontSize: isMobile ? 28 : 34,
                fontWeight: 800,
                color: colors.textPrimary,
                letterSpacing: '-0.03em',
                margin: 0,
                lineHeight: 1.15,
              }}>
                Tax &amp; Compliance
              </h1>
              {isComingSoonGated && (
                <span style={{
                  padding: '4px 10px',
                  borderRadius: 999,
                  fontSize: 11,
                  fontWeight: 800,
                  textTransform: 'uppercase',
                  letterSpacing: '0.04em',
                  background: colors.amberBadge,
                  color: colors.amberText,
                  border: `1px solid ${isDark ? 'rgba(245,158,11,0.4)' : 'rgba(217,119,6,0.35)'}`,
                }}>
                  Coming Out 2027
                </span>
              )}
            </div>
            <p style={{
              fontSize: 14,
              color: colors.textSecondary,
              margin: 0,
              lineHeight: 1.55,
              fontWeight: 500,
            }}>
              Nigeria Tax Act 2025 (NTA 2025) &amp; NRS self-filing compliance: calculate, track, and file all in one place.
            </p>
          </div>

          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', width: isMobile ? '100%' : 'auto' }}>
            <button
              type="button"
              onClick={() => setShowTaxFinder(true)}
              style={{
                display: 'inline-flex', alignItems: 'center', gap: 6,
                padding: '9px 14px', borderRadius: 12,
                background: isDark ? 'rgba(124,58,237,0.16)' : 'rgba(124,58,237,0.08)',
                border: '1.5px solid var(--accent-primary)', color: colors.purpleText,
                fontSize: 12.5, fontWeight: 700, cursor: 'pointer',
              }}
            >
              <Compass size={14} /> Don't know what to file?
            </button>

            <button
              type="button"
              onClick={() => setShowGuide(true)}
              style={{
                display: 'inline-flex', alignItems: 'center', gap: 6,
                padding: '9px 14px', borderRadius: 12,
                background: isDark ? 'rgba(20,20,23,0.75)' : 'rgba(255,255,255,0.85)',
                border: colors.cardBorder, color: colors.textPrimary,
                fontSize: 12.5, fontWeight: 600, cursor: 'pointer', backdropFilter: 'blur(6px)',
              }}
            >
              <Info size={14} /> Tax Guide
            </button>

            <button
              type="button"
              onClick={() => setShowStateGuideModal(true)}
              style={{
                display: 'inline-flex', alignItems: 'center', gap: 6,
                padding: '9px 14px', borderRadius: 12,
                background: isDark ? 'rgba(20,20,23,0.75)' : 'rgba(255,255,255,0.85)',
                border: colors.cardBorder, color: colors.textPrimary,
                fontSize: 12.5, fontWeight: 600, cursor: 'pointer', backdropFilter: 'blur(6px)',
              }}
            >
              <MapPin size={14} color={colors.purpleText} /> State Filing Guides (37 States)
            </button>

            <button
              type="button"
              onClick={() => navigate('/app/tax/automation-studio')}
              style={{
                display: 'inline-flex', alignItems: 'center', gap: 6,
                padding: '9px 14px', borderRadius: 12,
                background: isDark ? 'rgba(20,20,23,0.75)' : 'rgba(255,255,255,0.85)',
                border: colors.cardBorder, color: colors.textPrimary,
                fontSize: 12.5, fontWeight: 600, cursor: 'pointer', backdropFilter: 'blur(6px)',
              }}
            >
              <Code size={14} /> Tax Auto-Filer
            </button>

            <button
              type="button"
              onClick={() => {
                const rows = records.map(r => [r.period_start, r.period_end, r.tax_type, r.gross_income, r.deductions, r.taxable_income, r.calculated_tax, r.paid_tax, r.status, r.due_date || '']);
                downloadCSV(`tax-records-${new Date().getFullYear()}.csv`, ['Period Start', 'Period End', 'Tax Type', 'Gross Income', 'Deductions', 'Taxable Income', 'Calculated Tax', 'Paid Tax', 'Status', 'Due Date'], rows);
              }}
              style={{
                display: 'inline-flex', alignItems: 'center', gap: 6,
                padding: '9px 14px', borderRadius: 12,
                background: isDark ? 'rgba(20,20,23,0.75)' : 'rgba(255,255,255,0.85)',
                border: colors.cardBorder, color: colors.textPrimary,
                fontSize: 12.5, fontWeight: 600, cursor: 'pointer', backdropFilter: 'blur(6px)',
              }}
            >
              <Download size={14} /> Export CSV
            </button>

            <button
              type="button"
              onClick={() => setShowModal(true)}
              style={{
                display: 'inline-flex', alignItems: 'center', gap: 6,
                padding: '9px 18px', borderRadius: 12,
                background: colors.primaryBtnBg, color: colors.primaryBtnText,
                border: 'none', fontSize: 12.5, fontWeight: 700, cursor: 'pointer',
              }}
            >
              <Plus size={14} /> New Tax Record
            </button>
          </div>
        </div>
      </div>

      {/* ── Tax Workspace View Switcher ──────────────── */}
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 12, marginBottom: 22 }}>
        <div
          style={{
            display: 'inline-flex',
            padding: 4,
            borderRadius: 12,
            background: isDark ? '#141418' : '#f1f5f9',
            border: colors.cardBorder,
            gap: 4,
          }}
        >
          <button
            type="button"
            onClick={() => setTaxView('overview')}
            style={{
              padding: '8px 16px',
              borderRadius: 9,
              fontSize: 13,
              fontWeight: 700,
              cursor: 'pointer',
              border: 'none',
              background: taxView === 'overview' ? 'linear-gradient(135deg, var(--accent-primary), #7c3aed)' : 'transparent',
              color: taxView === 'overview' ? '#ffffff' : colors.textSecondary,
              transition: 'all 0.15s',
            }}
          >
            Overview &amp; Tax Tools
          </button>
          <button
            type="button"
            onClick={() => setTaxView('portal')}
            style={{
              padding: '8px 16px',
              borderRadius: 9,
              fontSize: 13,
              fontWeight: 700,
              cursor: 'pointer',
              border: 'none',
              background: taxView === 'portal' ? 'linear-gradient(135deg, var(--accent-primary), #7c3aed)' : 'transparent',
              color: taxView === 'portal' ? '#ffffff' : colors.textSecondary,
              display: 'inline-flex',
              alignItems: 'center',
              gap: 6,
              transition: 'all 0.15s',
            }}
          >
            <Landmark size={14} /> Filing Portal (NRS / LIRS / CAC)
          </button>
        </div>
      </div>

      {taxView === 'portal' ? (
        <section style={{ marginBottom: 32 }}>
          <TaxFilingPortalTab
            isDark={isDark}
            onBack={() => setTaxView('overview')}
            businessName={profile?.business_name || profile?.full_name || ''}
            tin={workflowState.pit.payerId || workflowState.cit.nrsTaxId || (profile as any)?.tin || (profile as any)?.tax_id || ''}
            defaultState={selectedPortalState || workflowState.pit.state || (profile as any)?.state || ''}
            initialPortalId={selectedPortalId}
            autoStartStep={portalAutoStart}
            totalIncome={totalIncome}
            totalExpenses={totalExpense}
            netProfit={netProfit}
            estimatedCIT={estimatedCIT}
            outstandingLiability={outstandingLiability}
            savedCopyFields={[
              ...(workflowState.pit.taxpayerName
                ? [{ key: 'taxpayerName', label: 'Filing For', display: workflowState.pit.taxpayerName, raw: workflowState.pit.taxpayerName }]
                : []),
              ...(workflowState.pit.payerId
                ? [{ key: 'payerId', label: 'Payer ID / TIN', display: workflowState.pit.payerId, raw: workflowState.pit.payerId }]
                : []),
              ...(Number(workflowState.pit.salary) > 0
                ? [{ key: 'salary', label: 'Salary', display: formatCurrency(Number(workflowState.pit.salary)), raw: workflowState.pit.salary }]
                : []),
              ...(Number(workflowState.pit.commission) > 0
                ? [{ key: 'commission', label: 'Commission', display: formatCurrency(Number(workflowState.pit.commission)), raw: workflowState.pit.commission }]
                : []),
              ...(Number(workflowState.pit.tradeIncome) > 0
                ? [{ key: 'tradeIncome', label: 'Trade Income', display: formatCurrency(Number(workflowState.pit.tradeIncome)), raw: workflowState.pit.tradeIncome }]
                : []),
              ...(Number(workflowState.pit.fsRevenue) > 0
                ? [{ key: 'fsRevenue', label: 'Financial Statement Revenue', display: formatCurrency(Number(workflowState.pit.fsRevenue)), raw: workflowState.pit.fsRevenue || '' }]
                : []),
              ...(Number(workflowState.pit.fsExpenses) > 0
                ? [{ key: 'fsExpenses', label: 'Financial Statement Expenses', display: formatCurrency(Number(workflowState.pit.fsExpenses)), raw: workflowState.pit.fsExpenses || '' }]
                : []),
              ...(Number(workflowState.pit.fsNetProfit) > 0
                ? [{ key: 'fsNetProfit', label: 'Financial Statement Net Profit', display: formatCurrency(Number(workflowState.pit.fsNetProfit)), raw: workflowState.pit.fsNetProfit || '' }]
                : []),
              ...(Number(workflowState.pit.allowance) > 0
                ? [{ key: 'allowance', label: 'Allowance', display: formatCurrency(Number(workflowState.pit.allowance)), raw: workflowState.pit.allowance }]
                : []),
              ...(Number(workflowState.pit.foreignIncome) > 0
                ? [{ key: 'foreignIncome', label: 'Foreign Income', display: formatCurrency(Number(workflowState.pit.foreignIncome)), raw: workflowState.pit.foreignIncome }]
                : []),
              ...(Number(workflowState.pit.rentIncome) > 0
                ? [{ key: 'rentIncome', label: 'Rent Income', display: formatCurrency(Number(workflowState.pit.rentIncome)), raw: workflowState.pit.rentIncome }]
                : []),
              ...(workflowState.pit.accommAddress
                ? [{ key: 'accommAddress', label: 'Accommodation Address', display: workflowState.pit.accommAddress, raw: workflowState.pit.accommAddress }]
                : []),
              ...(workflowState.pit.ownerName
                ? [{ key: 'ownerName', label: 'Owner Name', display: workflowState.pit.ownerName, raw: workflowState.pit.ownerName }]
                : []),
              ...(workflowState.pit.ownerPayerId
                ? [{ key: 'ownerPayerId', label: 'Owner Payer ID', display: workflowState.pit.ownerPayerId, raw: workflowState.pit.ownerPayerId }]
                : []),
              ...(workflowState.pit.ownerAddress
                ? [{ key: 'ownerAddress', label: 'Owner Address', display: workflowState.pit.ownerAddress, raw: workflowState.pit.ownerAddress }]
                : []),
              ...(workflowState.pit.hasSupportStaff === 'yes' && workflowState.pit.staffFullName
                ? [{ key: 'staffFullName', label: `Support Staff (${workflowState.pit.staffRole || workflowState.pit.staffType})`, display: `${workflowState.pit.staffFullName} - ${formatCurrency(Number(workflowState.pit.staffIncomePaid) || 0)}`, raw: workflowState.pit.staffFullName }]
                : []),
              ...(workflowState.pit.assetType === 'property' && workflowState.pit.propertyAddress
                ? [{ key: 'property', label: 'Property Asset', display: `${workflowState.pit.propertyAddress} (${formatCurrency(Number(workflowState.pit.propertyValue) || 0)})`, raw: workflowState.pit.propertyAddress }]
                : []),
              ...(workflowState.pit.assetType === 'vehicle' && workflowState.pit.vehicleBrand
                ? [{ key: 'vehicle', label: 'Vehicle Asset', display: `${workflowState.pit.vehicleBrand} ${workflowState.pit.vehicleModel} (${workflowState.pit.vehicleYear})`, raw: `${workflowState.pit.vehicleBrand} ${workflowState.pit.vehicleModel}` }]
                : []),
              ...(workflowState.pit.assetType === 'other' && workflowState.pit.otherAssetDescription
                ? [{ key: 'otherAsset', label: 'Other Asset', display: `${workflowState.pit.otherAssetDescription} (${formatCurrency(Number(workflowState.pit.otherAssetValue) || 0)})`, raw: workflowState.pit.otherAssetDescription }]
                : []),
              ...(workflowState.pit.reliefLifeAssurance === 'yes' && workflowState.pit.lifeAssurancePremium
                ? [{ key: 'lifeAssurance', label: 'Life Assurance Premium', display: `${workflowState.pit.lifeAssuranceCompany || 'Life Assurance'} - ${formatCurrency(Number(workflowState.pit.lifeAssurancePremium) || 0)}`, raw: workflowState.pit.lifeAssurancePremium }]
                : []),
              ...(workflowState.pit.reliefNhis === 'yes' && workflowState.pit.nhisAmount
                ? [{ key: 'nhisAmount', label: 'NHIS Amount', display: formatCurrency(Number(workflowState.pit.nhisAmount) || 0), raw: workflowState.pit.nhisAmount }]
                : []),
              ...(workflowState.pit.reliefNps === 'yes' && workflowState.pit.npsTotalContribution
                ? [{ key: 'npsTotal', label: 'NPS Total Contribution', display: `${workflowState.pit.npsPfa || 'NPS'} - ${formatCurrency(Number(workflowState.pit.npsTotalContribution) || 0)}`, raw: workflowState.pit.npsTotalContribution }]
                : []),
              ...(workflowState.pit.reliefNhf === 'yes' && workflowState.pit.nhfAmount
                ? [{ key: 'nhfAmount', label: 'NHF Amount', display: formatCurrency(Number(workflowState.pit.nhfAmount) || 0), raw: workflowState.pit.nhfAmount }]
                : []),
              ...(workflowState.pit.reliefOwnerOccupiedInterest === 'yes' && workflowState.pit.mortgageTotalInterest
                ? [{ key: 'mortgageInterest', label: 'Mortgage Interest Paid', display: formatCurrency(Number(workflowState.pit.mortgageTotalInterest) || 0), raw: workflowState.pit.mortgageTotalInterest }]
                : []),
              ...(workflowState.pit.reliefVoluntaryPension === 'yes' && workflowState.pit.voluntaryPensionTotalContribution
                ? [{ key: 'voluntaryPension', label: 'Voluntary Pension', display: `${workflowState.pit.voluntaryPensionPfa || 'Voluntary Pension'} - ${formatCurrency(Number(workflowState.pit.voluntaryPensionTotalContribution) || 0)}`, raw: workflowState.pit.voluntaryPensionTotalContribution }]
                : []),
              ...(workflowState.cit.rcNumber
                ? [{ key: 'rcNumber', label: 'CAC RC Number', display: workflowState.cit.rcNumber, raw: workflowState.cit.rcNumber }]
                : []),
              ...(workflowState.cit.nrsTaxId
                ? [{ key: 'nrsTaxId', label: 'NRS Tax ID (TIN)', display: workflowState.cit.nrsTaxId, raw: workflowState.cit.nrsTaxId }]
                : []),
            ]}
            onOpenStateGuides={() => setShowStateGuideModal(true)}
            onGoToBilling={() => navigate('/app/billing')}
          />
        </section>
      ) : (
        <>
      {/* ── Interactive 6-Category Tax Onboarding & Action Workspaces ── */}
      <TaxGuidedWorkflowsSection
        workflowState={workflowState}
        onUpdateState={updateWorkflowState}
        expandedCategory={expandedWorkflowCategory}
        onExpandCategory={setExpandedWorkflowCategory}
        metrics={{
          turnover: totalIncome,
          expenses: totalExpense,
          netProfit,
          fixedAssetsTotal: fixedAssets.reduce((sum, a) => sum + (Number((a as any).purchase_cost ?? (a as any).cost ?? 0) || 0), 0),
          outputVat: invoices.reduce((sum, inv) => sum + (Number(inv.tax_amount) || 0), 0),
          inputVat: 0,
          whtCreditsTotal: whtNotes.reduce((sum, n) => sum + (Number((n as any).wht_amount ?? (n as any).amount ?? 0) || 0), 0),
          uncategorizedCount: transactions.filter((t) => !t.category_id && !t.ai_category).length,
          employees,
        }}
        onOpenPitWizard={() => {
          setExpandedWorkflowCategory(null);
          guardTaxAction('Start PIT Filing', () => navigate('/app/tax/pit/new'));
        }}
        onOpenCitWizard={() => {
          setExpandedWorkflowCategory(null);
          guardTaxAction('Start CIT Filing', () => navigate('/app/tax/cit/new'));
        }}
        onOpenVatModal={() => {
          setExpandedWorkflowCategory(null);
          guardTaxAction('Open Monthly VAT Return', () => setShowVatModal(true));
        }}
        onOpenWhtModal={() => {
          setExpandedWorkflowCategory(null);
          guardTaxAction('Open WHT Schedule', () => setShowWhtModal(true));
        }}
        onOpenCacModal={() => {
          setExpandedWorkflowCategory(null);
          guardTaxAction('Open CAC Annual Returns', () => setShowCacModal(true));
        }}
        onOpenPayroll={() => navigate('/app/payroll')}
        onOpenTransactions={() => navigate('/app/transactions')}
        onExportPaye={(kind) => handleExportStatePaye(kind)}
        onOpenPortal={(cat, stateName) => {
          setExpandedWorkflowCategory(null);
          if (cat === 'pit' || cat === 'paye') {
            const targetState = stateName || workflowState.pit.state || 'Lagos';
            const statePortalUrl = resolveStateTaxGuide(targetState).portalUrl;
            launchGuidedPortal('state_irs', statePortalUrl, targetState);
          } else if (cat === 'cac') {
            launchGuidedPortal('cac_returns', 'https://post.cac.gov.ng');
          } else if (cat === 'vat' || cat === 'wht') {
            launchGuidedPortal('vat_wht_nrs', 'https://tssp.nrs.gov.ng');
          } else {
            launchGuidedPortal('cit_nrs', 'https://tssp.nrs.gov.ng');
          }
        }}
        onRecordProofModal={(taxType) => {
          setForm((prev) => ({ ...prev, tax_type: taxType === 'CAC' || taxType === 'PAYE' ? 'PIT' : taxType }));
          setShowModal(true);
        }}
        onOpenBankReconciliation={() => {
          setExpandedWorkflowCategory(null);
          navigate('/app/banking');
        }}
      />

      {/* ── Recent Tax Filing Sessions (Multi-Category / Multi-Person) ── */}
      {(() => {
        const pitList = (workflowState.pitSessions && workflowState.pitSessions.length > 0
          ? workflowState.pitSessions
          : [
              {
                id: workflowState.activePitSessionId || 'default',
                label: workflowState.pit.taxpayerName?.trim() || 'Person 1 (Self)',
                updatedAt: new Date().toISOString(),
                data: workflowState.pit,
              },
            ]
        ).map((s) => ({
          id: s.id,
          category: 'pit' as const,
          title: `${s.label} · PIT`,
          subtitle: `${s.data.state || 'Lagos'} (${resolveStateTaxGuide(s.data.state || 'Lagos').authorityCode}) · FY ${workflowState.taxYear}`,
          status: s.data.completed ? 'ready' : 'in progress',
          onResume: () => {
            updateWorkflowState((prev) => ({
              ...prev,
              pit: s.data,
              activePitSessionId: s.id,
            }));
            setExpandedWorkflowCategory('pit');
          },
        }));

        const otherSessions: Array<{
          id: string;
          category: 'cit' | 'vat' | 'wht' | 'paye' | 'cac';
          title: string;
          subtitle: string;
          status: string;
          onResume: () => void;
        }> = [];
        if (workflowState.cit.completed || workflowState.cit.rcNumber || workflowState.cit.nrsTaxId) {
          otherSessions.push({
            id: 'cit_active',
            category: 'cit',
            title: `${profile?.business_name || 'Company'} · CIT`,
            subtitle: `NRS / TaxPro Max · FY ${workflowState.taxYear}`,
            status: workflowState.cit.completed ? 'ready' : 'in progress',
            onResume: () => setExpandedWorkflowCategory('cit'),
          });
        }
        if (workflowState.vat.completed) {
          otherSessions.push({
            id: 'vat_active',
            category: 'vat',
            title: `${profile?.business_name || 'Business'} · Monthly VAT`,
            subtitle: `NRS · Due 21st Monthly`,
            status: workflowState.vat.monthFiled ? 'filed' : 'ready',
            onResume: () => setExpandedWorkflowCategory('vat'),
          });
        }
        if (workflowState.wht.completed) {
          otherSessions.push({
            id: 'wht_active',
            category: 'wht',
            title: `${profile?.business_name || 'Business'} · WHT Remittance`,
            subtitle: `NRS / SIRS · Due 21st Monthly`,
            status: workflowState.wht.monthFiled ? 'filed' : 'ready',
            onResume: () => setExpandedWorkflowCategory('wht'),
          });
        }
        if (workflowState.paye.completed) {
          otherSessions.push({
            id: 'paye_active',
            category: 'paye',
            title: `${profile?.business_name || 'Employer'} · PAYE & Form H1`,
            subtitle: `State IRS · 10th Monthly / Jan 31`,
            status: workflowState.paye.monthFiled ? 'filed' : 'ready',
            onResume: () => setExpandedWorkflowCategory('paye'),
          });
        }
        if (workflowState.cac.completed) {
          otherSessions.push({
            id: 'cac_active',
            category: 'cac',
            title: `${profile?.business_name || 'Entity'} · CAC Annual Returns`,
            subtitle: `post.cac.gov.ng · FY ${workflowState.taxYear}`,
            status: workflowState.cac.proofUploaded ? 'filed' : 'ready',
            onResume: () => setExpandedWorkflowCategory('cac'),
          });
        }

        const allSessions = [...pitList, ...otherSessions];

        return (
          <section style={{ marginBottom: 28 }}>
            <div style={{
              background: colors.cardBg,
              borderRadius: 18,
              border: colors.cardBorder,
              boxShadow: colors.cardShadow,
              padding: '18px 20px',
            }}>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 10, marginBottom: 14 }}>
                <div>
                  <h2 style={{ fontSize: 15, fontWeight: 700, color: colors.textPrimary, margin: 0 }}>
                    Recent Tax Filing Sessions
                  </h2>
                  <div style={{ fontSize: 12, color: colors.textMuted, marginTop: 2 }}>
                    Resume any saved filing session or start a new one for another person or tax category.
                  </div>
                </div>
                <Button
                  variant="secondary"
                  size="sm"
                  icon={<Plus size={13} />}
                  onClick={() => {
                    const nextNum = Math.max(workflowState.pitSessions?.length || 0, 1) + 1;
                    const newId = `pit_${Date.now()}`;
                    const newLabel = `Person ${nextNum}`;
                    updateWorkflowState((s) => {
                      const existing = s.pitSessions || [];
                      const currentId = s.activePitSessionId || 'default';
                      const currentLabel = s.pit.taxpayerName?.trim() || 'Person 1 (Self)';
                      const savedCurrent = existing.some((x) => x.id === currentId)
                        ? existing.map((x) => (x.id === currentId ? { ...x, label: currentLabel, updatedAt: new Date().toISOString(), data: s.pit } : x))
                        : [{ id: currentId, label: currentLabel, updatedAt: new Date().toISOString(), data: s.pit }, ...existing];
                      const blankPit = {
                        ...s.pit,
                        completed: false,
                        taxpayerName: newLabel,
                        payerId: '',
                        earnerCategories: [],
                        fsFileName: '',
                        fsRevenue: '',
                        fsExpenses: '',
                        fsNetProfit: '',
                        salary: '',
                        commission: '',
                        tradeIncome: '',
                        allowance: '',
                        pension: '',
                        annuity: '',
                        gratuities: '',
                        foreignIncome: '',
                        dividend: '',
                        interest: '',
                        rentIncome: '',
                        otherIncome: '',
                      };
                      return {
                        ...s,
                        pit: blankPit,
                        pitSessions: [...savedCurrent, { id: newId, label: newLabel, updatedAt: new Date().toISOString(), data: blankPit }],
                        activePitSessionId: newId,
                      };
                    });
                    setExpandedWorkflowCategory('pit');
                  }}
                >
                  New PIT Session
                </Button>
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(260px, 1fr))', gap: 12 }}>
                {allSessions.map((sess) => {
                  const isDone = sess.status === 'ready' || sess.status === 'filed';
                  return (
                    <div
                      key={sess.id}
                      style={{
                        padding: '14px 16px',
                        borderRadius: 12,
                        background: isDark ? 'rgba(255,255,255,0.03)' : '#f8fafc',
                        border: colors.cardBorder,
                        display: 'flex',
                        flexDirection: 'column',
                        justifyContent: 'space-between',
                        gap: 10,
                      }}
                    >
                      <div>
                        <div style={{ fontSize: 13.5, fontWeight: 700, color: colors.textPrimary }}>
                          {sess.title}
                        </div>
                        <div style={{ fontSize: 11.5, color: colors.textMuted, marginTop: 3 }}>
                          {sess.subtitle}
                        </div>
                      </div>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                        <span
                          style={{
                            padding: '3px 9px',
                            borderRadius: 6,
                            fontSize: 11,
                            fontWeight: 700,
                            background: isDone ? 'rgba(16, 185, 129, 0.14)' : 'rgba(124, 58, 237, 0.14)',
                            color: isDone ? '#10b981' : '#a78bfa',
                            textTransform: 'lowercase',
                          }}
                        >
                          {sess.status}
                        </span>
                        <button
                          type="button"
                          onClick={sess.onResume}
                          style={{
                            padding: '4px 11px',
                            borderRadius: 6,
                            border: colors.cardBorder,
                            background: isDark ? 'rgba(255,255,255,0.06)' : '#ffffff',
                            color: colors.textPrimary,
                            fontSize: 11.5,
                            fontWeight: 600,
                            cursor: 'pointer',
                          }}
                        >
                          Resume
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </section>
        );
      })()}

      {/* ── Section 1: Tax Summary Overview ─────────── */}
      <section style={{ marginBottom: 32 }}>
        <h2 style={{
          fontSize: 15,
          fontWeight: 700,
          color: colors.textPrimary,
          margin: '0 0 14px',
          letterSpacing: '-0.01em',
        }}>
          Tax Summary Overview
        </h2>

        <div style={{
          display: 'grid',
          gridTemplateColumns: isSmall ? '1fr' : isMobile ? 'repeat(2, 1fr)' : 'repeat(4, 1fr)',
          gap: 14,
        }}>
          <div style={{
            background: colors.cardBg,
            borderRadius: 18,
            border: colors.cardBorder,
            boxShadow: colors.cardShadow,
            padding: '20px 22px',
          }}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 10 }}>
              <span style={{ fontSize: 12, fontWeight: 600, color: colors.textSecondary }}>Total Revenue</span>
              <span style={{ padding: '2px 8px', borderRadius: 12, fontSize: 10.5, fontWeight: 700, background: colors.purpleBadge, color: colors.purpleText }}>Ledger</span>
            </div>
            <div style={{ fontSize: 22, fontWeight: 800, fontFamily: 'Space Grotesk, sans-serif', color: colors.textPrimary, marginBottom: 4 }}>
              {formatCurrency(totalIncome)}
            </div>
            <div style={{ fontSize: 11.5, color: colors.textMuted }}>From ledger transactions</div>
          </div>

          <div style={{
            background: colors.cardBg,
            borderRadius: 18,
            border: colors.cardBorder,
            boxShadow: colors.cardShadow,
            padding: '20px 22px',
          }}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 10 }}>
              <span style={{ fontSize: 12, fontWeight: 600, color: colors.textSecondary }}>Net Profit</span>
              <span style={{
                padding: '2px 8px', borderRadius: 12, fontSize: 10.5, fontWeight: 700,
                background: netProfit >= 0 ? colors.greenBadge : colors.redBadge,
                color: netProfit >= 0 ? colors.greenText : colors.redText,
              }}>
                {netProfit >= 0 ? 'Surplus' : 'Deficit'}
              </span>
            </div>
            <div style={{ fontSize: 22, fontWeight: 800, fontFamily: 'Space Grotesk, sans-serif', color: colors.textPrimary, marginBottom: 4 }}>
              {formatCurrency(Math.abs(netProfit))}
            </div>
            <div style={{ fontSize: 11.5, color: colors.textMuted }}>Revenue minus expenses</div>
          </div>

          <div style={{
            background: colors.cardBg,
            borderRadius: 18,
            border: colors.cardBorder,
            boxShadow: colors.cardShadow,
            padding: '20px 22px',
          }}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 10 }}>
              <span style={{ fontSize: 12, fontWeight: 600, color: colors.textSecondary }}>Unpaid Tax</span>
              <span style={{ padding: '2px 8px', borderRadius: 12, fontSize: 10.5, fontWeight: 700, background: colors.redBadge, color: colors.redText }}>Due</span>
            </div>
            <div style={{ fontSize: 22, fontWeight: 800, fontFamily: 'Space Grotesk, sans-serif', color: colors.textPrimary, marginBottom: 4 }}>
              {formatCurrency(outstandingLiability)}
            </div>
            <div style={{ fontSize: 11.5, color: colors.textMuted }}>Unpaid tax records</div>
          </div>

          <div style={{
            background: colors.cardBg,
            borderRadius: 18,
            border: colors.cardBorder,
            boxShadow: colors.cardShadow,
            padding: '20px 22px',
          }}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 10 }}>
              <span style={{ fontSize: 12, fontWeight: 600, color: colors.textSecondary }}>Estimated CIT</span>
              <span style={{ padding: '2px 8px', borderRadius: 12, fontSize: 10.5, fontWeight: 700, background: colors.amberBadge, color: colors.amberText }}>NTA 2025</span>
            </div>
            <div style={{ fontSize: 22, fontWeight: 800, fontFamily: 'Space Grotesk, sans-serif', color: colors.textPrimary, marginBottom: 4 }}>
              {formatCurrency(estimatedCIT)}
            </div>
            <div style={{ fontSize: 11.5, color: colors.textMuted }}>{citLabel(totalIncome)}</div>
          </div>
        </div>
      </section>

      {/* ── Live Upcoming Nigerian Tax Deadline Reminder ── */}
      <TaxDeadlineBanner
        onActionClick={(deadlineId, defaultPath) => {
          if (deadlineId.startsWith('vat-wht')) {
            setShowVatModal(true);
          } else if (deadlineId.startsWith('paye')) {
            exportLirsMonthlyPayeCSV(employees);
          } else if (deadlineId.startsWith('form-h1')) {
            exportLirsAnnualFormH1CSV(employees);
          } else {
            navigate(defaultPath);
          }
        }}
      />

      {/* ── Section 2: Self-Filing Gateways (Billing Overview 2-Col Style) ── */}
      <section style={{ marginBottom: 32 }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 10, marginBottom: 14 }}>
          <h2 style={{
            fontSize: 15,
            fontWeight: 700,
            color: colors.textPrimary,
            margin: 0,
            letterSpacing: '-0.01em',
          }}>
            Self-Filing Gateways
          </h2>
          <Button
            variant="secondary"
            size="sm"
            icon={<Upload size={13} />}
            onClick={() => guardTaxAction('Import Statement for Tax', () => navigate('/app/tax/statement-ledger?tab=import'))}
          >
            Import Statement for Tax (PIT / CIT)
          </Button>
        </div>

        <div style={{
          display: 'grid',
          gridTemplateColumns: isMobile ? '1fr' : '1fr 1fr',
          gap: 16,
        }}>
          {/* CIT Gateway Card */}
          <div style={{
            background: colors.cardBg,
            borderRadius: 20,
            border: colors.cardBorder,
            boxShadow: colors.cardShadow,
            padding: '24px 26px',
            display: 'flex',
            flexDirection: 'column',
            justifyContent: 'space-between',
          }}>
            <div>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 14 }}>
                <span style={{
                  padding: '4px 10px', borderRadius: 12, fontSize: 11, fontWeight: 700,
                  background: colors.purpleBadge, color: colors.purpleText,
                }}>
                  Limited Liability Companies (NRS)
                </span>
                <FileText size={18} color={colors.purpleText} />
              </div>

              <h3 style={{ fontSize: 18, fontWeight: 800, color: colors.textPrimary, margin: '0 0 8px' }}>
                Companies Income Tax (CIT)
              </h3>
              <p style={{ fontSize: 13, color: colors.textSecondary, margin: '0 0 22px', lineHeight: 1.55 }}>
                Prepare and self-file company annual tax returns, deductions, and tax computations under Nigeria Tax Act 2025.
              </p>
            </div>

            <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
              <button
                type="button"
                onClick={() => guardTaxAction('Start CIT Filing', () => setExpandedWorkflowCategory('cit'))}
                style={{
                  flex: 1,
                  minWidth: 'fit-content',
                  display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: 7,
                  padding: '10px 18px', borderRadius: 12,
                  background: colors.primaryBtnBg,
                  color: colors.primaryBtnText,
                  border: 'none',
                  fontSize: 13, fontWeight: 700, cursor: 'pointer',
                }}
              >
                <span>Start CIT Filing</span>
                <ArrowUpRight size={15} />
              </button>

              <button
                type="button"
                onClick={() => guardTaxAction('Tax Savings', () => setShowSavingsFinder((v) => !v))}
                style={{
                  padding: '10px 16px', borderRadius: 12,
                  background: showSavingsFinder ? colors.purpleBadge : colors.pillBg,
                  color: showSavingsFinder ? colors.purpleText : colors.textPrimary,
                  border: colors.pillBorder,
                  fontSize: 12.5, fontWeight: 600, cursor: 'pointer',
                }}
              >
                {showSavingsFinder ? 'Hide Tax Savings' : `Tax Savings (${taxSavingsReport.opportunities.length})`}
              </button>

              <button
                type="button"
                onClick={() => launchGuidedPortal('cit_nrs', 'https://tssp.nrs.gov.ng')}
                style={{
                  display: 'inline-flex', alignItems: 'center', gap: 5,
                  padding: '10px 14px', borderRadius: 12,
                  background: colors.pillBg,
                  color: colors.textPrimary,
                  border: colors.pillBorder,
                  fontSize: 12.5, fontWeight: 600, cursor: 'pointer',
                }}
              >
                File CIT <ArrowUpRight size={13} />
              </button>
            </div>
          </div>

          {/* PIT Gateway Card */}
          <div style={{
            background: colors.cardBg,
            borderRadius: 20,
            border: colors.cardBorder,
            boxShadow: colors.cardShadow,
            padding: '24px 26px',
            display: 'flex',
            flexDirection: 'column',
            justifyContent: 'space-between',
          }}>
            <div>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 14 }}>
                <span style={{
                  padding: '4px 10px', borderRadius: 12, fontSize: 11, fontWeight: 700,
                  background: colors.blueBadge, color: colors.blueText,
                }}>
                  Individuals &amp; CAC Business Names
                </span>
                <Landmark size={18} color={colors.blueText} />
              </div>

              <h3 style={{ fontSize: 18, fontWeight: 800, color: colors.textPrimary, margin: '0 0 8px' }}>
                Personal Income Tax (PIT)
              </h3>
              <p style={{ fontSize: 13, color: colors.textSecondary, margin: '0 0 22px', lineHeight: 1.55 }}>
                State tax filing for individuals, employees, and sole proprietors (Lagos LIRS e-Tax, FCT Abuja, Ogun, Rivers &amp; all 36 states).
              </p>
            </div>

            <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
              <button
                type="button"
                onClick={() => guardTaxAction('Start PIT Filing', () => setExpandedWorkflowCategory('pit'))}
                style={{
                  flex: 1,
                  minWidth: 'fit-content',
                  display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: 7,
                  padding: '10px 18px', borderRadius: 12,
                  background: colors.primaryBtnBg,
                  color: colors.primaryBtnText,
                  border: 'none',
                  fontSize: 13, fontWeight: 700, cursor: 'pointer',
                }}
              >
                <span>Start PIT Filing</span>
                <ArrowUpRight size={15} />
              </button>

              <button
                type="button"
                onClick={() => guardTaxAction('Lagos LIRS Portal', () => launchGuidedPortal('state_irs', 'https://etax.lirs.net', 'Lagos'))}
                style={{
                  display: 'inline-flex', alignItems: 'center', gap: 5,
                  padding: '10px 16px', borderRadius: 12,
                  background: colors.pillBg,
                  color: colors.textPrimary,
                  border: colors.pillBorder,
                  fontSize: 12.5, fontWeight: 600, cursor: 'pointer',
                }}
              >
                File Lagos PIT (LIRS)
                <ArrowUpRight size={13} />
              </button>

              <button
                type="button"
                onClick={() => guardTaxAction('Kano KIRS Portal', () => launchGuidedPortal('state_irs', 'https://etax.kirs.gov.ng', 'Kano'))}
                style={{
                  display: 'inline-flex', alignItems: 'center', gap: 5,
                  padding: '10px 16px', borderRadius: 12,
                  background: colors.pillBg,
                  color: colors.textPrimary,
                  border: colors.pillBorder,
                  fontSize: 12.5, fontWeight: 600, cursor: 'pointer',
                }}
              >
                File Kano PIT (KIRS)
                <ArrowUpRight size={13} />
              </button>
            </div>
          </div>
        </div>

        {/* SME Scope & >₦100M Enterprise Management Banner */}
        <div style={{
          marginTop: 14,
          padding: '14px 18px',
          borderRadius: 16,
          background: isDark ? 'rgba(124, 58, 237, 0.1)' : 'rgba(124, 58, 237, 0.06)',
          border: `1px solid ${isDark ? 'rgba(139, 92, 246, 0.28)' : 'rgba(124, 58, 237, 0.2)'}`,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          flexWrap: 'wrap',
          gap: 12,
        }}>
          <div style={{ fontSize: 12.5, color: colors.textSecondary, lineHeight: 1.5, maxWidth: 680 }}>
            <strong style={{ color: colors.textPrimary }}>Built for Nigerian SMEs (≤ ₦100M annual turnover).</strong>{' '}
            Have annual turnover above <strong>₦100M</strong> (Large Company CIT 27.5%, 4% Dev Levy, NITDA Levy 1%, or multi-entity audits)? Contact ROVA Tax Management for dedicated hands-on filing.
          </div>
          <Button
            variant="secondary"
            size="sm"
            onClick={() => navigate('/app/support')}
          >
            Contact Tax Management
          </Button>
        </div>

        {/* AI Bank Statement Processing (PIT Mode) & Separate PIT Statement Ledger */}
        <div style={{
          marginTop: 16,
          background: isDark
            ? 'linear-gradient(135deg, rgba(124, 58, 237, 0.14) 0%, rgba(20, 20, 23, 0.96) 65%)'
            : 'linear-gradient(135deg, #f5f3ff 0%, #ffffff 65%)',
          borderRadius: 20,
          border: isDark ? '1px solid rgba(167, 139, 250, 0.28)' : '1px solid rgba(124, 58, 237, 0.22)',
          boxShadow: colors.cardShadow,
          padding: isMobile ? '20px' : '22px 26px',
          display: 'flex',
          flexDirection: isMobile ? 'column' : 'row',
          alignItems: isMobile ? 'flex-start' : 'center',
          justifyContent: 'space-between',
          gap: 18,
        }}>
          <div style={{ maxWidth: 620 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 8, flexWrap: 'wrap' }}>
              <span style={{
                display: 'inline-flex', alignItems: 'center', gap: 5,
                padding: '4px 10px', borderRadius: 12, fontSize: 11, fontWeight: 700,
                background: colors.purpleBadge, color: colors.purpleText,
              }}>
                <Sparkles size={12} /> AI Bank Statement Engine
              </span>
              <span style={{ fontSize: 11.5, fontWeight: 600, color: colors.textMuted }}>
                PalmPay · OPay · GTBank · Access · Zenith PDF &amp; CSV
              </span>
            </div>
            <h3 style={{ fontSize: 17, fontWeight: 800, color: colors.textPrimary, margin: '0 0 6px' }}>
              AI Bank Statement Classification (Personal Income Tax Mode)
            </h3>
            <p style={{ fontSize: 13, color: colors.textSecondary, margin: 0, lineHeight: 1.55 }}>
              Upload a bank statement to automatically group senders, separate taxable employment/business income from loans, personal transfers, and refunds, and save to your dedicated PIT Statement Ledger with 1-click export to your Main Accounting Hub.
            </p>
          </div>

          <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', flexShrink: 0, width: isMobile ? '100%' : 'auto' }}>
            <button
              type="button"
              onClick={() => guardTaxAction('Upload Statement (PIT / Tax Mode)', () => navigate('/app/tax/statement-ledger?tab=import'))}
              style={{
                display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: 7,
                padding: '10px 18px', borderRadius: 12,
                background: 'linear-gradient(135deg, var(--accent-primary), #7c3aed)',
                color: '#ffffff', border: 'none', fontSize: 13, fontWeight: 700, cursor: 'pointer',
              }}
            >
              <Upload size={14} /> Upload Statement (PIT / Tax Mode)
            </button>
            <button
              type="button"
              onClick={() => guardTaxAction('Open PIT Statement Ledger', () => navigate('/app/tax/statement-ledger'))}
              style={{
                display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: 7,
                padding: '10px 16px', borderRadius: 12,
                background: colors.pillBg, color: colors.textPrimary,
                border: colors.pillBorder, fontSize: 12.5, fontWeight: 600, cursor: 'pointer',
              }}
            >
              <BookOpen size={14} /> Open PIT Statement Ledger
            </button>
          </div>
        </div>
      </section>

      {/* ── Section 2B: Monthly VAT, WHT, CGT & PAYE Filing Tools ── */}
      <section style={{ marginBottom: 32 }}>
        <h2 style={{
          fontSize: 15,
          fontWeight: 700,
          color: colors.textPrimary,
          margin: '0 0 14px',
          letterSpacing: '-0.01em',
        }}>
          Monthly &amp; Statutory Tax Filing Tools
        </h2>
        <div style={{
          display: 'grid',
          gridTemplateColumns: isMobile ? '1fr' : 'repeat(2, minmax(0, 1fr))',
          gap: 14,
        }}>
          {/* Monthly VAT Return */}
          <div style={{
            background: colors.cardBg,
            borderRadius: 18,
            border: colors.cardBorder,
            boxShadow: colors.cardShadow,
            padding: '20px 22px',
            display: 'flex',
            flexDirection: 'column',
            justifyContent: 'space-between',
            gap: 14,
          }}>
            <div>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 8 }}>
                <strong style={{ fontSize: 15, color: colors.textPrimary }}>Monthly VAT Return (7.5%)</strong>
                <span style={{ padding: '2px 8px', borderRadius: 10, fontSize: 10.5, fontWeight: 700, background: colors.greenBadge, color: colors.greenText }}>Due 21st</span>
              </div>
              <p style={{ fontSize: 12.5, color: colors.textSecondary, margin: 0, lineHeight: 1.5 }}>
                Auto-pulls Output VAT from your invoices minus credit notes, offsets Input VAT on purchases, exports FIRS VAT CSV, and saves to Tax Records.
              </p>
            </div>
            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
              <Button variant="primary" size="sm" icon={<FileText size={13} />} onClick={() => setExpandedWorkflowCategory('vat')}>
                Open Monthly VAT Return
              </Button>
              <Button variant="secondary" size="sm" icon={<ArrowUpRight size={13} />} onClick={() => launchGuidedPortal('vat_wht_nrs', 'https://tssp.nrs.gov.ng')}>
                File VAT
              </Button>
            </div>
          </div>

          {/* Monthly WHT Schedule */}
          <div style={{
            background: colors.cardBg,
            borderRadius: 18,
            border: colors.cardBorder,
            boxShadow: colors.cardShadow,
            padding: '20px 22px',
            display: 'flex',
            flexDirection: 'column',
            justifyContent: 'space-between',
            gap: 14,
          }}>
            <div>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 8 }}>
                <strong style={{ fontSize: 15, color: colors.textPrimary }}>Monthly WHT Schedule (2–10%)</strong>
                <span style={{ padding: '2px 8px', borderRadius: 10, fontSize: 10.5, fontWeight: 700, background: colors.amberBadge, color: colors.amberText }}>Due 21st</span>
              </div>
              <p style={{ fontSize: 12.5, color: colors.textSecondary, margin: 0, lineHeight: 1.5 }}>
                Pulls vendor bills &amp; contractor payments using 2024 WHT Regs / NTA 2025 rates, exports FIRS/State IRS WHT CSV, and logs to Tax Records.
              </p>
            </div>
            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
              <Button variant="primary" size="sm" icon={<FileText size={13} />} onClick={() => setExpandedWorkflowCategory('wht')}>
                Open WHT Schedule
              </Button>
              <Button variant="secondary" size="sm" icon={<ArrowUpRight size={13} />} onClick={() => launchGuidedPortal('vat_wht_nrs', 'https://tssp.nrs.gov.ng')}>
                File WHT
              </Button>
            </div>
          </div>

          {/* Capital Gains Tax (CGT) */}
          <div style={{
            background: colors.cardBg,
            borderRadius: 18,
            border: colors.cardBorder,
            boxShadow: colors.cardShadow,
            padding: '20px 22px',
            display: 'flex',
            flexDirection: 'column',
            justifyContent: 'space-between',
            gap: 14,
          }}>
            <div>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 8 }}>
                <strong style={{ fontSize: 15, color: colors.textPrimary }}>Capital Gains Tax (CGT 10%)</strong>
                <span style={{ padding: '2px 8px', borderRadius: 10, fontSize: 10.5, fontWeight: 700, background: colors.pillBg, color: colors.textSecondary }}>Asset Disposals</span>
              </div>
              <p style={{ fontSize: 12.5, color: colors.textSecondary, margin: 0, lineHeight: 1.5 }}>
                Auto-fills from disposed Fixed Assets or manual sales (property, equipment, shares, crypto), checks exemptions, computes 10% CGT &amp; exports CSV.
              </p>
            </div>
            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
              <Button variant="primary" size="sm" icon={<FileText size={13} />} onClick={() => setShowCgtModal(true)}>
                Open CGT Calculator
              </Button>
              <Button variant="secondary" size="sm" icon={<ArrowUpRight size={13} />} onClick={() => launchGuidedPortal('cgt_stamp', 'https://tssp.nrs.gov.ng')}>
                File CGT
              </Button>
            </div>
          </div>

          {/* PAYE Monthly Schedule & Annual Form H1 Templates (Official Lagos LIRS e-Tax Format) */}
          <div style={{
            background: colors.cardBg,
            borderRadius: 18,
            border: colors.cardBorder,
            boxShadow: colors.cardShadow,
            padding: '20px 22px',
            display: 'flex',
            flexDirection: 'column',
            justifyContent: 'space-between',
            gap: 14,
          }}>
            <div>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 8, gap: 8, flexWrap: 'wrap' }}>
                <strong style={{ fontSize: 15, color: colors.textPrimary }}>State PAYE &amp; Form H1 Exports</strong>
                <span style={{ padding: '2px 8px', borderRadius: 10, fontSize: 10.5, fontWeight: 700, background: colors.greenBadge, color: colors.greenText }}>
                  LIRS · KIRS · FCT · RIRS · OGIRS
                </span>
              </div>
              <p style={{ fontSize: 12.5, color: colors.textSecondary, margin: '0 0 10px', lineHeight: 1.5 }}>
                Export official Lagos LIRS CSVs or ROVA Standard PAYE schedules for Kano, Abuja FCT, Rivers, &amp; Ogun pre-filled from your {employees.length} Payroll employee(s).
              </p>
              <select
                value={payeExportState}
                onChange={(e) => setPayeExportState(e.target.value as 'LAGOS' | 'KANO' | 'FCT' | 'RIVERS' | 'OGUN')}
                style={{
                  width: '100%',
                  padding: '8px 10px',
                  borderRadius: 10,
                  border: colors.cardBorder,
                  background: isDark ? 'rgba(255,255,255,0.04)' : 'rgba(15,23,42,0.03)',
                  color: colors.textPrimary,
                  fontSize: 12.5,
                  fontWeight: 600,
                }}
              >
                <option value="LAGOS">Lagos State (LIRS: Official e-Tax CSV)</option>
                <option value="KANO">Kano State (KIRS: ROVA Standard CSV)</option>
                <option value="FCT">Abuja FCT (FCT-IRS: ROVA Standard CSV)</option>
                <option value="RIVERS">Rivers State (RIRS: ROVA Standard CSV)</option>
                <option value="OGUN">Ogun State (OGIRS: ROVA Standard CSV)</option>
              </select>
            </div>
            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
              <Button
                variant="primary"
                size="sm"
                icon={<Download size={13} />}
                onClick={() => handleExportStatePaye('monthly_paye')}
              >
                {payeExportState} Monthly PAYE (.csv)
              </Button>
              <Button
                variant="primary"
                size="sm"
                icon={<Download size={13} />}
                onClick={() => handleExportStatePaye('form_h1')}
              >
                {payeExportState} Form H1 (.csv)
              </Button>
              <Button
                variant="secondary"
                size="sm"
                icon={<Download size={13} />}
                onClick={() =>
                  void downloadRovaPayrollWorkbook({
                    companyName: profile?.business_name || profile?.full_name || 'Your Company Ltd',
                    employees,
                    useSampleData: employees.filter((e) => e.status === 'active').length === 0,
                  })
                }
              >
                ROVA Workbook (.xlsx)
              </Button>
              <Button variant="secondary" size="sm" icon={<Download size={13} />} onClick={() => handleExportPayeTemplate('monthly')}>
                Generic PAYE CSV
              </Button>
              <Button
                variant="secondary"
                size="sm"
                icon={<ArrowUpRight size={13} />}
                onClick={() => {
                  const urls: Record<string, { url: string; state: string }> = {
                    LAGOS: { url: 'https://etax.lirs.net', state: 'Lagos' },
                    KANO: { url: 'https://kirs.gov.ng', state: 'Kano' },
                    FCT: { url: 'https://fctirs.gov.ng', state: 'FCT Abuja' },
                    RIVERS: { url: 'https://rivtamis.riversbirs.gov.ng', state: 'Rivers' },
                    OGUN: { url: 'https://ogirs.ogunstate.gov.ng', state: 'Ogun' },
                  };
                  const chosen = urls[payeExportState] || urls.LAGOS;
                  launchGuidedPortal('state_irs', chosen.url, chosen.state);
                }}
              >
                File {payeExportState} PAYE
              </Button>
            </div>

            {/* Inline 3-Step Upload Guide for Non-Accountant Founders */}
            <details
              style={{
                marginTop: 4,
                padding: '10px 12px',
                borderRadius: 12,
                background: isDark ? 'rgba(255,255,255,0.03)' : 'rgba(15,23,42,0.03)',
                border: colors.cardBorder,
                fontSize: 12,
                color: colors.textSecondary,
              }}
            >
              <summary style={{ cursor: 'pointer', fontWeight: 700, color: colors.textPrimary, listStyle: 'none', display: 'flex', alignItems: 'center', gap: 6 }}>
                <BookOpen size={13} color={colors.purpleText} />
                How to upload to Lagos LIRS e-Tax &amp; FIRS TaxPro-Max (3 steps)
              </summary>
              <div style={{ marginTop: 10, display: 'flex', flexDirection: 'column', gap: 10, lineHeight: 1.5 }}>
                <div>
                  <strong style={{ color: colors.textPrimary }}>Lagos LIRS e-Tax (PAYE &amp; Form H1):</strong>
                  <ol style={{ margin: '4px 0 0', paddingLeft: 18 }}>
                    <li>Log in to <a href="https://etax.lirs.net" target="_blank" rel="noopener noreferrer" style={{ color: colors.purpleText, fontWeight: 600 }}>etax.lirs.net</a> with your Corporate Payer ID (<code>C-xxxxxxx</code>).</li>
                    <li>Open <strong>PAYE → Monthly Remittance</strong> (by the 10th) or <strong>Annual Returns → Form H1</strong> (by Jan 31).</li>
                    <li>Click <strong>Upload CSV</strong>, select your downloaded ROVA LIRS CSV, submit, and generate your payment Bill Reference.</li>
                  </ol>
                </div>
                <div>
                  <strong style={{ color: colors.textPrimary }}>FIRS / NRS TaxPro-Max (VAT, WHT &amp; CIT):</strong>
                  <ol style={{ margin: '4px 0 0', paddingLeft: 18 }}>
                    <li>Log in to <strong>TaxPro-Max</strong> with your company TIN and select <strong>Taxes Due</strong>.</li>
                    <li>Pick <strong>VAT / WHT</strong> (by the 21st) or <strong>CIT Self-Assessment</strong> (by Jun 30) and upload the ROVA CSV / <code>CIT_template_2026.xlsx</code>.</li>
                    <li>Confirm figures, submit to generate your Remita RRR / filing acknowledgement, and mark the record <strong>Filed</strong> in ROVA.</li>
                  </ol>
                </div>
              </div>
            </details>
          </div>
        </div>
      </section>

      {/* ── Section 2C: Stamp Duties, Presumptive Tax, CAC Annual Returns & TCC ── */}
      <section style={{ marginBottom: 32 }}>
        <h2 style={{
          fontSize: 15,
          fontWeight: 700,
          color: colors.textPrimary,
          margin: '0 0 14px',
          letterSpacing: '-0.01em',
        }}>
          Additional SME Compliance &amp; Certificates
        </h2>
        <div style={{
          display: 'grid',
          gridTemplateColumns: isMobile ? '1fr' : 'repeat(2, minmax(0, 1fr))',
          gap: 14,
        }}>
          {/* Stamp Duties */}
          <div style={{
            background: colors.cardBg,
            borderRadius: 18,
            border: colors.cardBorder,
            boxShadow: colors.cardShadow,
            padding: '20px 22px',
            display: 'flex',
            flexDirection: 'column',
            justifyContent: 'space-between',
            gap: 14,
          }}>
            <div>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 8 }}>
                <strong style={{ fontSize: 15, color: colors.textPrimary }}>Stamp Duties &amp; EMTL</strong>
                <span style={{ padding: '2px 8px', borderRadius: 10, fontSize: 10.5, fontWeight: 700, background: colors.purpleBadge, color: colors.purpleText }}>FIRS / NRS</span>
              </div>
              <p style={{ fontSize: 12.5, color: colors.textSecondary, margin: 0, lineHeight: 1.5 }}>
                Calculate stamp duty on leases, contracts, share capital, and auto-estimate ₦50 EMTL across your bank transfers.
              </p>
            </div>
            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
              <Button variant="secondary" size="sm" icon={<FileText size={13} />} onClick={() => setShowStampModal(true)}>
                Open Stamp Duty Calculator
              </Button>
              <Button variant="primary" size="sm" icon={<ArrowUpRight size={13} />} onClick={() => launchGuidedPortal('cgt_stamp', 'https://www.stampduty.gov.ng')}>
                File Stamp Duty
              </Button>
            </div>
          </div>

          {/* Presumptive Tax */}
          <div style={{
            background: colors.cardBg,
            borderRadius: 18,
            border: colors.cardBorder,
            boxShadow: colors.cardShadow,
            padding: '20px 22px',
            display: 'flex',
            flexDirection: 'column',
            justifyContent: 'space-between',
            gap: 14,
          }}>
            <div>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 8 }}>
                <strong style={{ fontSize: 15, color: colors.textPrimary }}>Presumptive Tax (Micro-SMEs)</strong>
                <span style={{ padding: '2px 8px', borderRadius: 10, fontSize: 10.5, fontWeight: 700, background: colors.greenBadge, color: colors.greenText }}>Informal Sector</span>
              </div>
              <p style={{ fontSize: 12.5, color: colors.textSecondary, margin: 0, lineHeight: 1.5 }}>
                Simplified turnover-based assessment for micro-businesses &amp; sole traders without full audited accounts.
              </p>
            </div>
            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
              <Button variant="secondary" size="sm" icon={<FileText size={13} />} onClick={() => setShowPresumptiveModal(true)}>
                Open Presumptive Tax Estimator
              </Button>
              <Button variant="primary" size="sm" icon={<ArrowUpRight size={13} />} onClick={() => launchGuidedPortal('state_irs', 'https://etax.lirs.net', 'Lagos')}>
                File Presumptive Tax
              </Button>
            </div>
          </div>

          {/* CAC Annual Returns */}
          <div style={{
            background: colors.cardBg,
            borderRadius: 18,
            border: colors.cardBorder,
            boxShadow: colors.cardShadow,
            padding: '20px 22px',
            display: 'flex',
            flexDirection: 'column',
            justifyContent: 'space-between',
            gap: 14,
          }}>
            <div>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 8 }}>
                <strong style={{ fontSize: 15, color: colors.textPrimary }}>CAC Annual Returns</strong>
                <span style={{ padding: '2px 8px', borderRadius: 10, fontSize: 10.5, fontWeight: 700, background: colors.amberBadge, color: colors.amberText }}>Due Jun 30</span>
              </div>
              <p style={{ fontSize: 12.5, color: colors.textSecondary, margin: 0, lineHeight: 1.5 }}>
                Keep your BN/RC status ACTIVE. Auto-generates your CAC financial summary &amp; filing checklist for post.cac.gov.ng.
              </p>
            </div>
            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
              <Button variant="secondary" size="sm" icon={<FileText size={13} />} onClick={() => setExpandedWorkflowCategory('cac')}>
                Prepare CAC Annual Return
              </Button>
              <Button variant="primary" size="sm" icon={<ArrowUpRight size={13} />} onClick={() => launchGuidedPortal('cac_returns', 'https://post.cac.gov.ng')}>
                File CAC Annual Returns
              </Button>
            </div>
          </div>

          {/* Tax Clearance Certificate (TCC) */}
          <div style={{
            background: colors.cardBg,
            borderRadius: 18,
            border: colors.cardBorder,
            boxShadow: colors.cardShadow,
            padding: '20px 22px',
            display: 'flex',
            flexDirection: 'column',
            justifyContent: 'space-between',
            gap: 14,
          }}>
            <div>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 8 }}>
                <strong style={{ fontSize: 15, color: colors.textPrimary }}>Tax Clearance Certificate (TCC)</strong>
                <span style={{ padding: '2px 8px', borderRadius: 10, fontSize: 10.5, fontWeight: 700, background: colors.blueBadge, color: colors.blueText }}>3-Year Audit</span>
              </div>
              <p style={{ fontSize: 12.5, color: colors.textSecondary, margin: 0, lineHeight: 1.5 }}>
                Check your 3-year PIT or CIT compliance status, verify missing years, and export your TCC readiness pack.
              </p>
            </div>
            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
              <Button variant="secondary" size="sm" icon={<CheckCircle size={13} />} onClick={() => setShowTccModal(true)}>
                Check TCC Readiness
              </Button>
              <Button variant="primary" size="sm" icon={<ArrowUpRight size={13} />} onClick={() => launchGuidedPortal('cit_nrs', 'https://tssp.nrs.gov.ng')}>
                File TCC Application
              </Button>
            </div>
          </div>
        </div>
      </section>

      {showSavingsFinder && (
        <div style={{ marginBottom: 28 }}>
          <TaxSavingsFinderPanel report={taxSavingsReport} />
        </div>
      )}

      {/* ── Official Compliance Notice ────────────────── */}
      <div style={{
        marginBottom: 32,
        padding: '16px 20px',
        borderRadius: 18,
        border: `1px solid ${isDark ? 'rgba(245,158,11,0.28)' : 'rgba(245,158,11,0.35)'}`,
        background: isDark ? 'rgba(245,158,11,0.08)' : '#fffbeb',
        display: 'flex',
        alignItems: 'flex-start',
        gap: 12,
      }}>
        <AlertCircle size={18} color={colors.amberText} style={{ flexShrink: 0, marginTop: 2 }} />
        <div>
          <div style={{ fontSize: 13.5, fontWeight: 700, color: colors.amberText, marginBottom: 3 }}>
            Official Compliance Notice
          </div>
          <div style={{ fontSize: 12.5, color: colors.textSecondary, lineHeight: 1.55 }}>
            Tax estimates are calculated strictly in accordance with Nigeria Tax Act 2025 (NTA 2025) and Nigeria Revenue Service (NRS) guidelines. Always consult a qualified tax professional for statutory certifications.
          </div>
        </div>
      </div>

      {/* ── Section 3: Tax Records (Matching Billing History Table) ── */}
      <section style={{ marginBottom: 36 }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 14 }}>
          <h2 style={{
            fontSize: 15,
            fontWeight: 700,
            color: colors.textPrimary,
            margin: 0,
            letterSpacing: '-0.01em',
          }}>
            Tax Records
          </h2>
          <span style={{ fontSize: 12, color: colors.textMuted, fontWeight: 500 }}>
            {records.length} record{records.length === 1 ? '' : 's'}
          </span>
        </div>

        <div style={{
          background: colors.cardBg,
          borderRadius: 20,
          border: colors.cardBorder,
          boxShadow: colors.cardShadow,
          overflow: 'hidden',
        }}>
          {loading ? (
            <div style={{ padding: 20 }}>
              {[1, 2, 3].map(i => (
                <div key={i} className="skeleton" style={{ height: 56, borderRadius: 10, marginBottom: 10 }} />
              ))}
            </div>
          ) : records.length === 0 ? (
            <div style={{ textAlign: 'center', padding: '48px 20px' }}>
              <FileText size={32} color={colors.textMuted} style={{ margin: '0 auto 12px', opacity: 0.6 }} />
              <div style={{ fontSize: 14.5, fontWeight: 700, color: colors.textPrimary }}>No tax records yet</div>
              <p style={{ color: colors.textMuted, fontSize: 12.5, marginTop: 4 }}>
                Create your first tax record to track compliance and filing deadlines.
              </p>
            </div>
          ) : !isMobile ? (
            /* Desktop Clean Table matching Billing History */
            <div style={{ overflowX: 'auto' }}>
              <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left' }}>
                <thead>
                  <tr style={{ background: colors.tableHeaderBg, borderBottom: colors.cardBorder }}>
                    <th style={{ padding: '14px 20px', fontSize: 11.5, fontWeight: 600, color: colors.textSecondary }}>Tax Type &amp; Period</th>
                    <th style={{ padding: '14px 16px', fontSize: 11.5, fontWeight: 600, color: colors.textSecondary }}>Taxable Income</th>
                    <th style={{ padding: '14px 16px', fontSize: 11.5, fontWeight: 600, color: colors.textSecondary }}>Calculated Tax</th>
                    <th style={{ padding: '14px 16px', fontSize: 11.5, fontWeight: 600, color: colors.textSecondary }}>Due Date</th>
                    <th style={{ padding: '14px 16px', fontSize: 11.5, fontWeight: 600, color: colors.textSecondary }}>Status</th>
                    <th style={{ padding: '14px 20px', fontSize: 11.5, fontWeight: 600, color: colors.textSecondary, textAlign: 'right' }}>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {records.map((r, idx) => {
                    const taxInfo = NGN_TAX_TYPES.find(t => t.value === r.tax_type);
                    const st = getStatusStyle(r.status);
                    return (
                      <tr
                        key={r.id}
                        style={{
                          borderBottom: idx < records.length - 1 ? colors.cardBorder : 'none',
                          transition: 'background 0.15s',
                        }}
                      >
                        <td style={{ padding: '16px 20px' }}>
                          <div style={{ fontSize: 13.5, fontWeight: 700, color: colors.textPrimary }}>
                            {taxInfo?.name || r.tax_type}
                          </div>
                          <div style={{ fontSize: 11.5, color: colors.textMuted, marginTop: 2 }}>
                            {formatDate(r.period_start)} to {formatDate(r.period_end)}
                            {taxInfo && <span style={{ marginLeft: 6, color: colors.purpleText }}>· {taxInfo.rate} · {taxInfo.authority}</span>}
                          </div>
                        </td>
                        <td style={{ padding: '16px 16px', fontSize: 13.5, fontWeight: 600, color: colors.textSecondary }}>
                          {formatCurrency(r.taxable_income)}
                        </td>
                        <td style={{ padding: '16px 16px', fontSize: 14, fontWeight: 700, fontFamily: 'Space Grotesk, sans-serif', color: colors.textPrimary }}>
                          {formatCurrency(r.calculated_tax)}
                        </td>
                        <td style={{ padding: '16px 16px', fontSize: 12.5, color: r.due_date && new Date(r.due_date) < new Date() && r.status !== 'paid' ? colors.redText : colors.textSecondary }}>
                          {r.due_date ? formatDate(r.due_date) : 'N/A'}
                        </td>
                        <td style={{ padding: '16px 16px' }}>
                          <span style={{
                            display: 'inline-flex', alignItems: 'center', gap: 5,
                            padding: '4px 10px', borderRadius: 20,
                            background: st.bg, color: st.color,
                            fontSize: 11.5, fontWeight: 700, textTransform: 'capitalize',
                          }}>
                            {r.status}
                          </span>
                        </td>
                        <td style={{ padding: '16px 20px', textAlign: 'right' }}>
                          <div style={{ display: 'inline-flex', gap: 6 }}>
                            {r.status !== 'paid' && (
                              <button
                                onClick={() => updateStatus(r.id, 'paid')}
                                style={{
                                  display: 'inline-flex', alignItems: 'center', gap: 4,
                                  padding: '6px 11px', borderRadius: 8,
                                  background: colors.greenBadge, color: colors.greenText,
                                  fontSize: 11.5, fontWeight: 600, border: 'none', cursor: 'pointer',
                                }}
                              >
                                <CheckCircle size={12} /> Mark Paid
                              </button>
                            )}
                            {r.status === 'pending' && (
                              <button
                                onClick={() => updateStatus(r.id, 'filed')}
                                style={{
                                  display: 'inline-flex', alignItems: 'center', gap: 4,
                                  padding: '6px 11px', borderRadius: 8,
                                  background: colors.blueBadge, color: colors.blueText,
                                  fontSize: 11.5, fontWeight: 600, border: 'none', cursor: 'pointer',
                                }}
                              >
                                <Clock size={12} /> Mark Filed
                              </button>
                            )}
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          ) : (
            /* Mobile Clean List */
            <div style={{ display: 'flex', flexDirection: 'column' }}>
              {records.map((r, idx) => {
                const taxInfo = NGN_TAX_TYPES.find(t => t.value === r.tax_type);
                const st = getStatusStyle(r.status);
                return (
                  <div
                    key={r.id}
                    style={{
                      padding: '16px 18px',
                      borderBottom: idx < records.length - 1 ? colors.cardBorder : 'none',
                      display: 'flex',
                      flexDirection: 'column',
                      gap: 12,
                    }}
                  >
                    <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: 8 }}>
                      <div>
                        <div style={{ fontSize: 14, fontWeight: 700, color: colors.textPrimary }}>{taxInfo?.name || r.tax_type}</div>
                        <div style={{ fontSize: 11.5, color: colors.textMuted, marginTop: 2 }}>
                          {formatDate(r.period_start)} to {formatDate(r.period_end)}
                        </div>
                      </div>
                      <span style={{
                        padding: '3px 10px', borderRadius: 20,
                        background: st.bg, color: st.color,
                        fontSize: 11, fontWeight: 700, textTransform: 'capitalize',
                      }}>
                        {r.status}
                      </span>
                    </div>

                    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10, padding: 12, background: colors.pillBg, borderRadius: 12 }}>
                      <div>
                        <div style={{ fontSize: 11, color: colors.textMuted, marginBottom: 2 }}>Calculated Tax</div>
                        <div style={{ fontSize: 15, fontWeight: 700, fontFamily: 'Space Grotesk, sans-serif', color: colors.textPrimary }}>
                          {formatCurrency(r.calculated_tax)}
                        </div>
                      </div>
                      <div>
                        <div style={{ fontSize: 11, color: colors.textMuted, marginBottom: 2 }}>Taxable Income</div>
                        <div style={{ fontSize: 14, fontWeight: 600, color: colors.textSecondary }}>
                          {formatCurrency(r.taxable_income)}
                        </div>
                      </div>
                    </div>

                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 8 }}>
                      <div style={{ fontSize: 11.5, color: colors.textMuted }}>
                        {taxInfo && <span>Rate: <strong style={{ color: colors.textPrimary }}>{taxInfo.rate}</strong></span>}
                      </div>
                      <div style={{ display: 'flex', gap: 6 }}>
                        {r.status !== 'paid' && (
                          <button
                            onClick={() => updateStatus(r.id, 'paid')}
                            style={{
                              display: 'inline-flex', alignItems: 'center', gap: 4,
                              padding: '6px 12px', borderRadius: 8,
                              background: colors.greenBadge, color: colors.greenText,
                              fontSize: 11.5, fontWeight: 600, border: 'none', cursor: 'pointer',
                            }}
                          >
                            <CheckCircle size={11} /> Mark Paid
                          </button>
                        )}
                        {r.status === 'pending' && (
                          <button
                            onClick={() => updateStatus(r.id, 'filed')}
                            style={{
                              display: 'inline-flex', alignItems: 'center', gap: 4,
                              padding: '6px 12px', borderRadius: 8,
                              background: colors.blueBadge, color: colors.blueText,
                              fontSize: 11.5, fontWeight: 600, border: 'none', cursor: 'pointer',
                            }}
                          >
                            <Clock size={11} /> Mark Filed
                          </button>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </section>
        </>
      )}

      {/* ── Create Tax Record Modal ────────────────────── */}
      <Modal open={showModal} onClose={() => setShowModal(false)} title="Create Tax Record">
        <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
            <label style={{ fontSize: 13, fontWeight: 500, color: 'var(--text-secondary)' }}>Tax Type</label>
            <select
              value={form.tax_type}
              onChange={e => setForm(p => ({ ...p, tax_type: e.target.value as TaxRecord['tax_type'] }))}
              style={{ padding: '9px 12px', background: 'var(--bg-elevated)', border: '1px solid var(--bg-border)', borderRadius: 'var(--radius-md)', color: 'var(--text-primary)', outline: 'none' }}
            >
              {NGN_TAX_TYPES.map(t => (
                <option key={t.value} value={t.value}>{t.short}</option>
              ))}
            </select>
            {selectedTaxInfo && (
              <div style={{ padding: '9px 12px', background: 'var(--bg-elevated)', borderRadius: 'var(--radius-md)', border: '1px solid var(--bg-border)', fontSize: 12, color: 'var(--text-secondary)', lineHeight: 1.6 }}>
                <span style={{ color: 'var(--accent-light)', fontWeight: 600 }}>{selectedTaxInfo.authority}</span>
                {' · Deadline: '}<span style={{ color: 'var(--warning)' }}>{selectedTaxInfo.deadline}</span>
                <br />{selectedTaxInfo.description}
              </div>
            )}
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: isMobile ? '1fr' : '1fr 1fr', gap: 12 }}>
            <Input label="Period Start" type="date" value={form.period_start} onChange={e => setForm(p => ({ ...p, period_start: e.target.value }))} required />
            <Input label="Period End" type="date" value={form.period_end} onChange={e => setForm(p => ({ ...p, period_end: e.target.value }))} required />
          </div>

          <Input
            label={`Gross Income (₦) - leave blank to use ${formatCurrency(totalIncome)}`}
            type="number" min="0" step="0.01"
            placeholder={String(totalIncome)}
            value={form.gross_income}
            onChange={e => setForm(p => ({ ...p, gross_income: e.target.value }))}
          />

          {form.tax_type !== 'VAT' && (
            <Input
              label="Deductions (₦)"
              type="number" min="0" step="0.01"
              value={form.deductions}
              onChange={e => setForm(p => ({ ...p, deductions: e.target.value }))}
            />
          )}

          <Input label="Due Date" type="date" value={form.due_date} onChange={e => setForm(p => ({ ...p, due_date: e.target.value }))} />

          {previewTax !== null && (
            <div style={{ padding: '12px', background: 'var(--accent-dim)', borderRadius: 'var(--radius-md)', border: '1px solid var(--accent-border)' }}>
              <div style={{ fontSize: 12, color: 'var(--text-muted)', marginBottom: 4 }}>Estimated Tax</div>
              <div style={{ fontSize: 20, fontWeight: 700, fontFamily: 'Space Grotesk, sans-serif', color: 'var(--accent-light)' }}>
                {formatCurrency(previewTax)}
              </div>
              {form.tax_type === 'CIT' && (
                <div style={{ fontSize: 11, color: 'var(--text-muted)', marginTop: 4 }}>{citLabel(Number(form.gross_income))}</div>
              )}
            </div>
          )}

          <Input
            label="Notes (optional)"
            placeholder="Additional notes..."
            value={form.notes}
            onChange={e => setForm(p => ({ ...p, notes: e.target.value }))}
          />

          <div style={{ display: 'flex', gap: 8, justifyContent: 'flex-end' }}>
            <Button variant="secondary" type="button" onClick={() => setShowModal(false)}>Cancel</Button>
            <Button variant="primary" loading={saving} type="submit">Create Record</Button>
          </div>
        </form>
      </Modal>

      {/* ── Nigerian Business Tax Guide Modal ─────────── */}
      <Modal open={showGuide} onClose={() => setShowGuide(false)} title="Nigerian Business Tax Guide" size="lg">
        <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
          {NGN_TAX_TYPES.map(t => (
            <div key={t.value} style={{ padding: '14px 16px', background: 'var(--bg-elevated)', borderRadius: 'var(--radius-md)', border: '1px solid var(--bg-border)' }}>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 6 }}>
                <div style={{ fontSize: 14, fontWeight: 600, color: 'var(--text-primary)' }}>{t.name}</div>
                <div style={{ display: 'flex', gap: 8 }}>
                  <Badge variant="default">{t.rate}</Badge>
                  <Badge variant="info">{t.authority}</Badge>
                </div>
              </div>
              <div style={{ fontSize: 12, color: 'var(--text-secondary)', lineHeight: 1.65, marginBottom: 6 }}>{t.description}</div>
              <div style={{ fontSize: 11, color: 'var(--warning)', fontWeight: 500 }}>Filing deadline: {t.deadline}</div>
            </div>
          ))}
          <div style={{ padding: '12px 16px', background: 'rgba(245,158,11,0.07)', borderRadius: 'var(--radius-md)', border: '1px solid rgba(245,158,11,0.2)', fontSize: 12, color: 'var(--text-secondary)', lineHeight: 1.6 }}>
            Source: Nigeria Tax Act 2025 (NTA 2025) and NRS guidelines. Always verify with a certified tax consultant before statutory filing.
          </div>
          <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
            <Button variant="secondary" icon={<X size={14} />} onClick={() => setShowGuide(false)}>Close</Button>
          </div>
        </div>
      </Modal>
      <MonthlyVatReturnModal
        open={showVatModal}
        onClose={() => setShowVatModal(false)}
        onSaved={() => loadData(true)}
        onOpenPortal={() => {
          setShowVatModal(false);
          launchGuidedPortal('vat_wht_nrs', 'https://tssp.nrs.gov.ng');
        }}
      />
      <WhtScheduleModal
        open={showWhtModal}
        onClose={() => setShowWhtModal(false)}
        onSaved={() => loadData(true)}
        onOpenPortal={() => {
          setShowWhtModal(false);
          launchGuidedPortal('vat_wht_nrs', 'https://tssp.nrs.gov.ng');
        }}
      />
      <CgtCalculatorModal
        open={showCgtModal}
        onClose={() => setShowCgtModal(false)}
        onSaved={() => loadData(true)}
        onOpenPortal={() => {
          setShowCgtModal(false);
          launchGuidedPortal('cgt_stamp', 'https://tssp.nrs.gov.ng');
        }}
      />
      {user && (
        <>
          <StampDutyModal
            open={showStampModal}
            onClose={() => setShowStampModal(false)}
            userId={user.id}
            transactions={transactions}
            onSaved={() => loadData(true)}
            onOpenPortal={() => {
              setShowStampModal(false);
              launchGuidedPortal('cgt_stamp', 'https://www.stampduty.gov.ng');
            }}
          />
          <PresumptiveTaxModal
            open={showPresumptiveModal}
            onClose={() => setShowPresumptiveModal(false)}
            userId={user.id}
            transactions={transactions}
            onSaved={() => loadData(true)}
            onOpenPortal={(stateName) => {
              setShowPresumptiveModal(false);
              const targetState = stateName || workflowState.pit.state || 'Lagos';
              launchGuidedPortal('state_irs', resolveStateTaxGuide(targetState).portalUrl, targetState);
            }}
          />
          <CacAnnualReturnsModal
            open={showCacModal}
            onClose={() => setShowCacModal(false)}
            userId={user.id}
            businessName={profile?.business_name || profile?.full_name || 'Your Business'}
            transactions={transactions}
            onSaved={() => loadData(true)}
            onOpenPortal={() => {
              setShowCacModal(false);
              launchGuidedPortal('cac_returns', 'https://post.cac.gov.ng');
            }}
          />
        </>
      )}
      <TccReadinessModal
        open={showTccModal}
        onClose={() => setShowTccModal(false)}
        businessName={profile?.business_name || profile?.full_name || 'Your Business'}
        records={records}
        onOpenPortal={(track) => {
          setShowTccModal(false);
          if (track === 'pit') {
            const targetState = workflowState.pit.state || 'Lagos';
            launchGuidedPortal('state_irs', resolveStateTaxGuide(targetState).portalUrl, targetState);
          } else {
            launchGuidedPortal('cit_nrs', 'https://tssp.nrs.gov.ng');
          }
        }}
      />
      <StateTaxGuideModal
        open={showStateGuideModal}
        onClose={() => setShowStateGuideModal(false)}
        onLaunchTool={(cat: FilingGuideCategory) => {
          setShowStateGuideModal(false);
          if (cat === 'pit_annual') {
            guardTaxAction('Start PIT Filing', () => navigate('/app/tax/pit/new'));
          } else if (cat === 'paye') {
            guardTaxAction('Open Payroll PAYE', () => navigate('/app/payroll'));
          } else if (cat === 'state_levies') {
            guardTaxAction('Open WHT Schedule', () => setShowWhtModal(true));
          } else if (cat === 'federal_taxes') {
            guardTaxAction('Start CIT Filing', () => navigate('/app/tax/cit/new'));
          } else if (cat === 'cac_returns') {
            guardTaxAction('Prepare CAC Annual Return', () => setShowCacModal(true));
          }
        }}
      />
      <TaxFinderModal
        open={showTaxFinder}
        onClose={() => setShowTaxFinder(false)}
        initialAnswers={workflowState.finder}
        ledgerTurnover={totalIncome}
        defaultEntitySetup={
          /^RC/i.test(profile?.rc_bn_number || '')
            ? 'ltd_plc'
            : profile?.registration_type === 'registered'
            ? 'bn_partnership'
            : ('unregistered' as FinderEntitySetup)
        }
        onApplyRecommendations={handleApplyFinderRecommendations}
      />
    </div>
  );
}
