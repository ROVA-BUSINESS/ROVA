import { useEffect, useState, useMemo, useRef, type ChangeEvent } from 'react';
import { useLocation } from 'react-router-dom';
import { Users, Play, Briefcase, Landmark, FileSpreadsheet, Download, Upload, FileText, FolderOpen, BarChart3, ShieldCheck, Receipt } from 'lucide-react';
import { supabase, type Employee, type PayrollRun, type Account } from '../../lib/supabase';
import { useAuth } from '../../contexts/AuthContext';
import { formatCurrency } from '../../lib/format';
import Card from '../../components/ui/Card';
import Badge from '../../components/ui/Badge';
import Button from '../../components/ui/Button';
import EmployeesTab from './EmployeesTab';
import PayrollRunTab from './PayrollRunTab';
import LiabilitiesTab from './LiabilitiesTab';
import PayslipsTab from './PayslipsTab';
import PayeTaxTab from './PayeTaxTab';
import DocumentsCenterTab from './DocumentsCenterTab';
import PayrollReportsTab from './PayrollReportsTab';
import ComplianceTrackerTab from './ComplianceTrackerTab';
import {
  fetchCachedPayrollData,
  invalidateOnPayrollMutation,
  makeCacheScope,
  queryClient,
  queryKeys,
} from '../../lib/queryClient';
import ContractorsTab from './ContractorsTab';
import {
  downloadRovaPayrollWorkbook,
  parseRovaPayrollWorkbook,
  computeNta2025MonthlyPayroll,
} from '../../lib/rovaPayrollWorkbook';
import { exportLirsMonthlyPayeCSV, exportLirsAnnualFormH1CSV } from '../../lib/lirsExport';
import { calculateComprehensiveEmployeePayroll, DEFAULT_TAX_RULE_VERSIONS } from '../../lib/payrollRuleEngine';

type Tab =
  | 'employees'
  | 'payroll'
  | 'payslips'
  | 'paye'
  | 'liabilities'
  | 'documents'
  | 'reports'
  | 'compliance'
  | 'contractors';

