import { useEffect, useState, type FormEvent } from 'react';
import { Plus, Pencil, Archive, Users, Layers, ShieldCheck, Wallet, CheckCircle2 } from 'lucide-react';
import { supabase, type Employee, type EmployeeLoanAdvance } from '../../lib/supabase';
import { useAuth } from '../../contexts/AuthContext';
import { formatCurrency } from '../../lib/format';
import Card from '../../components/ui/Card';
import Button from '../../components/ui/Button';
import Badge from '../../components/ui/Badge';
import Modal from '../../components/ui/Modal';
import Input from '../../components/ui/Input';
import { useMobile } from '../../hooks/useMobile';
import { parseSalaryBreakdown, encodeSalaryBreakdown } from '../../lib/payrollService';
import { parseEmployeeTaxMeta, encodeEmployeeTaxMeta } from '../../lib/lirsExport';
import { NIGERIAN_STATES } from '../../lib/rovaPayrollWorkbook';
import { generateNextEmployeeCode, logPayrollAudit, upsertEmployeeSafe } from '../../lib/payrollStorageHelpers';
import { calculateComprehensiveEmployeePayroll, DEFAULT_TAX_RULE_VERSIONS } from '../../lib/payrollRuleEngine';

const EMPTY_FORM = {
  employee_code: '',
  full_name: '',
  email: '',
  phone: '',
  date_of_birth: '',
  gender: '',
  residential_address: '',
  next_of_kin_name: '',
  next_of_kin_phone: '',
  emergency_contact_name: '',
  emergency_contact_phone: '',
  role: '',
  department: '',
  employment_type: 'full_time' as Employee['employment_type'],
  payment_frequency: 'monthly' as NonNullable<Employee['payment_frequency']>,
  start_date: new Date().toISOString().split('T')[0],
  end_date: '',
  status: 'active' as Employee['status'],
  basic_salary: '',
  housing_allowance: '',
  transport_allowance: '',
  utility_allowance: '',
  medical_allowance: '',
  other_allowance: '',
  gross_salary: '',
  paye_rate: '7.5',
  pension_rate: '8.0',
  pension_enabled: true,
  nhf_enabled: false,
  nhis_enabled: false,
  annual_rent_paid: '',
  health_insurance_annual: '',
  life_assurance_annual: '',
  bank_name: '',
  bank_account: '',
  tax_state: 'Lagos',
  tax_jurisdiction: 'LIRS',
  payer_id: '',
  tin: '',
  nationality: 'Nigerian',
  pfa_name: '',
  rsa_pin: '',
  notes: '',
};

const STATUS_VARIANT: Record<Employee['status'], 'success' | 'warning' | 'error' | 'default'> = {
  active: 'success',
  inactive: 'warning',
  terminated: 'error',
  archived: 'default',
};

interface Props {
  employees: Employee[];
  onRefresh: () => void;
}

