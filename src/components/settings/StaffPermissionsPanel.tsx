import { useEffect, useMemo, useState } from 'react';
import {
  Shield, Users, Lock, Plus, Copy, Trash2, Check, EyeOff, AlertTriangle, Sliders, Ban, CheckCircle,
} from 'lucide-react';
import { supabase, type TeamMember } from '../../lib/supabase';
import { useAuth } from '../../contexts/AuthContext';
import {
  fetchCachedBusinessPrivacy,
  fetchCachedCustomRoles,
  fetchCachedTeamMembers,
  invalidateOnStaffOrSettingsMutation,
  makeCacheScope,
} from '../../lib/queryClient';
import {
  DEFAULT_STAFF_ROLES,
  PERMISSION_CATEGORIES,
  PERMISSION_DEFINITIONS,
  type PermissionKey,
  type PermissionMap,
  type StaffRoleDefinition,
  type FinancialPrivacyConfig,
  createPermissionMap,
  resolveEffectivePermissions,
  getSensitivePermissionsHeld,
  saveBusinessCustomRole,
  deleteBusinessCustomRole,
  saveBusinessPrivacyConfig,
} from '../../lib/rbac';
import Card from '../ui/Card';
import Button from '../ui/Button';
import Badge from '../ui/Badge';
import Modal from '../ui/Modal';
import Input from '../ui/Input';

type SubTab = 'staff' | 'roles' | 'privacy';