export default function PayrollPage() {
  const { user, profile, isStaff, staffData } = useAuth();
  const effectiveUserId = isStaff && staffData ? staffData.owner_id : user?.id;
  const location = useLocation();
  const [tab, setTab] = useState<Tab>(
    location.state?.openCreateModal ? 'payroll' : 'employees'
  );
  const [employees, setEmployees] = useState<Employee[]>([]);
  const [runs, setRuns] = useState<PayrollRun[]>([]);
  const [accounts, setAccounts] = useState<Account[]>([]);
  const [loading, setLoading] = useState(true);
  const [exportingWorkbook, setExportingWorkbook] = useState(false);
  const [importingWorkbook, setImportingWorkbook] = useState(false);
  const [workbookNotice, setWorkbookNotice] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const cacheScope = useMemo(
    () => makeCacheScope(effectiveUserId, user?.id, isStaff),
    [effectiveUserId, user?.id, isStaff]
  );

  useEffect(() => {
    if (effectiveUserId) loadData();
  }, [effectiveUserId, user?.id, isStaff]);

  async function loadData(forceRefresh = false) {
    if (!effectiveUserId) return;
    if (forceRefresh) invalidateOnPayrollMutation(effectiveUserId);
    if (!queryClient.getQueryData(queryKeys.payrollEmployees(cacheScope))) setLoading(true);
    const { employees: emps, runs: runList, accounts: accs } = await fetchCachedPayrollData(cacheScope);
    setEmployees(emps);
    setRuns(runList);
    setAccounts(accs);
    setLoading(false);
  }

  function handlePayrollRefresh() {
    void loadData(true);
  }

  const companyDisplayName = profile?.business_name || profile?.full_name || 'Your Company Ltd';

  async function handleExportWorkbook(useSampleData: boolean) {
    setExportingWorkbook(true);
    setWorkbookNotice(null);
    try {
      await downloadRovaPayrollWorkbook({
        companyName: companyDisplayName,
        employees: useSampleData ? [] : employees,
        useSampleData,
      });
      setWorkbookNotice(
        useSampleData
          ? 'Downloaded ROVA Payroll Template (.xlsx) with fresh sample figures and NTA 2025 formulas.'
          : `Exported live ROVA Payroll Workbook (.xlsx) with ${activeEmployees.length} active staff.`
      );
    } catch (err) {
      setWorkbookNotice(err instanceof Error ? err.message : 'Failed to generate Excel workbook.');
    } finally {
      setExportingWorkbook(false);
    }
  }

  async function handleImportWorkbook(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file || !effectiveUserId) return;

    setImportingWorkbook(true);
    setWorkbookNotice(null);
    try {
      const parsed = await parseRovaPayrollWorkbook(file);
      if (parsed.length === 0) {
        setWorkbookNotice('No staff rows found in the Payroll sheet (sample rows are automatically skipped).');
        return;
      }

      const today = new Date().toISOString().split('T')[0];
      const existingByName = new Map(
        employees.map((emp) => [emp.full_name.trim().toLowerCase(), emp])
      );

      let added = 0;
      let updated = 0;

      for (const row of parsed) {
        const calc = computeNta2025MonthlyPayroll(row);
        const effectivePayeRate =
          row.monthlyGross > 0
            ? Math.round((calc.payeMonthly / row.monthlyGross) * 10000) / 100
            : 0;
        const metaParts = [
          row.stateOfResidence ? `[STATE:${row.stateOfResidence}]` : '',
          row.pfa ? `[PFA:${row.pfa}]` : '',
          row.pensionPin ? `[PIN:${row.pensionPin}]` : '',
          row.annualRent > 0 ? `[RENT:${row.annualRent}]` : '',
        ].filter(Boolean);
        const notes = metaParts.join(' ');

        const existing = existingByName.get(row.fullName.toLowerCase());
        if (existing) {
          const { error } = await supabase
            .from('employees')
            .update({
              role: row.jobTitle || existing.role,
              gross_salary: row.monthlyGross,
              paye_rate: effectivePayeRate,
              pension_rate: row.pensionEnabled ? 8 : 0,
              bank_name: row.bankName || existing.bank_name,
              bank_account: row.accountNumber || existing.bank_account,
              notes: notes || existing.notes,
              status: 'active',
            })
            .eq('id', existing.id);
          if (!error) updated += 1;
        } else {
          const { error } = await supabase.from('employees').insert({
            user_id: effectiveUserId,
            full_name: row.fullName,
            email: '',
            phone: '',
            role: row.jobTitle || 'Staff',
            department: 'General',
            employment_type: 'full_time',
            start_date: today,
            status: 'active',
            gross_salary: row.monthlyGross,
            paye_rate: effectivePayeRate,
            pension_rate: row.pensionEnabled ? 8 : 0,
            bank_name: row.bankName,
            bank_account: row.accountNumber,
            notes,
          });
          if (!error) added += 1;
        }
      }

      setWorkbookNotice(
        `Synced ROVA Payroll Workbook: ${added} employee${added === 1 ? '' : 's'} added, ${updated} updated.`
      );
      await loadData(true);
    } catch (err) {
      setWorkbookNotice(err instanceof Error ? err.message : 'Could not parse the uploaded .xlsx workbook.');
    } finally {
      setImportingWorkbook(false);
    }
  }

  // Executive summary calculations matching Nigerian Payroll Specification
  const activeEmployees = useMemo(() => employees.filter(e => e.status === 'active'), [employees]);
  const totalGrossPayroll = useMemo(() => activeEmployees.reduce((s, e) => s + (e.gross_salary || 0), 0), [activeEmployees]);
  
  // Calculate total net salaries for current active employees using effective-dated statutory rules
  const totalNetSalaries = useMemo(() => {
    return activeEmployees.reduce((sum, emp) => {
      const calc = calculateComprehensiveEmployeePayroll(
        emp,
        {},
        DEFAULT_TAX_RULE_VERSIONS[0],
        { activeStaffCount: activeEmployees.length }
      );
      return sum + calc.netPay;
    }, 0);
  }, [activeEmployees]);

  // Compute pending unremitted statutory liabilities
  const pendingLiabilities = useMemo(() => {
    const unremittedPaye = runs.filter(r => !r.notes?.includes('[PAYE_REMITTED]')).reduce((s, r) => s + (r.total_paye || 0), 0);
    const unremittedPension = runs.filter(r => !r.notes?.includes('[PENSION_REMITTED]')).reduce((s, r) => s + (r.total_pension || 0), 0);
    return unremittedPaye + unremittedPension;
  }, [runs]);

  const latestRun = runs[0];
  const runStatus = latestRun
    ? latestRun.notes?.includes('[SALARY_PAID]')
      ? 'Paid'
      : latestRun.status === 'processed'
      ? 'Approved'
      : 'Draft'
    : 'No Runs';

  const tabs: { key: Tab; label: string; icon: React.ElementType }[] = [
    { key: 'employees', label: 'Employees', icon: Users },
    { key: 'payroll', label: 'Payroll', icon: Play },
    { key: 'payslips', label: 'Payslips', icon: Receipt },
    { key: 'paye', label: 'PAYE & Tax', icon: FileText },
    { key: 'liabilities', label: 'Pension & Contributions', icon: Landmark },
    { key: 'documents', label: 'Documents', icon: FolderOpen },
    { key: 'reports', label: 'Reports', icon: BarChart3 },
    { key: 'compliance', label: 'Compliance Tracker', icon: ShieldCheck },
    { key: 'contractors', label: 'Contractors', icon: Briefcase },
  ];

  return (
    <div className="mobile-p-4" style={{ padding: 24, maxWidth: 1120, animation: 'fadeIn 0.3s ease' }}>
      {/* Header */}
      <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', flexWrap: 'wrap', gap: 14, marginBottom: 20 }}>
        <div>
          <h1 style={{ fontSize: 24, fontWeight: 800, margin: 0, letterSpacing: '-0.5px' }}>Payroll & Compensation</h1>
          <p style={{ color: 'var(--text-secondary)', fontSize: 13, margin: '4px 0 0' }}>
            Nigerian statutory payroll engine — automated salary expenses, PAYE, Pension (8%), and remittance liabilities
          </p>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
          <input
            ref={fileInputRef}
            type="file"
            accept=".xlsx"
            style={{ display: 'none' }}
            onChange={handleImportWorkbook}
          />
          <Button
            size="sm"
            variant="primary"
            icon={<FileSpreadsheet size={14} />}
            loading={exportingWorkbook}
            onClick={() => handleExportWorkbook(false)}
          >
            {activeEmployees.length > 0 ? 'Export Live Payroll (.xlsx)' : 'Download ROVA Payroll (.xlsx)'}
          </Button>
          <Button
            size="sm"
            variant="secondary"
            icon={<Download size={14} />}
            disabled={exportingWorkbook}
            onClick={() => handleExportWorkbook(true)}
          >
            Blank Template (.xlsx)
          </Button>
          <Button
            size="sm"
            variant="secondary"
            icon={<Upload size={14} />}
            loading={importingWorkbook}
            onClick={() => fileInputRef.current?.click()}
          >
            Import Workbook
          </Button>
          <Button
            size="sm"
            variant="secondary"
            icon={<Download size={14} />}
            onClick={() => {
              const { exportedCount } = exportLirsMonthlyPayeCSV(employees);
              setWorkbookNotice(`Exported official Lagos LIRS Monthly PAYE CSV (${exportedCount} active staff). Ready to upload on etax.lirs.net.`);
            }}
          >
            LIRS PAYE CSV
          </Button>
          <Button
            size="sm"
            variant="secondary"
            icon={<Download size={14} />}
            onClick={() => {
              const { exportedCount } = exportLirsAnnualFormH1CSV(employees);
              setWorkbookNotice(`Exported official Lagos LIRS Annual Form H1 CSV (${exportedCount} staff). Ready to upload on etax.lirs.net.`);
            }}
          >
            LIRS Form H1 CSV
          </Button>
        </div>
      </div>

      {workbookNotice && (
        <div
          style={{
            marginBottom: 16,
            padding: '10px 14px',
            borderRadius: 'var(--radius-md)',
            background: 'rgba(124, 58, 237, 0.08)',
            border: '1px solid rgba(124, 58, 237, 0.25)',
            fontSize: 12.5,
            color: 'var(--text-primary)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 10,
          }}
        >
          <span>{workbookNotice}</span>
          <button
            onClick={() => setWorkbookNotice(null)}
            style={{ background: 'none', border: 'none', color: 'var(--text-muted)', cursor: 'pointer', fontSize: 12 }}
          >
            Dismiss
          </button>
        </div>
      )}

      {/* Top Executive Summary Cards (Section 7 Architecture) */}
      <div className="mobile-grid-1 mobile-gap-4" style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: 14, marginBottom: 24 }}>
        {/* Total Gross Payroll */}
        <Card style={{ padding: 18 }}>
          <div style={{ fontSize: 11, color: 'var(--text-muted)', fontWeight: 600, textTransform: 'uppercase', letterSpacing: '0.5px' }}>
            Total Gross Payroll
          </div>
          <div style={{ fontSize: 22, fontWeight: 800, fontFamily: 'Space Grotesk, sans-serif', color: 'var(--text-primary)', marginTop: 6 }}>
            {formatCurrency(totalGrossPayroll)}
          </div>
          <div style={{ fontSize: 11.5, color: 'var(--text-muted)', marginTop: 4 }}>
            Recorded as Operating Expense
          </div>
        </Card>

        {/* Net Salaries */}
        <Card style={{ padding: 18 }}>
          <div style={{ fontSize: 11, color: 'var(--text-muted)', fontWeight: 600, textTransform: 'uppercase', letterSpacing: '0.5px' }}>
            Net Salaries Payable
          </div>
          <div style={{ fontSize: 22, fontWeight: 800, fontFamily: 'Space Grotesk, sans-serif', color: 'var(--success)', marginTop: 6 }}>
            {formatCurrency(totalNetSalaries)}
          </div>
          <div style={{ fontSize: 11.5, color: 'var(--text-muted)', marginTop: 4 }}>
            Net employee take-home pay
          </div>
        </Card>

        {/* Active Employees */}
        <Card style={{ padding: 18 }}>
          <div style={{ fontSize: 11, color: 'var(--text-muted)', fontWeight: 600, textTransform: 'uppercase', letterSpacing: '0.5px' }}>
            Active Employees
          </div>
          <div style={{ fontSize: 22, fontWeight: 800, fontFamily: 'Space Grotesk, sans-serif', color: 'var(--text-primary)', marginTop: 6 }}>
            {activeEmployees.length}
          </div>
          <div style={{ fontSize: 11.5, color: 'var(--text-muted)', marginTop: 4 }}>
            {employees.length} total staff records
          </div>
        </Card>

        {/* Statutory Liabilities / Latest Run */}
        <Card style={{ padding: 18 }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
            <span style={{ fontSize: 11, color: 'var(--text-muted)', fontWeight: 600, textTransform: 'uppercase', letterSpacing: '0.5px' }}>
              Pending Liabilities
            </span>
            <Badge variant={runStatus === 'Paid' ? 'success' : runStatus === 'Approved' ? 'info' : 'warning'}>
              {runStatus}
            </Badge>
          </div>
          <div style={{ fontSize: 22, fontWeight: 800, fontFamily: 'Space Grotesk, sans-serif', color: pendingLiabilities > 0 ? 'var(--warning)' : 'var(--text-primary)', marginTop: 6 }}>
            {formatCurrency(pendingLiabilities)}
          </div>
          <div style={{ fontSize: 11.5, color: 'var(--text-muted)', marginTop: 4 }}>
            Unremitted PAYE & Pension
          </div>
        </Card>
      </div>

      {/* Navigation Tabs */}
      <div style={{ display: 'flex', gap: 2, marginBottom: 24, background: 'var(--bg-elevated)', borderRadius: 'var(--radius-md)', padding: 4, width: 'fit-content', flexWrap: 'wrap' }}>
        {tabs.map(t => (
          <button key={t.key} onClick={() => setTab(t.key)}
            style={{
              display: 'flex', alignItems: 'center', gap: 7, padding: '7px 16px',
              borderRadius: 'var(--radius-sm)', fontSize: 13, fontWeight: 500,
              background: tab === t.key ? 'var(--bg-card)' : 'transparent',
              color: tab === t.key ? 'var(--text-primary)' : 'var(--text-muted)',
              transition: 'all 0.15s', boxShadow: tab === t.key ? 'var(--shadow-sm)' : 'none',
              border: tab === t.key ? '1px solid var(--bg-border)' : '1px solid transparent',
              cursor: 'pointer',
            }}
          >
            <t.icon size={13} />
            {t.label}
          </button>
        ))}
      </div>

      {loading ? (
        <div>{[1,2,3].map(i => <div key={i} className="skeleton" style={{ height: 56, marginBottom: 10 }} />)}</div>
      ) : tab === 'employees' ? (
        <EmployeesTab employees={employees} onRefresh={handlePayrollRefresh} />
      ) : tab === 'payroll' ? (
        <PayrollRunTab employees={employees} runs={runs} onRefresh={handlePayrollRefresh} locationState={location.state} />
      ) : tab === 'payslips' ? (
        <PayslipsTab employees={employees} runs={runs} />
      ) : tab === 'paye' ? (
        <PayeTaxTab employees={employees} />
      ) : tab === 'liabilities' ? (
        <LiabilitiesTab runs={runs} accounts={accounts} onRefresh={handlePayrollRefresh} />
      ) : tab === 'documents' ? (
        <DocumentsCenterTab employees={employees} runs={runs} />
      ) : tab === 'reports' ? (
        <PayrollReportsTab employees={employees} runs={runs} />
      ) : tab === 'compliance' ? (
        <ComplianceTrackerTab />
      ) : (
        <ContractorsTab />
      )}
    </div>
  );
}