export default function EmployeesTab({ employees, onRefresh }: Props) {
  const { user, isStaff, staffData, can } = useAuth();
  const effectiveUserId = isStaff && staffData ? staffData.owner_id : user?.id;
  const isMobile = useMobile(1024);

  const canAddStaff = !isStaff || can('payroll.add_staff');
  const canEditStaff = !isStaff || can('payroll.edit_staff');

  const [showModal, setShowModal] = useState(false);
  const [editing, setEditing] = useState<Employee | null>(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [showArchived, setShowArchived] = useState(false);

  // Loans & Advances drawer
  const [loansModalEmp, setLoansModalEmp] = useState<Employee | null>(null);
  const [loans, setLoans] = useState<EmployeeLoanAdvance[]>([]);
  const [loanForm, setLoanForm] = useState({ record_type: 'advance' as 'advance' | 'loan', principal: '', monthly: '', notes: '' });
  const [savingLoan, setSavingLoan] = useState(false);

  useEffect(() => {
    if (effectiveUserId) void loadLoans();
  }, [effectiveUserId]);

  async function loadLoans() {
    if (!effectiveUserId) return;
    const { data } = await supabase
      .from('employee_loans_advances')
      .select('*')
      .eq('user_id', effectiveUserId)
      .order('created_at', { ascending: false });
    if (data) setLoans(data as EmployeeLoanAdvance[]);
  }

  function openNew() {
    setEditing(null);
    setSaveError(null);
    setForm({
      ...EMPTY_FORM,
      employee_code: generateNextEmployeeCode(employees),
    });
    setShowModal(true);
  }

  function openEdit(emp: Employee) {
    setEditing(emp);
    setSaveError(null);
    const breakdown = parseSalaryBreakdown(emp.notes, emp.gross_salary);
    const taxMeta = parseEmployeeTaxMeta(emp.notes);
    setForm({
      employee_code: emp.employee_code || generateNextEmployeeCode(employees),
      full_name: emp.full_name,
      email: emp.email || '',
      phone: emp.phone || '',
      date_of_birth: emp.date_of_birth || '',
      gender: emp.gender || '',
      residential_address: emp.residential_address || '',
      next_of_kin_name: emp.next_of_kin_name || '',
      next_of_kin_phone: emp.next_of_kin_phone || '',
      emergency_contact_name: emp.emergency_contact_name || '',
      emergency_contact_phone: emp.emergency_contact_phone || '',
      role: emp.role || '',
      department: emp.department || '',
      employment_type: emp.employment_type,
      payment_frequency: emp.payment_frequency || 'monthly',
      start_date: emp.start_date,
      end_date: emp.end_date || '',
      status: emp.status,
      basic_salary: String(emp.basic_salary ?? breakdown.basic ?? ''),
      housing_allowance: String(emp.housing_allowance ?? breakdown.housing ?? ''),
      transport_allowance: String(emp.transport_allowance ?? breakdown.transport ?? ''),
      utility_allowance: String(emp.utility_allowance ?? ''),
      medical_allowance: String(emp.medical_allowance ?? ''),
      other_allowance: String(emp.other_allowances ?? breakdown.other ?? ''),
      gross_salary: String(emp.gross_salary),
      paye_rate: String(emp.paye_rate ?? 7.5),
      pension_rate: String(emp.pension_rate ?? 8),
      pension_enabled: emp.pension_enabled ?? (emp.pension_rate ?? 8) > 0,
      nhf_enabled: emp.nhf_enabled ?? emp.notes?.includes('nhf=1') ?? false,
      nhis_enabled: emp.nhis_enabled ?? false,
      annual_rent_paid: String(emp.annual_rent_paid ?? (taxMeta.annualRent || '')),
      health_insurance_annual: String(emp.health_insurance_annual ?? ''),
      life_assurance_annual: String(emp.life_assurance_annual ?? ''),
      bank_name: emp.bank_name || '',
      bank_account: emp.bank_account || '',
      tax_state: emp.tax_state || taxMeta.stateOfResidence || 'Lagos',
      tax_jurisdiction: emp.tax_jurisdiction || `${emp.tax_state || taxMeta.stateOfResidence || 'Lagos'} IRS`,
      payer_id: taxMeta.payerId || '',
      tin: emp.tin || taxMeta.jrbTaxId || '',
      nationality: taxMeta.nationality || 'Nigerian',
      pfa_name: emp.pfa_name || taxMeta.pfa || '',
      rsa_pin: emp.rsa_pin || taxMeta.pensionPin || '',
      notes: emp.notes || '',
    });
    setShowModal(true);
  }

  function recomputeGrossFromParts(next: typeof form) {
    const basic = Number(next.basic_salary) || 0;
    const housing = Number(next.housing_allowance) || 0;
    const transport = Number(next.transport_allowance) || 0;
    const utility = Number(next.utility_allowance) || 0;
    const medical = Number(next.medical_allowance) || 0;
    const other = Number(next.other_allowance) || 0;
    const total = basic + housing + transport + utility + medical + other;
    return total > 0 ? String(total) : next.gross_salary;
  }

  function handleAllowanceChange(
    field: 'basic_salary' | 'housing_allowance' | 'transport_allowance' | 'utility_allowance' | 'medical_allowance' | 'other_allowance',
    val: string
  ) {
    setForm((prev) => {
      const updated = { ...prev, [field]: val };
      return { ...updated, gross_salary: recomputeGrossFromParts(updated) };
    });
  }

  function handleGrossChange(val: string) {
    const grossNum = Number(val) || 0;
    if (grossNum > 0) {
      setForm((prev) => ({
        ...prev,
        gross_salary: val,
        basic_salary: String(Math.round(grossNum * 0.5)),
        housing_allowance: String(Math.round(grossNum * 0.3)),
        transport_allowance: String(Math.round(grossNum * 0.2)),
        utility_allowance: '0',
        medical_allowance: '0',
        other_allowance: '0',
      }));
    } else {
      setForm((prev) => ({ ...prev, gross_salary: val }));
    }
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (!effectiveUserId) return;
    setSaving(true);
    setSaveError(null);

    const basic = Number(form.basic_salary) || 0;
    const housing = Number(form.housing_allowance) || 0;
    const transport = Number(form.transport_allowance) || 0;
    const utility = Number(form.utility_allowance) || 0;
    const medical = Number(form.medical_allowance) || 0;
    const other = Number(form.other_allowance) || 0;
    const gross = Number(form.gross_salary) || basic + housing + transport + utility + medical + other;

    const notesWithBreakdown = encodeSalaryBreakdown(
      { basic, housing, transport, other: other + utility + medical, nhf: form.nhf_enabled ? 1 : 0 },
      form.notes
    );
    const updatedNotes = encodeEmployeeTaxMeta(notesWithBreakdown, {
      stateOfResidence: form.tax_state,
      payerId: form.payer_id,
      jrbTaxId: form.tin,
      nationality: form.nationality,
      pfa: form.pfa_name,
      pensionPin: form.rsa_pin,
      annualRent: Number(form.annual_rent_paid) || 0,
    });

    const payload: Record<string, any> = {
      user_id: effectiveUserId,
      employee_code: form.employee_code || generateNextEmployeeCode(employees),
      full_name: form.full_name.trim(),
      email: form.email.trim(),
      phone: form.phone.trim(),
      date_of_birth: form.date_of_birth || null,
      gender: form.gender,
      residential_address: form.residential_address,
      next_of_kin_name: form.next_of_kin_name,
      next_of_kin_phone: form.next_of_kin_phone,
      emergency_contact_name: form.emergency_contact_name,
      emergency_contact_phone: form.emergency_contact_phone,
      role: form.role.trim(),
      department: form.department.trim() || 'General',
      employment_type: form.employment_type,
      payment_frequency: form.payment_frequency,
      start_date: form.start_date,
      end_date: form.end_date || null,
      status: form.status,
      gross_salary: gross,
      basic_salary: basic,
      housing_allowance: housing,
      transport_allowance: transport,
      utility_allowance: utility,
      medical_allowance: medical,
      other_allowances: other,
      paye_rate: Number(form.paye_rate) || 0,
      pension_rate: form.pension_enabled ? Number(form.pension_rate) || 8 : 0,
      pension_enabled: form.pension_enabled,
      nhf_enabled: form.nhf_enabled,
      nhis_enabled: form.nhis_enabled,
      annual_rent_paid: Number(form.annual_rent_paid) || 0,
      health_insurance_annual: Number(form.health_insurance_annual) || 0,
      life_assurance_annual: Number(form.life_assurance_annual) || 0,
      bank_name: form.bank_name.trim(),
      bank_account: form.bank_account.trim(),
      tax_state: form.tax_state,
      tax_jurisdiction: form.tax_jurisdiction || `${form.tax_state} IRS`,
      tin: form.tin.trim(),
      pfa_name: form.pfa_name.trim(),
      rsa_pin: form.rsa_pin.trim(),
      notes: updatedNotes,
      archived_at: form.status === 'archived' ? new Date().toISOString() : null,
    };

    const { error } = await upsertEmployeeSafe(editing?.id || null, payload);
    setSaving(false);
    if (error) {
      setSaveError(error.message || 'Could not save employee record.');
      return;
    }

    await logPayrollAudit({
      userId: effectiveUserId,
      actorUserId: user?.id,
      action: editing ? 'employee_updated' : 'employee_created',
      entityType: 'employee',
      entityId: editing?.id || payload.employee_code,
      details: { full_name: payload.full_name, gross_salary: gross, tax_state: form.tax_state },
    });

    setShowModal(false);
    onRefresh();
  }

  async function handleArchiveToggle(emp: Employee) {
    if (!effectiveUserId) return;
    const isArchived = emp.status === 'archived' || emp.status === 'inactive';
    const nextStatus = isArchived ? 'active' : 'inactive';
    if (!confirm(`${isArchived ? 'Reactivate' : 'Deactivate / Archive'} ${emp.full_name}?`)) return;
    await upsertEmployeeSafe(emp.id, { ...emp, status: nextStatus });
    await logPayrollAudit({
      userId: effectiveUserId,
      actorUserId: user?.id,
      action: isArchived ? 'employee_reactivated' : 'employee_deactivated',
      entityType: 'employee',
      entityId: emp.id,
      details: { full_name: emp.full_name, status: nextStatus },
    });
    onRefresh();
  }

  async function handleAddLoanAdvance(e: FormEvent) {
    e.preventDefault();
    if (!loansModalEmp || !effectiveUserId) return;
    const principal = Math.max(0, Number(loanForm.principal) || 0);
    const monthly = Math.max(0, Number(loanForm.monthly) || 0);
    if (principal <= 0) return;

    setSavingLoan(true);
    await supabase.from('employee_loans_advances').insert({
      user_id: effectiveUserId,
      employee_id: loansModalEmp.id,
      record_type: loanForm.record_type,
      principal_amount: principal,
      monthly_repayment: monthly || principal,
      balance_remaining: principal,
      issued_date: new Date().toISOString().split('T')[0],
      status: 'active',
      notes: loanForm.notes,
    });
    await logPayrollAudit({
      userId: effectiveUserId,
      actorUserId: user?.id,
      action: `employee_${loanForm.record_type}_recorded`,
      entityType: 'employee_loans_advances',
      entityId: loansModalEmp.id,
      details: { principal, monthly },
    });
    setSavingLoan(false);
    setLoanForm({ record_type: 'advance', principal: '', monthly: '', notes: '' });
    void loadLoans();
  }

  async function handleSettleLoan(item: EmployeeLoanAdvance) {
    await supabase.from('employee_loans_advances').update({ status: 'settled', balance_remaining: 0 }).eq('id', item.id);
    void loadLoans();
  }

  function f(field: keyof typeof EMPTY_FORM) {
    return (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) =>
      setForm((p) => ({ ...p, [field]: e.target.value }));
  }

  const visibleEmployees = showArchived
    ? employees
    : employees.filter((e) => e.status !== 'archived');
  const activeCount = employees.filter((e) => e.status === 'active').length;
  const totalPayroll = employees.filter((e) => e.status === 'active').reduce((s, e) => s + e.gross_salary, 0);

  return (
    <div>
      <div className="mobile-grid-1 mobile-gap-4" style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 16, marginBottom: 24 }}>
        <Card>
          <div style={{ fontSize: 11, color: 'var(--text-muted)', marginBottom: 6, fontWeight: 500, textTransform: 'uppercase', letterSpacing: '0.5px' }}>Total Staff</div>
          <div style={{ fontSize: 24, fontWeight: 700, fontFamily: 'Space Grotesk, sans-serif', color: 'var(--text-primary)' }}>{employees.length}</div>
        </Card>
        <Card>
          <div style={{ fontSize: 11, color: 'var(--text-muted)', marginBottom: 6, fontWeight: 500, textTransform: 'uppercase', letterSpacing: '0.5px' }}>Active Employees</div>
          <div style={{ fontSize: 24, fontWeight: 700, fontFamily: 'Space Grotesk, sans-serif', color: 'var(--text-primary)' }}>{activeCount}</div>
        </Card>
        <Card>
          <div style={{ fontSize: 11, color: 'var(--text-muted)', marginBottom: 6, fontWeight: 500, textTransform: 'uppercase', letterSpacing: '0.5px' }}>Monthly Gross Payroll</div>
          <div style={{ fontSize: 22, fontWeight: 700, fontFamily: 'Space Grotesk, sans-serif', color: 'var(--text-primary)' }}>{formatCurrency(totalPayroll)}</div>
        </Card>
      </div>

      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10, marginBottom: 16 }}>
        <div>
          <h3 style={{ fontSize: 15, fontWeight: 600, margin: 0 }}>Employee Database &amp; Statutory Records</h3>
          <p style={{ fontSize: 12, color: 'var(--text-muted)', margin: '2px 0 0' }}>
            Personal biodata, salary structure, pension RSA, TIN, tax residence &amp; staff loan balances
          </p>
        </div>
        <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
          <Button variant="secondary" size="sm" onClick={() => setShowArchived((v) => !v)}>
            {showArchived ? 'Hide Archived' : 'Show Archived'}
          </Button>
          {canAddStaff && (
            <Button variant="primary" size="sm" icon={<Plus size={14} />} onClick={openNew}>
              Add Employee
            </Button>
          )}
        </div>
      </div>

      {visibleEmployees.length === 0 ? (
        <Card>
          <div style={{ textAlign: 'center', padding: '48px 20px' }}>
            <Users size={36} color="var(--text-disabled)" style={{ margin: '0 auto 12px' }} />
            <p style={{ color: 'var(--text-muted)', fontSize: 14 }}>No employees yet</p>
            <p style={{ color: 'var(--text-disabled)', fontSize: 12, marginTop: 4, marginBottom: 16 }}>
              Add your first employee to configure salary, NTA 2025 PAYE, pension &amp; onboarding documents
            </p>
            {canAddStaff && (
              <Button variant="primary" icon={<Plus size={14} />} onClick={openNew}>Add Employee</Button>
            )}
          </div>
        </Card>
      ) : (
        <Card style={{ padding: 0, overflow: 'hidden' }}>
          <div className="mobile-table-container">
            <table className="transaction-table" style={{ width: '100%', borderCollapse: 'collapse' }}>
              <thead>
                <tr style={{ background: 'var(--bg-elevated)' }}>
                  {[
                    { label: 'Staff & ID' },
                    { label: 'Role / State', hideMobile: true },
                    { label: 'Gross Salary' },
                    { label: 'NTA 2025 PAYE', hideMobile: true },
                    { label: 'Pension (8%)', hideMobile: true },
                    { label: 'Status' },
                    { label: 'Actions' },
                  ].map((h) => (
                    <th key={h.label} className={h.hideMobile ? 'mobile-hide' : 'mobile-tight-td'} style={{ padding: '10px 14px', textAlign: 'left', fontSize: 11, fontWeight: 600, color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.5px' }}>
                      {h.label}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {visibleEmployees.map((emp, i) => {
                  const calc = calculateComprehensiveEmployeePayroll(emp, {}, DEFAULT_TAX_RULE_VERSIONS[0], { activeStaffCount: activeCount || 1 });
                  const taxMeta = parseEmployeeTaxMeta(emp.notes);
                  const activeLoansCount = loans.filter((l) => l.employee_id === emp.id && l.status === 'active').length;

                  return (
                    <tr key={emp.id} style={{ borderTop: i > 0 ? '1px solid var(--bg-border)' : 'none' }}>
                      <td className="mobile-tight-td" style={{ padding: '12px 14px' }}>
                        <div style={{ fontSize: 13, fontWeight: 700, color: 'var(--text-primary)' }}>{emp.full_name}</div>
                        <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>
                          {calc.employeeCode} {emp.email ? `· ${emp.email}` : ''}
                        </div>
                      </td>
                      <td className="mobile-hide" style={{ padding: '12px 14px' }}>
                        <div style={{ fontSize: 13, color: 'var(--text-primary)' }}>{emp.role || 'Staff'} · {emp.department || 'General'}</div>
                        <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>
                          {emp.tax_state || taxMeta.stateOfResidence || 'Lagos'} IRS · {emp.pfa_name || taxMeta.pfa || 'No PFA'}
                        </div>
                      </td>
                      <td className="mobile-tight-td" style={{ padding: '12px 14px', fontSize: 13, fontFamily: 'Space Grotesk, sans-serif', color: 'var(--text-primary)', fontWeight: 700 }}>
                        {formatCurrency(calc.grossSalary)}
                      </td>
                      <td className="mobile-hide" style={{ padding: '12px 14px', fontSize: 12, color: 'var(--warning)', fontFamily: 'Space Grotesk' }}>
                        {formatCurrency(calc.payeTax)}
                      </td>
                      <td className="mobile-hide" style={{ padding: '12px 14px', fontSize: 12, color: 'var(--info)', fontFamily: 'Space Grotesk' }}>
                        {formatCurrency(calc.employeePension)}
                      </td>
                      <td className="mobile-tight-td" style={{ padding: '12px 14px' }}>
                        <Badge variant={STATUS_VARIANT[emp.status]}>{emp.status}</Badge>
                      </td>
                      <td className="mobile-tight-td" style={{ padding: '12px 14px' }}>
                        <div style={{ display: 'flex', gap: 6, alignItems: 'center' }}>
                          {canEditStaff && (
                            <>
                              <button onClick={() => openEdit(emp)} title="Edit Employee" style={{ padding: 6, borderRadius: 6, border: 'none', background: 'var(--bg-elevated)', color: 'var(--text-secondary)', cursor: 'pointer' }}>
                                <Pencil size={13} />
                              </button>
                              <button onClick={() => setLoansModalEmp(emp)} title="Loans & Advances" style={{ padding: '5px 8px', borderRadius: 6, border: 'none', background: activeLoansCount > 0 ? 'rgba(245,158,11,0.16)' : 'var(--bg-elevated)', color: activeLoansCount > 0 ? '#f59e0b' : 'var(--text-secondary)', cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: 4, fontSize: 11 }}>
                                <Wallet size={12} />
                                {activeLoansCount > 0 ? activeLoansCount : ''}
                              </button>
                              <button onClick={() => void handleArchiveToggle(emp)} title={emp.status === 'active' ? 'Deactivate / Archive' : 'Reactivate'} style={{ padding: 6, borderRadius: 6, border: 'none', background: 'var(--bg-elevated)', color: 'var(--text-muted)', cursor: 'pointer' }}>
                                <Archive size={13} />
                              </button>
                            </>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </Card>
      )}

      {/* MODAL: ADD / EDIT FULL EMPLOYEE RECORD */}
      <Modal open={showModal} onClose={() => setShowModal(false)} title={editing ? `Edit Employee (${form.employee_code})` : `Add New Employee (${form.employee_code})`} size="lg">
        <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          <div style={{ fontSize: 12, fontWeight: 700, color: 'var(--accent-light)', textTransform: 'uppercase' }}>1. Personal Information</div>
          <div style={{ display: 'grid', gridTemplateColumns: isMobile ? '1fr' : '1fr 1fr 1fr', gap: 10 }}>
            <Input label="Employee ID (Auto)" value={form.employee_code} onChange={f('employee_code')} />
            <Input label="Full Name *" placeholder="e.g. Chinedu Nwosu" value={form.full_name} onChange={f('full_name')} required />
            <Input label="Work Email" type="email" placeholder="name@company.com" value={form.email} onChange={f('email')} />
            <Input label="Phone Number" placeholder="08012345678" value={form.phone} onChange={f('phone')} />
            <Input label="Date of Birth" type="date" value={form.date_of_birth} onChange={f('date_of_birth')} />
            <div>
              <label style={{ display: 'block', fontSize: 12, fontWeight: 600, color: 'var(--text-muted)', marginBottom: 5 }}>Gender (optional)</label>
              <select value={form.gender} onChange={f('gender')} style={{ width: '100%', padding: '9px 12px', borderRadius: 8, background: 'var(--bg-elevated)', border: '1px solid var(--bg-border)', color: 'var(--text-primary)' }}>
                <option value="">Prefer not to say</option>
                <option value="Male">Male</option>
                <option value="Female">Female</option>
              </select>
            </div>
          </div>
          <Input label="Residential Address" placeholder="Street, City, State" value={form.residential_address} onChange={f('residential_address')} />
          <div style={{ display: 'grid', gridTemplateColumns: isMobile ? '1fr' : '1fr 1fr', gap: 10 }}>
            <Input label="Next of Kin Name" placeholder="Full name" value={form.next_of_kin_name} onChange={f('next_of_kin_name')} />
            <Input label="Next of Kin Phone" placeholder="Phone number" value={form.next_of_kin_phone} onChange={f('next_of_kin_phone')} />
            <Input label="Emergency Contact Name" placeholder="Full name" value={form.emergency_contact_name} onChange={f('emergency_contact_name')} />
            <Input label="Emergency Contact Phone" placeholder="Phone number" value={form.emergency_contact_phone} onChange={f('emergency_contact_phone')} />
          </div>

          <div style={{ fontSize: 12, fontWeight: 700, color: 'var(--accent-light)', textTransform: 'uppercase', marginTop: 4 }}>2. Employment &amp; Tax Jurisdiction</div>
          <div style={{ display: 'grid', gridTemplateColumns: isMobile ? '1fr' : '1fr 1fr 1fr', gap: 10 }}>
            <Input label="Job Title" placeholder="Operations Manager" value={form.role} onChange={f('role')} />
            <Input label="Department" placeholder="Finance" value={form.department} onChange={f('department')} />
            <div>
              <label style={{ display: 'block', fontSize: 12, fontWeight: 600, color: 'var(--text-muted)', marginBottom: 5 }}>Employment Type</label>
              <select value={form.employment_type} onChange={f('employment_type')} style={{ width: '100%', padding: '9px 12px', borderRadius: 8, background: 'var(--bg-elevated)', border: '1px solid var(--bg-border)', color: 'var(--text-primary)' }}>
                <option value="full_time">Full Time</option>
                <option value="part_time">Part Time</option>
                <option value="contract">Contract</option>
                <option value="temporary">Temporary</option>
              </select>
            </div>
            <div>
              <label style={{ display: 'block', fontSize: 12, fontWeight: 600, color: 'var(--text-muted)', marginBottom: 5 }}>Payment Frequency</label>
              <select value={form.payment_frequency} onChange={f('payment_frequency')} style={{ width: '100%', padding: '9px 12px', borderRadius: 8, background: 'var(--bg-elevated)', border: '1px solid var(--bg-border)', color: 'var(--text-primary)' }}>
                <option value="monthly">Monthly (12/yr)</option>
                <option value="biweekly">Bi-Weekly (26/yr)</option>
                <option value="weekly">Weekly (52/yr)</option>
              </select>
            </div>
            <Input label="Start Date" type="date" value={form.start_date} onChange={f('start_date')} required />
            <Input label="End Date (if applicable)" type="date" value={form.end_date} onChange={f('end_date')} />
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: isMobile ? '1fr' : '1fr 1fr', gap: 10 }}>
            <Input label="Bank Name" placeholder="GTBank / Access / Zenith" value={form.bank_name} onChange={f('bank_name')} />
            <Input label="Bank Account Number" placeholder="10-digit NUBAN" value={form.bank_account} onChange={f('bank_account')} />
            <div>
              <label style={{ display: 'block', fontSize: 12, fontWeight: 600, color: 'var(--text-muted)', marginBottom: 5 }}>State of Tax Residence</label>
              <select
                value={form.tax_state}
                onChange={(e) => setForm((p) => ({ ...p, tax_state: e.target.value, tax_jurisdiction: `${e.target.value} IRS` }))}
                style={{ width: '100%', padding: '9px 12px', borderRadius: 8, background: 'var(--bg-elevated)', border: '1px solid var(--bg-border)', color: 'var(--text-primary)' }}
              >
                {NIGERIAN_STATES.map((st) => <option key={st} value={st}>{st}</option>)}
              </select>
            </div>
            <Input label="Tax Jurisdiction / Authority" value={form.tax_jurisdiction} onChange={f('tax_jurisdiction')} />
            <Input label="TIN / JTB / JRB Tax ID" placeholder="Tax ID" value={form.tin} onChange={f('tin')} />
            <Input label="State Payer ID (e.g. LIRS N-ID)" placeholder="N-xxxxxxx" value={form.payer_id} onChange={f('payer_id')} />
          </div>

          {/* Salary Structure */}
          <div style={{ padding: '14px', background: 'var(--bg-elevated)', borderRadius: 'var(--radius-md)', border: '1px solid var(--bg-border)' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 6, marginBottom: 10 }}>
              <Layers size={14} color="var(--accent-primary)" />
              <span style={{ fontSize: 13, fontWeight: 700 }}>3. Salary Structure &amp; Statutory Reliefs</span>
            </div>
            <div style={{ display: 'grid', gridTemplateColumns: isMobile ? '1fr' : 'repeat(3, 1fr)', gap: 10 }}>
              <Input label="Basic Salary (₦) *" type="number" min="0" value={form.basic_salary} onChange={(e) => handleAllowanceChange('basic_salary', e.target.value)} required />
              <Input label="Housing (₦)" type="number" min="0" value={form.housing_allowance} onChange={(e) => handleAllowanceChange('housing_allowance', e.target.value)} />
              <Input label="Transport (₦)" type="number" min="0" value={form.transport_allowance} onChange={(e) => handleAllowanceChange('transport_allowance', e.target.value)} />
              <Input label="Utility (₦)" type="number" min="0" value={form.utility_allowance} onChange={(e) => handleAllowanceChange('utility_allowance', e.target.value)} />
              <Input label="Medical (₦)" type="number" min="0" value={form.medical_allowance} onChange={(e) => handleAllowanceChange('medical_allowance', e.target.value)} />
              <Input label="Other Allowances (₦)" type="number" min="0" value={form.other_allowance} onChange={(e) => handleAllowanceChange('other_allowance', e.target.value)} />
            </div>
            <div style={{ marginTop: 10, display: 'grid', gridTemplateColumns: isMobile ? '1fr' : '1fr 1fr 1fr', gap: 10 }}>
              <Input label="Total Monthly Gross (₦) *" type="number" min="0" value={form.gross_salary} onChange={(e) => handleGrossChange(e.target.value)} required />
              <Input label="Annual Rent Paid (Rent Relief)" type="number" min="0" placeholder="0" value={form.annual_rent_paid} onChange={f('annual_rent_paid')} />
              <Input label="Annual Health / Life Relief (₦)" type="number" min="0" placeholder="0" value={form.life_assurance_annual} onChange={f('life_assurance_annual')} />
            </div>
          </div>

          {/* Pension Information */}
          <div style={{ padding: '14px', background: 'var(--bg-elevated)', borderRadius: 'var(--radius-md)', border: '1px solid var(--bg-border)' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 6, marginBottom: 8 }}>
              <ShieldCheck size={14} color="var(--warning)" />
              <span style={{ fontSize: 13, fontWeight: 700 }}>4. Pension &amp; Statutory Opt-ins</span>
            </div>
            <div style={{ display: 'grid', gridTemplateColumns: isMobile ? '1fr' : '1fr 1fr 1fr', gap: 10 }}>
              <Input label="PFA Name" placeholder="e.g. Stanbic IBTC Pension" value={form.pfa_name} onChange={f('pfa_name')} />
              <Input label="RSA / Pension PIN" placeholder="PEN..." value={form.rsa_pin} onChange={f('rsa_pin')} />
              <Input label="Employee Pension Rate (%)" type="number" min="0" max="100" step="0.1" value={form.pension_rate} onChange={f('pension_rate')} />
            </div>
            <div style={{ display: 'flex', gap: 18, flexWrap: 'wrap', marginTop: 10, fontSize: 12.5 }}>
              <label style={{ display: 'flex', alignItems: 'center', gap: 6, cursor: 'pointer' }}>
                <input type="checkbox" checked={form.pension_enabled} onChange={(e) => setForm((p) => ({ ...p, pension_enabled: e.target.checked }))} />
                Enable Pension (PRA 2014)
              </label>
              <label style={{ display: 'flex', alignItems: 'center', gap: 6, cursor: 'pointer' }}>
                <input type="checkbox" checked={form.nhf_enabled} onChange={(e) => setForm((p) => ({ ...p, nhf_enabled: e.target.checked }))} />
                Enable NHF (2.5% of Basic)
              </label>
              <label style={{ display: 'flex', alignItems: 'center', gap: 6, cursor: 'pointer' }}>
                <input type="checkbox" checked={form.nhis_enabled} onChange={(e) => setForm((p) => ({ ...p, nhis_enabled: e.target.checked }))} />
                Enable NHIS / HMO
              </label>
            </div>
          </div>

          {saveError && <div style={{ fontSize: 12.5, color: 'var(--error)' }}>{saveError}</div>}

          <div style={{ display: 'flex', gap: 8, justifyContent: 'flex-end', paddingTop: 6 }}>
            <Button variant="secondary" type="button" onClick={() => setShowModal(false)}>Cancel</Button>
            <Button variant="primary" loading={saving} type="submit">{editing ? 'Save Changes' : 'Save Employee'}</Button>
          </div>
        </form>
      </Modal>

      {/* MODAL: EMPLOYEE LOANS & SALARY ADVANCES */}
      <Modal open={Boolean(loansModalEmp)} onClose={() => setLoansModalEmp(null)} title={`Loans & Advances — ${loansModalEmp?.full_name || ''}`} size="md">
        <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          <form onSubmit={handleAddLoanAdvance} style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10, padding: 12, background: 'var(--bg-elevated)', borderRadius: 10 }}>
            <div>
              <label style={{ display: 'block', fontSize: 12, fontWeight: 600, marginBottom: 4 }}>Type</label>
              <select
                value={loanForm.record_type}
                onChange={(e) => setLoanForm((p) => ({ ...p, record_type: e.target.value as 'advance' | 'loan' }))}
                style={{ width: '100%', padding: '8px 10px', borderRadius: 8, background: 'var(--bg-card)', border: '1px solid var(--bg-border)', color: 'var(--text-primary)' }}
              >
                <option value="advance">Salary Advance</option>
                <option value="loan">Employee Loan</option>
              </select>
            </div>
            <Input label="Principal Amount (₦)" type="number" min="1" value={loanForm.principal} onChange={(e) => setLoanForm((p) => ({ ...p, principal: e.target.value }))} required />
            <Input label="Monthly Deduction (₦)" type="number" min="1" value={loanForm.monthly} onChange={(e) => setLoanForm((p) => ({ ...p, monthly: e.target.value }))} />
            <Input label="Notes" placeholder="Reason" value={loanForm.notes} onChange={(e) => setLoanForm((p) => ({ ...p, notes: e.target.value }))} />
            <div style={{ gridColumn: '1 / -1', display: 'flex', justifyContent: 'flex-end' }}>
              <Button type="submit" size="sm" variant="primary" loading={savingLoan}>Record Balance</Button>
            </div>
          </form>

          <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            {loans.filter((l) => l.employee_id === loansModalEmp?.id).map((item) => (
              <div key={item.id} style={{ padding: 10, borderRadius: 8, background: 'var(--bg-elevated)', border: '1px solid var(--bg-border)', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <div style={{ fontSize: 12.5 }}>
                  <strong>{item.record_type.toUpperCase()}</strong> · Principal {formatCurrency(item.principal_amount)} · Balance {formatCurrency(item.balance_remaining)}
                  <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>Monthly recovery: {formatCurrency(item.monthly_repayment)} · {item.status}</div>
                </div>
                {item.status === 'active' && (
                  <Button size="sm" variant="secondary" icon={<CheckCircle2 size={12} />} onClick={() => void handleSettleLoan(item)}>
                    Mark Settled
                  </Button>
                )}
              </div>
            ))}
          </div>
        </div>
      </Modal>
    </div>
  );
}