export default function StaffPermissionsPanel() {
  const { user, isAdmin, refreshAuth } = useAuth();
  const ownerId = user?.id || '';

  const [subTab, setSubTab] = useState<SubTab>('staff');
  const [members, setMembers] = useState<TeamMember[]>([]);
  const [customRoles, setCustomRoles] = useState<StaffRoleDefinition[]>([]);
  const [privacy, setPrivacy] = useState<FinancialPrivacyConfig>({
    highValueThreshold: 500000,
    restrictedDisplayMode: 'hide',
    restrictFixedAssets: true,
    restrictSalariesPayroll: true,
    restrictBankBalances: true,
    restrictHighValueTx: true,
    restrictProfitLoss: true,
  });
  const [loading, setLoading] = useState(true);
  const [savingPrivacy, setSavingPrivacy] = useState(false);
  const [privacySaved, setPrivacySaved] = useState(false);

  // Role editor modal
  const [roleModalOpen, setRoleModalOpen] = useState(false);
  const [editingRole, setEditingRole] = useState<StaffRoleDefinition | null>(null);
  const [roleName, setRoleName] = useState('');
  const [roleDesc, setRoleDesc] = useState('');
  const [rolePerms, setRolePerms] = useState<PermissionMap>(createPermissionMap('none'));
  const [savingRole, setSavingRole] = useState(false);

  // Individual staff override modal
  const [overrideMember, setOverrideMember] = useState<TeamMember | null>(null);
  const [overridePerms, setOverridePerms] = useState<PermissionMap>(createPermissionMap('none'));
  const [savingOverride, setSavingOverride] = useState(false);

  const allRoles = [...DEFAULT_STAFF_ROLES, ...customRoles];
  const cacheScope = useMemo(() => makeCacheScope(ownerId, ownerId, false), [ownerId]);

  useEffect(() => {
    if (ownerId) loadAll();
  }, [ownerId]);

  async function loadAll(forceRefresh = false) {
    if (!ownerId) return;
    if (forceRefresh) invalidateOnStaffOrSettingsMutation(ownerId);
    setLoading(true);
    const [teamList, roles, priv] = await Promise.all([
      fetchCachedTeamMembers(cacheScope),
      fetchCachedCustomRoles(cacheScope),
      fetchCachedBusinessPrivacy(cacheScope),
    ]);
    setMembers(teamList);
    setCustomRoles(roles);
    setPrivacy(priv);
    setLoading(false);
  }

  async function logAudit(action: string, entityType: string, label: string, metadata: Record<string, any>) {
    if (!ownerId) return;
    await supabase.from('activity_logs').insert({
      owner_id: ownerId,
      user_id: ownerId,
      action,
      entity_type: entityType,
      entity_label: label,
      metadata,
    }).then(() => {}, () => {});
  }

  async function handleAssignRole(member: TeamMember, nextRoleKey: string) {
    const matched = allRoles.find(r => r.key === nextRoleKey);
    const prevRole = (member as any).role_key || (member.permissions as any)?.role_key || member.role;
    const nextPermissionsJson = {
      ...((member.permissions as any) || {}),
      role_key: nextRoleKey,
      ...(matched ? matched.permissions : {}),
    };

    const { error } = await supabase
      .from('team_members')
      .update({
        role: nextRoleKey === 'manager' || nextRoleKey === 'accountant' ? 'admin' : 'staff',
        permissions: nextPermissionsJson,
      })
      .eq('id', member.id);

    // Best-effort update extended RBAC columns if migrated
    await supabase
      .from('team_members')
      .update({
        role_key: nextRoleKey,
        role_id: matched && !matched.isSystem && !matched.id.startsWith('custom_') ? matched.id : null,
      } as any)
      .eq('id', member.id)
      .then(() => {}, () => {});

    if (!error) {
      setMembers(prev =>
        prev.map(m => (m.id === member.id ? { ...m, role_key: nextRoleKey, permissions: nextPermissionsJson } as any : m))
      );
      await logAudit('updated', 'staff_role', member.invite_email, {
        previous_role: prevRole,
        new_role: nextRoleKey,
      });
    }
  }

  async function handleToggleDisable(member: TeamMember) {
    const isCurrentlyDisabled = (member as any).is_disabled || member.status === 'suspended' || (member.status as string) === 'disabled';
    const nextStatus = isCurrentlyDisabled ? 'active' : 'suspended';
    await supabase
      .from('team_members')
      .update({ status: nextStatus } as any)
      .eq('id', member.id);
    await supabase
      .from('team_members')
      .update({ is_disabled: !isCurrentlyDisabled } as any)
      .eq('id', member.id)
      .then(() => {}, () => {});

    setMembers(prev =>
      prev.map(m => (m.id === member.id ? { ...m, status: nextStatus, is_disabled: !isCurrentlyDisabled } as any : m))
    );
    await logAudit(isCurrentlyDisabled ? 'enabled' : 'disabled', 'staff_account', member.invite_email, {
      status: nextStatus,
    });
  }

  function openCreateRole(duplicateFrom?: StaffRoleDefinition) {
    setEditingRole(null);
    setRoleName(duplicateFrom ? `${duplicateFrom.name} (Copy)` : '');
    setRoleDesc(duplicateFrom ? duplicateFrom.description : '');
    setRolePerms(duplicateFrom ? { ...duplicateFrom.permissions } : createPermissionMap('none'));
    setRoleModalOpen(true);
  }

  function openEditCustomRole(role: StaffRoleDefinition) {
    setEditingRole(role);
    setRoleName(role.name);
    setRoleDesc(role.description);
    setRolePerms({ ...role.permissions });
    setRoleModalOpen(true);
  }

  async function handleSaveRole() {
    if (!roleName.trim()) return;
    setSavingRole(true);
    const saved = await saveBusinessCustomRole(ownerId, {
      id: editingRole?.id,
      key: editingRole?.key || roleName.toLowerCase().replace(/[^a-z0-9]+/g, '_'),
      name: roleName.trim(),
      description: roleDesc.trim(),
      permissions: rolePerms,
    });
    await logAudit(editingRole ? 'updated' : 'created', 'custom_role', saved.name, {
      enabled_count: Object.values(saved.permissions).filter(Boolean).length,
      sensitive_count: getSensitivePermissionsHeld(saved.permissions).length,
    });
    setSavingRole(false);
    setRoleModalOpen(false);
    await loadAll(true);
    await refreshAuth();
  }

  async function handleDeleteRole(role: StaffRoleDefinition) {
    if (!confirm(`Delete custom role "${role.name}"?`)) return;
    await deleteBusinessCustomRole(ownerId, role.id);
    await logAudit('deleted', 'custom_role', role.name, { role_id: role.id });
    await loadAll(true);
  }

  function openStaffOverrides(member: TeamMember) {
    const raw = member as any;
    const roleKey = raw.role_key || raw.permissions?.role_key || member.role || 'cashier';
    const existingOverrides = raw.custom_permissions || raw.permissions?.overrides || {};
    const effective = resolveEffectivePermissions({
      isOwner: false,
      roleKey,
      customRoles,
      individualOverrides: existingOverrides,
    });
    setOverrideMember(member);
    setOverridePerms(effective);
  }

  async function handleSaveStaffOverrides() {
    if (!overrideMember) return;
    setSavingOverride(true);
    const raw = overrideMember as any;
    const roleKey = raw.role_key || raw.permissions?.role_key || overrideMember.role || 'cashier';
    const nextPermissionsJson = {
      ...(raw.permissions || {}),
      role_key: roleKey,
      overrides: overridePerms,
    };

    await supabase
      .from('team_members')
      .update({ permissions: nextPermissionsJson })
      .eq('id', overrideMember.id);

    await supabase
      .from('team_members')
      .update({ custom_permissions: overridePerms } as any)
      .eq('id', overrideMember.id)
      .then(() => {}, () => {});

    await logAudit('updated', 'staff_permissions', overrideMember.invite_email, {
      role_key: roleKey,
      enabled_count: Object.values(overridePerms).filter(Boolean).length,
      sensitive_permissions: getSensitivePermissionsHeld(overridePerms).map(p => p.label),
    });

    setSavingOverride(false);
    setOverrideMember(null);
    await loadAll(true);
  }

  async function handleSavePrivacy() {
    setSavingPrivacy(true);
    await saveBusinessPrivacyConfig(ownerId, privacy);
    invalidateOnStaffOrSettingsMutation(ownerId);
    await logAudit('updated', 'financial_privacy', 'Financial Privacy Settings', privacy);
    await refreshAuth();
    setSavingPrivacy(false);
    setPrivacySaved(true);
    setTimeout(() => setPrivacySaved(false), 2500);
  }

  if (!isAdmin) {
    return (
      <Card>
        <div style={{ padding: 24, textAlign: 'center', color: 'var(--text-muted)', fontSize: 13 }}>
          Only the Business Owner can manage staff roles, permissions, and financial privacy rules.
        </div>
      </Card>
    );
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 12 }}>
        <div>
          <h2 style={{ fontSize: 18, fontWeight: 700, margin: 0 }}>Staff Roles, Permissions & Financial Privacy</h2>
          <p style={{ fontSize: 13, color: 'var(--text-muted)', marginTop: 4 }}>
            Control exactly what each staff member can view, create, edit, delete, and approve — and protect sensitive business figures.
          </p>
        </div>
        <div style={{ display: 'flex', gap: 6, background: 'var(--bg-elevated)', padding: 4, borderRadius: 'var(--radius-md)' }}>
          {([
            { id: 'staff', label: 'Staff Access', icon: Users },
            { id: 'roles', label: 'Roles & Matrix', icon: Shield },
            { id: 'privacy', label: 'Financial Privacy', icon: Lock },
          ] as const).map(t => (
            <button
              key={t.id}
              onClick={() => setSubTab(t.id)}
              style={{
                display: 'flex', alignItems: 'center', gap: 6, padding: '7px 12px',
                borderRadius: 'var(--radius-sm)', fontSize: 12, fontWeight: 600,
                background: subTab === t.id ? 'var(--bg-card)' : 'transparent',
                color: subTab === t.id ? 'var(--text-primary)' : 'var(--text-muted)',
                border: subTab === t.id ? '1px solid var(--bg-border)' : '1px solid transparent',
                cursor: 'pointer',
              }}
            >
              <t.icon size={13} />
              {t.label}
            </button>
          ))}
        </div>
      </div>

      {loading ? (
        <div className="skeleton" style={{ height: 120 }} />
      ) : subTab === 'staff' ? (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
          {members.length === 0 ? (
            <Card>
              <div style={{ textAlign: 'center', padding: '28px 16px', color: 'var(--text-muted)', fontSize: 13 }}>
                No staff members yet. Go to <strong>Operations → Team & Access</strong> to invite your first staff member.
              </div>
            </Card>
          ) : (
            members.map(member => {
              const raw = member as any;
              const roleKey = raw.role_key || raw.permissions?.role_key || member.role || 'cashier';
              const overrides = raw.custom_permissions || raw.permissions?.overrides || null;
              const isDisabled = raw.is_disabled || member.status === 'suspended' || (member.status as string) === 'disabled';
              const effective = isDisabled
                ? createPermissionMap('none')
                : resolveEffectivePermissions({ isOwner: false, roleKey, customRoles, individualOverrides: overrides });
              const sensitiveHeld = getSensitivePermissionsHeld(effective);
              const displayName = raw.full_name || raw.permissions?.full_name || member.invite_email;

              return (
                <Card key={member.id} style={{ padding: '14px 16px' }}>
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 12 }}>
                    <div style={{ minWidth: 200, flex: 1 }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                        <span style={{ fontSize: 14, fontWeight: 700, color: 'var(--text-primary)' }}>{displayName}</span>
                        <Badge variant={isDisabled ? 'error' : 'success'}>{isDisabled ? 'Disabled' : 'Active'}</Badge>
                        {sensitiveHeld.length > 0 && (
                          <span
                            title={sensitiveHeld.map(s => s.label).join('\n')}
                            style={{
                              display: 'inline-flex', alignItems: 'center', gap: 4,
                              fontSize: 11, fontWeight: 600, padding: '2px 8px', borderRadius: 999,
                              background: 'rgba(245,158,11,0.14)', color: '#d97706',
                              border: '1px solid rgba(245,158,11,0.35)',
                            }}
                          >
                            <AlertTriangle size={11} />
                            {sensitiveHeld.length} sensitive permission{sensitiveHeld.length !== 1 ? 's' : ''}
                          </span>
                        )}
                      </div>
                      <div style={{ fontSize: 12, color: 'var(--text-muted)', marginTop: 2 }}>{member.invite_email}</div>
                    </div>

                    <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                      <select
                        value={roleKey}
                        onChange={e => handleAssignRole(member, e.target.value)}
                        style={{
                          padding: '6px 10px', borderRadius: 'var(--radius-md)',
                          background: 'var(--bg-elevated)', border: '1px solid var(--bg-border)',
                          color: 'var(--text-primary)', fontSize: 12, fontWeight: 600,
                        }}
                      >
                        {allRoles.map(r => (
                          <option key={r.key} value={r.key}>{r.name}</option>
                        ))}
                      </select>

                      <Button
                        variant="secondary"
                        size="sm"
                        icon={<Sliders size={12} />}
                        onClick={() => openStaffOverrides(member)}
                      >
                        Permissions
                      </Button>

                      <Button
                        variant="secondary"
                        size="sm"
                        icon={isDisabled ? <CheckCircle size={12} /> : <Ban size={12} />}
                        onClick={() => handleToggleDisable(member)}
                      >
                        {isDisabled ? 'Enable' : 'Disable'}
                      </Button>
                    </div>
                  </div>
                </Card>
              );
            })
          )}
        </div>
      ) : subTab === 'roles' ? (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <span style={{ fontSize: 13, color: 'var(--text-muted)' }}>
              {DEFAULT_STAFF_ROLES.length} predefined roles · {customRoles.length} custom role{customRoles.length !== 1 ? 's' : ''}
            </span>
            <Button variant="primary" size="sm" icon={<Plus size={13} />} onClick={() => openCreateRole()}>
              Create Custom Role
            </Button>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(280px, 1fr))', gap: 12 }}>
            {allRoles.map(role => {
              const enabledCount = Object.values(role.permissions).filter(Boolean).length;
              const sensitiveCount = getSensitivePermissionsHeld(role.permissions).length;
              return (
                <Card key={role.id} style={{ padding: 16, display: 'flex', flexDirection: 'column', justifyContent: 'space-between', gap: 12 }}>
                  <div>
                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8, marginBottom: 6 }}>
                      <span style={{ fontSize: 14, fontWeight: 700 }}>{role.name}</span>
                      <Badge variant={role.isSystem ? 'info' : 'warning'}>{role.isSystem ? 'Default' : 'Custom'}</Badge>
                    </div>
                    <p style={{ fontSize: 12, color: 'var(--text-muted)', lineHeight: 1.45, margin: 0 }}>{role.description}</p>
                    <div style={{ display: 'flex', gap: 8, marginTop: 10, fontSize: 11, color: 'var(--text-secondary)' }}>
                      <span><strong>{enabledCount}</strong> permissions</span>
                      <span>·</span>
                      <span style={{ color: sensitiveCount > 0 ? '#d97706' : 'var(--success)' }}>
                        <strong>{sensitiveCount}</strong> sensitive
                      </span>
                    </div>
                  </div>
                  <div style={{ display: 'flex', gap: 6, justifyContent: 'flex-end' }}>
                    <Button variant="secondary" size="sm" icon={<Copy size={12} />} onClick={() => openCreateRole(role)}>
                      Duplicate
                    </Button>
                    {!role.isSystem && (
                      <>
                        <Button variant="secondary" size="sm" onClick={() => openEditCustomRole(role)}>
                          Edit
                        </Button>
                        <Button variant="danger" size="sm" icon={<Trash2 size={12} />} onClick={() => handleDeleteRole(role)}>
                          Delete
                        </Button>
                      </>
                    )}
                  </div>
                </Card>
              );
            })}
          </div>
        </div>
      ) : (
        <Card style={{ padding: 20 }}>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
            <div>
              <h3 style={{ fontSize: 15, fontWeight: 700, margin: '0 0 4px 0', display: 'flex', alignItems: 'center', gap: 8 }}>
                <EyeOff size={16} color="var(--accent-primary)" />
                Financial Privacy & High-Value Controls
              </h3>
              <p style={{ fontSize: 12, color: 'var(--text-muted)', margin: 0 }}>
                Restricted items are excluded from staff Money In / Money Out totals, Dashboard summaries, charts, search results, and exports.
              </p>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: 14 }}>
              <Input
                label="High-Value Transaction Threshold (₦)"
                type="number"
                value={String(privacy.highValueThreshold)}
                onChange={e => setPrivacy(p => ({ ...p, highValueThreshold: Number(e.target.value) || 0 }))}
              />
              <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                <label style={{ fontSize: 13, fontWeight: 500, color: 'var(--text-secondary)' }}>
                  Restricted Data Display Mode
                </label>
                <select
                  value={privacy.restrictedDisplayMode}
                  onChange={e => setPrivacy(p => ({ ...p, restrictedDisplayMode: e.target.value as 'hide' | 'blur' }))}
                  style={{
                    padding: '9px 12px', borderRadius: 'var(--radius-md)',
                    background: 'var(--bg-elevated)', border: '1px solid var(--bg-border)',
                    color: 'var(--text-primary)', fontSize: 13,
                  }}
                >
                  <option value="hide">Completely Hide from Staff (Recommended)</option>
                  <option value="blur">Blur / Mask Details (Backend still restricts totals)</option>
                </select>
              </div>
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              {([
                { key: 'restrictHighValueTx', label: 'Restrict high-value transactions at or above threshold', desc: 'Requires "Can view high-value transactions" permission' },
                { key: 'restrictSalariesPayroll', label: 'Restrict individual salaries, wages & payroll records', desc: 'Hides payroll, PAYE, and pension transactions from unauthorised staff' },
                { key: 'restrictFixedAssets', label: 'Restrict fixed asset purchase prices & valuations', desc: 'Hides capital expenditure and asset register values' },
                { key: 'restrictBankBalances', label: 'Restrict connected bank & cash account balances', desc: 'Hides bank account balances unless explicitly authorised' },
                { key: 'restrictProfitLoss', label: 'Restrict Profit & Loss and Owner Equity figures', desc: 'Hides net profit, owner drawings, and capital injections' },
              ] as const).map(item => (
                <label
                  key={item.key}
                  style={{
                    display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: 12,
                    padding: '10px 12px', borderRadius: 'var(--radius-md)',
                    background: 'var(--bg-elevated)', border: '1px solid var(--bg-border)', cursor: 'pointer',
                  }}
                >
                  <div>
                    <div style={{ fontSize: 13, fontWeight: 600, color: 'var(--text-primary)' }}>{item.label}</div>
                    <div style={{ fontSize: 11, color: 'var(--text-muted)', marginTop: 2 }}>{item.desc}</div>
                  </div>
                  <input
                    type="checkbox"
                    checked={privacy[item.key]}
                    onChange={e => setPrivacy(p => ({ ...p, [item.key]: e.target.checked }))}
                    style={{ width: 16, height: 16, marginTop: 2, accentColor: 'var(--accent-primary)' }}
                  />
                </label>
              ))}
            </div>

            <div style={{ display: 'flex', justifyContent: 'flex-end', alignItems: 'center', gap: 10 }}>
              {privacySaved && (
                <span style={{ fontSize: 12, color: 'var(--success)', display: 'inline-flex', alignItems: 'center', gap: 4, fontWeight: 600 }}>
                  <Check size={14} /> Privacy settings saved
                </span>
              )}
              <Button variant="primary" loading={savingPrivacy} onClick={handleSavePrivacy}>
                Save Privacy Settings
              </Button>
            </div>
          </div>
        </Card>
      )}

      {/* Create / Edit Custom Role Modal */}
      <Modal
        open={roleModalOpen}
        onClose={() => setRoleModalOpen(false)}
        title={editingRole ? `Edit Role: ${editingRole.name}` : 'Create Custom Staff Role'}
      >
        <div style={{ display: 'flex', flexDirection: 'column', gap: 14, maxHeight: '72vh', overflowY: 'auto' }}>
          <Input label="Role Name" placeholder="e.g. Branch Supervisor" value={roleName} onChange={e => setRoleName(e.target.value)} required />
          <Input label="Role Description" placeholder="What this role is responsible for..." value={roleDesc} onChange={e => setRoleDesc(e.target.value)} />

          <PermissionMatrixEditor perms={rolePerms} onChange={setRolePerms} />

          <RoleSummaryBox perms={rolePerms} />

          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8 }}>
            <Button variant="secondary" onClick={() => setRoleModalOpen(false)}>Cancel</Button>
            <Button variant="primary" loading={savingRole} onClick={handleSaveRole} disabled={!roleName.trim()}>
              Save Role
            </Button>
          </div>
        </div>
      </Modal>

      {/* Individual Staff Permission Overrides Modal */}
      <Modal
        open={!!overrideMember}
        onClose={() => setOverrideMember(null)}
        title={`Customize Permissions: ${overrideMember?.invite_email || ''}`}
      >
        <div style={{ display: 'flex', flexDirection: 'column', gap: 14, maxHeight: '72vh', overflowY: 'auto' }}>
          <p style={{ fontSize: 12, color: 'var(--text-muted)', margin: 0 }}>
            Toggle individual permissions for this staff member. Changes take effect immediately and are recorded in the audit log.
          </p>

          <PermissionMatrixEditor perms={overridePerms} onChange={setOverridePerms} />

          <RoleSummaryBox perms={overridePerms} />

          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8 }}>
            <Button variant="secondary" onClick={() => setOverrideMember(null)}>Cancel</Button>
            <Button variant="primary" loading={savingOverride} onClick={handleSaveStaffOverrides}>
              Save Permissions
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  );
}

