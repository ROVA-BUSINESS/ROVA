import { supabase, type Employee } from './supabase';
import type { CompanyBranding } from './payrollDocumentGenerator';

export function generateNextEmployeeCode(existing: Employee[]): string {
  let maxNum = 0;
  for (const e of existing) {
    const m = String(e.employee_code || '').match(/EMP-(\d+)/i);
    if (m) maxNum = Math.max(maxNum, Number(m[1]) || 0);
  }
  const next = Math.max(maxNum + 1, existing.length + 1);
  return `EMP-${String(next).padStart(3, '0')}`;
}

export function loadCompanyBranding(userId: string, fallbackName = 'ROVA Business', fallbackAddress = 'Nigeria'): CompanyBranding {
  try {
    const raw = localStorage.getItem(`rova_payroll_branding_${userId}`);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<CompanyBranding>;
      return {
        companyName: parsed.companyName || fallbackName,
        companyAddress: parsed.companyAddress || fallbackAddress,
        cacNumber: parsed.cacNumber || '',
        tin: parsed.tin || '',
        signatoryName: parsed.signatoryName || 'Authorised Signatory',
        signatoryTitle: parsed.signatoryTitle || 'Director / Payroll Admin',
        logoUrl: '/rova-logo-transparent.png',
      };
    }
  } catch {
    // ignore storage errors
  }
  return {
    companyName: fallbackName,
    companyAddress: fallbackAddress,
    cacNumber: '',
    tin: '',
    signatoryName: 'Authorised Signatory',
    signatoryTitle: 'Director / Payroll Admin',
    logoUrl: '/rova-logo-transparent.png',
  };
}

export function saveCompanyBranding(userId: string, branding: CompanyBranding) {
  try {
    localStorage.setItem(`rova_payroll_branding_${userId}`, JSON.stringify(branding));
  } catch {
    // ignore storage errors
  }
}

export async function logPayrollAudit(params: {
  userId: string;
  actorUserId?: string;
  action: string;
  entityType: string;
  entityId?: string;
  details?: Record<string, unknown>;
}) {
  try {
    await supabase.from('payroll_audit_logs').insert({
      user_id: params.userId,
      actor_user_id: params.actorUserId || params.userId,
      action: params.action,
      entity_type: params.entityType,
      entity_id: params.entityId || '',
      details: params.details || {},
    });
  } catch {
    // Graceful non-blocking audit log fallback when migration hasn't been applied yet
  }
}

/**
 * Inserts or updates an employee row, automatically stripping extended columns
 * and retrying with the base schema if the migration hasn't been pushed to Supabase yet.
 */
export async function upsertEmployeeSafe(
  editingId: string | null,
  fullPayload: Record<string, any>
): Promise<{ error: any }> {
  const op = editingId
    ? await supabase.from('employees').update(fullPayload).eq('id', editingId)
    : await supabase.from('employees').insert(fullPayload);

  if (!op.error) return { error: null };

  const msg = String(op.error.message || '').toLowerCase();
  if (msg.includes('column') || msg.includes('constraint')) {
    const basePayload = {
      user_id: fullPayload.user_id,
      full_name: fullPayload.full_name,
      email: fullPayload.email,
      phone: fullPayload.phone,
      role: fullPayload.role,
      department: fullPayload.department,
      employment_type: fullPayload.employment_type === 'temporary' ? 'contract' : fullPayload.employment_type,
      start_date: fullPayload.start_date,
      end_date: fullPayload.end_date || null,
      status: fullPayload.status === 'archived' ? 'inactive' : (fullPayload.status || 'active'),
      gross_salary: fullPayload.gross_salary,
      paye_rate: fullPayload.paye_rate,
      pension_rate: fullPayload.pension_rate,
      bank_name: fullPayload.bank_name,
      bank_account: fullPayload.bank_account,
      notes: fullPayload.notes,
    };
    const retry = editingId
      ? await supabase.from('employees').update(basePayload).eq('id', editingId)
      : await supabase.from('employees').insert(basePayload);
    return { error: retry.error };
  }
  return { error: op.error };
}