function PermissionMatrixEditor({
  perms,
  onChange,
}: {
  perms: PermissionMap;
  onChange: (next: PermissionMap) => void;
}) {
  function toggle(key: PermissionKey) {
    onChange({ ...perms, [key]: !perms[key] });
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
      {PERMISSION_CATEGORIES.map(cat => {
        const defs = PERMISSION_DEFINITIONS.filter(d => d.category === cat.key);
        return (
          <div key={cat.key} style={{ border: '1px solid var(--bg-border)', borderRadius: 'var(--radius-md)', overflow: 'hidden' }}>
            <div style={{ padding: '8px 12px', background: 'var(--bg-elevated)', borderBottom: '1px solid var(--bg-border)' }}>
              <div style={{ fontSize: 12, fontWeight: 700, color: 'var(--text-primary)' }}>{cat.title}</div>
              <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>{cat.description}</div>
            </div>
            <div style={{ display: 'flex', flexDirection: 'column' }}>
              {defs.map((def, idx) => (
                <label
                  key={def.key}
                  style={{
                    display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10,
                    padding: '8px 12px', cursor: 'pointer',
                    borderTop: idx > 0 ? '1px solid var(--bg-border)' : 'none',
                  }}
                >
                  <div>
                    <div style={{ fontSize: 12, fontWeight: 600, color: 'var(--text-primary)', display: 'flex', alignItems: 'center', gap: 6 }}>
                      {def.label}
                      {def.sensitive && (
                        <span style={{ fontSize: 9, fontWeight: 700, padding: '1px 5px', borderRadius: 999, background: 'rgba(245,158,11,0.14)', color: '#d97706' }}>
                          SENSITIVE
                        </span>
                      )}
                    </div>
                    <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>{def.description}</div>
                  </div>
                  <input
                    type="checkbox"
                    checked={!!perms[def.key]}
                    onChange={() => toggle(def.key)}
                    style={{ width: 15, height: 15, accentColor: 'var(--accent-primary)', flexShrink: 0 }}
                  />
                </label>
              ))}
            </div>
          </div>
        );
      })}
    </div>
  );
}

function RoleSummaryBox({ perms }: { perms: PermissionMap }) {
  const totalEnabled = Object.values(perms).filter(Boolean).length;
  const sensitive = getSensitivePermissionsHeld(perms);
  return (
    <div style={{
      padding: '10px 12px', borderRadius: 'var(--radius-md)',
      background: sensitive.length > 0 ? 'rgba(245,158,11,0.08)' : 'var(--bg-elevated)',
      border: `1px solid ${sensitive.length > 0 ? 'rgba(245,158,11,0.35)' : 'var(--bg-border)'}`,
      fontSize: 12,
    }}>
      <div style={{ fontWeight: 700, color: 'var(--text-primary)', marginBottom: 4 }}>
        Permission Summary: {totalEnabled} of {PERMISSION_DEFINITIONS.length} enabled
      </div>
      {sensitive.length > 0 ? (
        <div style={{ color: '#d97706', fontSize: 11, lineHeight: 1.45 }}>
          <strong>Sensitive access granted:</strong> {sensitive.map(s => s.label).join(' · ')}
        </div>
      ) : (
        <div style={{ color: 'var(--success)', fontSize: 11 }}>
          No sensitive financial, salary, or asset permissions granted.
        </div>
      )}
    </div>
  );
}
