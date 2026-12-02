import { useEffect, useMemo, useState, type FormEvent } from 'react';
import {
  AlertTriangle,
  Bell,
  Check,
  CheckCircle2,
  Copy,
  Download,
  Edit3,
  FileClock,
  KeyRound,
  Lock,
  Mail,
  RefreshCw,
  Search,
  Send,
  ShieldAlert,
  ShieldCheck,
  Sliders,
  Trash2,
  UserCheck,
  UserPlus,
  UserX,
  X,
} from 'lucide-react';
import {
  multiAdminApi,
  type AdminNotificationPrefRow,
} from '../lib/appdeploy-client';
import {
  ADMIN_NOTIFICATION_EVENT_META,
  PERMISSION_ACTIONS,
  PERMISSION_CATEGORIES,
  PERMISSION_CATEGORY_META,
  countEnabledPermissions,
  createEmptyPermissionMatrix,
  normalizePermissionMatrix,
  type AdminAccountRecord,
  type AdminActivityLogRecord,
  type AdminInvitationRecord,
  type AdminLoginEventRecord,
  type AdminNotificationEventType,
  type AdminPermissionMatrix,
  type AdminRoleRecord,
  type CategoryPermissions,
  type PermissionAction,
  type PermissionCategory,
} from '../utils/multiAdmin';
import type { MultiAdminTab } from './AdminOwnerControlCenter';

type AdminManagementConsoleProps = {
  activeTab: MultiAdminTab;
  onTabChange: (tab: MultiAdminTab) => void;
  onDataChanged?: () => void;
  onFlash: (msg: string) => void;
  onError: (msg: string) => void;
};

type ConfirmDialogState =
  | null
  | {
      kind: 'suspend' | 'remove' | 'delete_role' | 'revoke_invite';
      id: string;
      title: string;
      description: string;
      confirmLabel: string;
      reasonRequired?: boolean;
    };

function PermissionMatrixGrid({
  matrix,
  onChange,
  disabled = false,
  lockAdminCategory = true,
}: {
  matrix: AdminPermissionMatrix;
  onChange: (next: AdminPermissionMatrix) => void;
  disabled?: boolean;
  lockAdminCategory?: boolean;
}) {
  function toggleCell(category: PermissionCategory, action: PermissionAction) {
    if (disabled) return;
    if (lockAdminCategory && category === 'administrators' && action !== 'view') return;
    const next = normalizePermissionMatrix(matrix, false);
    next[category] = {
      ...next[category],
      [action]: !next[category][action],
    };
    onChange(next);
  }

  function setCategoryRow(category: PermissionCategory, mode: 'all' | 'readonly' | 'clear') {
    if (disabled) return;
    const next = normalizePermissionMatrix(matrix, false);
    if (mode === 'clear') {
      next[category] = {
        view: false,
        create: false,
        edit: false,
        delete: false,
        approve: false,
        reject: false,
        manage: false,
      };
    } else if (mode === 'readonly') {
      next[category] = {
        view: true,
        create: false,
        edit: false,
        delete: false,
        approve: false,
        reject: false,
        manage: false,
      };
    } else {
      const restricted = lockAdminCategory && category === 'administrators';
      next[category] = {
        view: true,
        create: !restricted,
        edit: !restricted,
        delete: !restricted,
        approve: !restricted,
        reject: !restricted,
        manage: !restricted,
      };
    }
    onChange(next);
  }

  return (
    <div className="perm-matrix-scroll">
      <table className="perm-matrix-table">
        <thead>
          <tr>
            <th>Permission Category</th>
            {PERMISSION_ACTIONS.map((action) => (
              <th key={action}>{action.toUpperCase()}</th>
            ))}
            <th>Quick</th>
          </tr>
        </thead>
        <tbody>
          {PERMISSION_CATEGORY_META.map((meta) => {
            const row = matrix[meta.key];
            const isAdminCatLocked = lockAdminCategory && meta.key === 'administrators';
            return (
              <tr key={meta.key} className={meta.sensitive ? 'is-sensitive' : ''}>
                <td>
                  <div className="perm-cat-cell">
                    <strong>{meta.label}</strong>
                    <small>{meta.description}</small>
                  </div>
                </td>
                {PERMISSION_ACTIONS.map((action) => {
                  const locked = disabled || (isAdminCatLocked && action !== 'view');
                  const checked = Boolean(row?.[action]);
                  return (
                    <td key={action} className="perm-switch-cell">
                      <label className={'perm-switch' + (locked ? ' is-locked' : '')}>
                        <input
                          type="checkbox"
                          checked={checked}
                          disabled={locked}
                          aria-label={`${meta.label} ${action}`}
                          onChange={() => toggleCell(meta.key, action)}
                        />
                        <span className="perm-switch-track" aria-hidden="true" />
                      </label>
                    </td>
                  );
                })}
                <td>
                  <div className="perm-row-presets">
                    <button
                      type="button"
                      className="perm-mini-btn"
                      disabled={disabled}
                      onClick={() => setCategoryRow(meta.key, 'all')}
                    >
                      All
                    </button>
                    <button
                      type="button"
                      className="perm-mini-btn"
                      disabled={disabled}
                      onClick={() => setCategoryRow(meta.key, 'readonly')}
                    >
                      View
                    </button>
                    <button
                      type="button"
                      className="perm-mini-btn"
                      disabled={disabled}
                      onClick={() => setCategoryRow(meta.key, 'clear')}
                    >
                      None
                    </button>
                  </div>
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

export function AdminManagementConsole({
  activeTab,
  onTabChange,
  onDataChanged,
  onFlash,
  onError,
}: AdminManagementConsoleProps) {
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);

  const [admins, setAdmins] = useState<AdminAccountRecord[]>([]);
  const [roles, setRoles] = useState<AdminRoleRecord[]>([]);
  const [invitations, setInvitations] = useState<Array<Omit<AdminInvitationRecord, 'tokenHash'>>>([]);
  const [activityLogs, setActivityLogs] = useState<AdminActivityLogRecord[]>([]);
  const [loginEvents, setLoginEvents] = useState<AdminLoginEventRecord[]>([]);
  const [notifPrefs, setNotifPrefs] = useState<AdminNotificationPrefRow[]>([]);
  const [notifMeta, setNotifMeta] = useState<
    Array<{ key: AdminNotificationEventType; label: string; category: PermissionCategory }>
  >([]);

  // Search & filters
  const [adminSearch, setAdminSearch] = useState('');
  const [adminRoleFilter, setAdminRoleFilter] = useState('all');
  const [logSearch, setLogSearch] = useState('');
  const [logAdminFilter, setLogAdminFilter] = useState('all');
  const [logCategoryFilter, setLogCategoryFilter] = useState('all');
  const [expandedLogIds, setExpandedLogIds] = useState<Record<string, boolean>>({});
  const [inviteStatusFilter, setInviteStatusFilter] = useState<'all' | 'pending' | 'accepted' | 'revoked'>('all');

  // Add New Administrator form state
  const [addForm, setAddForm] = useState({
    fullName: '',
    email: '',
    phone: '',
    username: '',
    roleId: 'order_admin',
    status: 'invited' as 'invited' | 'active' | 'suspended',
    sendInvitation: true,
    password: '',
    twoFactorEnabled: false,
    useCustomOverrides: false,
  });
  const [addMatrix, setAddMatrix] = useState<AdminPermissionMatrix>(() => createEmptyPermissionMatrix(false));
  const [latestInviteBanner, setLatestInviteBanner] = useState<{
    email: string;
    fullName: string;
    roleName: string;
    inviteLink: string;
    emailed?: boolean;
  } | null>(null);

  // Edit Administrator drawer/modal
  const [editingAdmin, setEditingAdmin] = useState<AdminAccountRecord | null>(null);
  const [editAdminForm, setEditAdminForm] = useState({
    fullName: '',
    phone: '',
    username: '',
    roleId: '',
    twoFactorEnabled: false,
    hasCustomOverrides: false,
  });
  const [editAdminMatrix, setEditAdminMatrix] = useState<AdminPermissionMatrix>(() =>
    createEmptyPermissionMatrix(false)
  );

  // Role create/edit
  const [roleForm, setRoleForm] = useState({
    editingRoleId: '',
    name: '',
    description: '',
  });
  const [roleMatrix, setRoleMatrix] = useState<AdminPermissionMatrix>(() => createEmptyPermissionMatrix(false));

  // Dedicated Permission Matrix tab target
  const [permTargetType, setPermTargetType] = useState<'role' | 'admin'>('role');
  const [permTargetId, setPermTargetId] = useState('full_access_admin');
  const [permTargetMatrix, setPermTargetMatrix] = useState<AdminPermissionMatrix>(() =>
    createEmptyPermissionMatrix(false)
  );

  // Confirmation modal for destructive operations
  const [confirmModal, setConfirmModal] = useState<ConfirmDialogState>(null);
  const [confirmReason, setConfirmReason] = useState('');

  // Owner 2FA setup
  const [twoFaMethod, setTwoFaMethod] = useState<'totp' | 'email_otp'>('totp');
  const [twoFaSecret, setTwoFaSecret] = useState('');
  const [twoFaOtpUri, setTwoFaOtpUri] = useState('');
  const [twoFaVerifyCode, setTwoFaVerifyCode] = useState('');

  async function loadAllData() {
    setLoading(true);
    try {
      const [adminsRes, rolesRes, invitesRes, logsRes, loginsRes, prefsRes] = await Promise.all([
        multiAdminApi.listAdmins(),
        multiAdminApi.listRoles(),
        multiAdminApi.listInvitations(),
        multiAdminApi.listActivityLogs(),
        multiAdminApi.listLoginEvents(),
        multiAdminApi.getNotificationPrefs(),
      ]);
      const loadedAdmins = adminsRes.data?.administrators || [];
      const loadedRoles = rolesRes.data?.roles || [];
      setAdmins(loadedAdmins);
      setRoles(loadedRoles);
      setInvitations(invitesRes.data?.invitations || []);
      setActivityLogs(logsRes.data?.logs || []);
      setLoginEvents(loginsRes.data?.events || []);
      setNotifPrefs(prefsRes.data?.preferences || []);
      setNotifMeta(prefsRes.data?.eventMeta || []);

      // Keep addForm matrix synced with chosen base role when overrides disabled
      const selectedBase = loadedRoles.find((r) => r.id === addForm.roleId);
      if (selectedBase && !addForm.useCustomOverrides) {
        setAddMatrix(normalizePermissionMatrix(selectedBase.permissions, false));
      }
    } catch (err: any) {
      onError(err?.response?.data?.error || err?.message || 'Failed to load administrator data.');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void loadAllData();
  }, []);

  // Sync dedicated Permission Matrix editor whenever selection or datasets change
  useEffect(() => {
    if (permTargetType === 'role') {
      const role = roles.find((r) => r.id === permTargetId) || roles.find((r) => !r.isOwnerRole) || roles[0];
      if (role) {
        if (role.id !== permTargetId) setPermTargetId(role.id);
        setPermTargetMatrix(normalizePermissionMatrix(role.permissions, role.isOwnerRole));
      }
    } else {
      const adm = admins.find((a) => a.id === permTargetId) || admins.find((a) => !a.isPrimaryOwner) || admins[0];
      if (adm) {
        if (adm.id !== permTargetId) setPermTargetId(adm.id);
        setPermTargetMatrix(
          normalizePermissionMatrix(adm.effectivePermissions, adm.isPrimaryOwner)
        );
      }
    }
  }, [permTargetType, permTargetId, roles, admins]);

  const nonOwnerRoles = useMemo(() => roles.filter((r) => !r.isOwnerRole), [roles]);

  const filteredAdmins = useMemo(() => {
    const q = adminSearch.trim().toLowerCase();
    return admins.filter((a) => {
      if (adminRoleFilter !== 'all' && a.roleId !== adminRoleFilter) return false;
      if (!q) return true;
      return [a.fullName, a.email, a.username, a.phone, a.roleName, a.status]
        .some((v) => String(v || '').toLowerCase().includes(q));
    });
  }, [admins, adminSearch, adminRoleFilter]);

  const suspendedAdmins = useMemo(
    () => admins.filter((a) => a.status === 'suspended'),
    [admins]
  );

  const filteredInvitations = useMemo(() => {
    return invitations.filter((inv) =>
      inviteStatusFilter === 'all' ? true : inv.status === inviteStatusFilter
    );
  }, [invitations, inviteStatusFilter]);

  const filteredLogs = useMemo(() => {
    const q = logSearch.trim().toLowerCase();
    return activityLogs.filter((log) => {
      if (logAdminFilter !== 'all' && log.adminId !== logAdminFilter) return false;
      if (logCategoryFilter !== 'all' && log.category !== logCategoryFilter) return false;
      if (!q) return true;
      return [log.adminName, log.adminEmail, log.roleName, log.actionPerformed, log.summary, log.targetId, log.ipAddress]
        .some((v) => String(v || '').toLowerCase().includes(q));
    });
  }, [activityLogs, logSearch, logAdminFilter, logCategoryFilter]);

  const ownerAccount = useMemo(
    () => admins.find((a) => a.isPrimaryOwner) || null,
    [admins]
  );

  function extractCustomOverrides(
    baseMatrix: AdminPermissionMatrix,
    editedMatrix: AdminPermissionMatrix
  ): Partial<Record<PermissionCategory, Partial<CategoryPermissions>>> {
    const diff: Partial<Record<PermissionCategory, Partial<CategoryPermissions>>> = {};
    for (const cat of PERMISSION_CATEGORIES) {
      const catDiff: Partial<CategoryPermissions> = {};
      let hasChange = false;
      for (const act of PERMISSION_ACTIONS) {
        if (Boolean(editedMatrix[cat]?.[act]) !== Boolean(baseMatrix[cat]?.[act])) {
          catDiff[act] = Boolean(editedMatrix[cat]?.[act]);
          hasChange = true;
        }
      }
      if (hasChange) diff[cat] = catDiff;
    }
    return diff;
  }

  async function handleAddAdmin(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    try {
      const baseRole = roles.find((r) => r.id === addForm.roleId);
      const customOverrides =
        addForm.useCustomOverrides && baseRole
          ? extractCustomOverrides(baseRole.permissions, addMatrix)
          : undefined;

      const res = await multiAdminApi.createAdmin({
        fullName: addForm.fullName.trim(),
        email: addForm.email.trim().toLowerCase(),
        phone: addForm.phone.trim(),
        username: addForm.username.trim().toLowerCase().replace(/^@+/, ''),
        roleId: addForm.roleId,
        status: addForm.sendInvitation ? 'invited' : addForm.status,
        sendInvitation: addForm.sendInvitation,
        ...(addForm.password ? { password: addForm.password } : {}),
        twoFactorEnabled: addForm.twoFactorEnabled,
        ...(customOverrides && Object.keys(customOverrides).length
          ? { customPermissions: customOverrides }
          : {}),
      });

      const msg = res.data?.message || 'Administrator created successfully.';
      onFlash(msg);

      if (res.data?.inviteLink) {
        setLatestInviteBanner({
          email: addForm.email.trim().toLowerCase(),
          fullName: addForm.fullName.trim(),
          roleName: baseRole?.name || addForm.roleId,
          inviteLink: res.data.inviteLink,
          emailed: res.data.emailed,
        });
      }

      setAddForm({
        fullName: '',
        email: '',
        phone: '',
        username: '',
        roleId: nonOwnerRoles[0]?.id || 'order_admin',
        status: 'invited',
        sendInvitation: true,
        password: '',
        twoFactorEnabled: false,
        useCustomOverrides: false,
      });
      await loadAllData();
      onDataChanged?.();
    } catch (err: any) {
      onError(err?.response?.data?.error || err?.message || 'Could not add administrator.');
    } finally {
      setBusy(false);
    }
  }

  function openEditAdmin(admin: AdminAccountRecord) {
    if (admin.isPrimaryOwner) {
      onError('The Primary Owner account is permanently protected and cannot be modified by admin controls.');
      return;
    }
    setEditingAdmin(admin);
    setEditAdminForm({
      fullName: admin.fullName,
      phone: admin.phone,
      username: admin.username,
      roleId: admin.roleId,
      twoFactorEnabled: Boolean(admin.twoFactorEnabled),
      hasCustomOverrides: Boolean(
        admin.customPermissions && Object.keys(admin.customPermissions).length > 0
      ),
    });
    const baseRole = roles.find((r) => r.id === admin.roleId);
    setEditAdminMatrix(
      normalizePermissionMatrix(
        admin.effectivePermissions || baseRole?.permissions,
        false
      )
    );
  }

  async function saveEditedAdmin(e: FormEvent) {
    e.preventDefault();
    if (!editingAdmin) return;
    setBusy(true);
    try {
      const baseRole = roles.find((r) => r.id === editAdminForm.roleId);
      const customPermissions =
        editAdminForm.hasCustomOverrides && baseRole
          ? extractCustomOverrides(baseRole.permissions, editAdminMatrix)
          : null;

      const res = await multiAdminApi.updateAdmin(editingAdmin.id, {
        fullName: editAdminForm.fullName.trim(),
        phone: editAdminForm.phone.trim(),
        username: editAdminForm.username.trim().toLowerCase().replace(/^@+/, ''),
        roleId: editAdminForm.roleId,
        twoFactorEnabled: editAdminForm.twoFactorEnabled,
        customPermissions,
      });
      onFlash(res.data?.message || 'Administrator updated.');
      setEditingAdmin(null);
      await loadAllData();
      onDataChanged?.();
    } catch (err: any) {
      onError(err?.response?.data?.error || err?.message || 'Could not update administrator.');
    } finally {
      setBusy(false);
    }
  }

  async function executeConfirmModal() {
    if (!confirmModal) return;
    setBusy(true);
    try {
      if (confirmModal.kind === 'suspend') {
        const res = await multiAdminApi.suspendAdmin(
          confirmModal.id,
          confirmReason.trim() || 'Suspended by Primary Owner'
        );
        onFlash(res.data?.message || 'Administrator suspended and active sessions revoked.');
      } else if (confirmModal.kind === 'remove') {
        const res = await multiAdminApi.removeAdmin(confirmModal.id);
        onFlash(res.data?.message || 'Administrator permanently removed.');
      } else if (confirmModal.kind === 'delete_role') {
        const res = await multiAdminApi.deleteRole(confirmModal.id);
        onFlash(res.data?.message || 'Custom role deleted.');
      } else if (confirmModal.kind === 'revoke_invite') {
        const res = await multiAdminApi.revokeInvitation(confirmModal.id);
        onFlash(res.data?.message || 'Invitation revoked.');
      }
      setConfirmModal(null);
      setConfirmReason('');
      await loadAllData();
      onDataChanged?.();
    } catch (err: any) {
      onError(err?.response?.data?.error || err?.message || 'Action could not be completed.');
    } finally {
      setBusy(false);
    }
  }

  async function handleReactivateAdmin(adminId: string) {
    setBusy(true);
    try {
      const res = await multiAdminApi.reactivateAdmin(adminId);
      onFlash(res.data?.message || 'Administrator reactivated.');
      await loadAllData();
      onDataChanged?.();
    } catch (err: any) {
      onError(err?.response?.data?.error || err?.message || 'Could not reactivate administrator.');
    } finally {
      setBusy(false);
    }
  }

  async function handleSaveRole(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    try {
      if (roleForm.editingRoleId) {
        const res = await multiAdminApi.updateRole(roleForm.editingRoleId, {
          name: roleForm.name.trim(),
          description: roleForm.description.trim(),
          permissions: roleMatrix,
        });
        onFlash(res.data?.message || 'Administrator role updated.');
      } else {
        const res = await multiAdminApi.createRole({
          name: roleForm.name.trim(),
          description: roleForm.description.trim(),
          permissions: roleMatrix,
        });
        onFlash(res.data?.message || 'Custom administrator role created.');
      }
      setRoleForm({ editingRoleId: '', name: '', description: '' });
      setRoleMatrix(createEmptyPermissionMatrix(false));
      await loadAllData();
      onDataChanged?.();
    } catch (err: any) {
      onError(err?.response?.data?.error || err?.message || 'Could not save administrator role.');
    } finally {
      setBusy(false);
    }
  }

  async function handleSavePermissionMatrixTab() {
    setBusy(true);
    try {
      if (permTargetType === 'role') {
        const role = roles.find((r) => r.id === permTargetId);
        if (!role || role.isOwnerRole) {
          onError('Primary Owner permissions are immutable.');
          return;
        }
        const res = await multiAdminApi.updateRole(role.id, { permissions: permTargetMatrix });
        onFlash(res.data?.message || `Updated permissions for role "${role.name}".`);
      } else {
        const admin = admins.find((a) => a.id === permTargetId);
        if (!admin || admin.isPrimaryOwner) {
          onError('Primary Owner permissions are immutable.');
          return;
        }
        const baseRole = roles.find((r) => r.id === admin.roleId);
        const diff = baseRole
          ? extractCustomOverrides(baseRole.permissions, permTargetMatrix)
          : permTargetMatrix;
        const res = await multiAdminApi.updateAdmin(admin.id, {
          customPermissions: Object.keys(diff).length ? diff : null,
        });
        onFlash(res.data?.message || `Saved permission overrides for ${admin.fullName}.`);
      }
      await loadAllData();
      onDataChanged?.();
    } catch (err: any) {
      onError(err?.response?.data?.error || err?.message || 'Could not save permission changes.');
    } finally {
      setBusy(false);
    }
  }

  async function handleResendInvite(inv: Omit<AdminInvitationRecord, 'tokenHash'>) {
    setBusy(true);
    try {
      const res = await multiAdminApi.resendInvitation(inv.id);
      setLatestInviteBanner({
        email: inv.email,
        fullName: inv.fullName,
        roleName: inv.roleName,
        inviteLink: res.data?.inviteLink || '',
        emailed: res.data?.emailed,
      });
      onFlash(
        res.data?.emailed
          ? `New invitation link emailed to ${inv.email}.`
          : `New invitation link generated for ${inv.email}. Copy and share it securely.`
      );
      await loadAllData();
    } catch (err: any) {
      onError(err?.response?.data?.error || err?.message || 'Could not resend invitation.');
    } finally {
      setBusy(false);
    }
  }

  async function handleSaveNotificationRow(row: AdminNotificationPrefRow) {
    setBusy(true);
    try {
      await multiAdminApi.updateNotificationPrefs(row.adminId, row.enabledEvents);
      onFlash(`Notification preferences saved for ${row.name}.`);
      await loadAllData();
    } catch (err: any) {
      onError(err?.response?.data?.error || err?.message || 'Could not save notification preferences.');
    } finally {
      setBusy(false);
    }
  }

  function toggleNotifCell(adminId: string, eventKey: AdminNotificationEventType) {
    setNotifPrefs((current) =>
      current.map((row) =>
        row.adminId === adminId
          ? {
              ...row,
              enabledEvents: {
                ...row.enabledEvents,
                [eventKey]: !row.enabledEvents[eventKey],
              },
            }
          : row
      )
    );
  }

  async function handleOwnerSetup2FA() {
    setBusy(true);
    try {
      const res = await multiAdminApi.setup2FA(twoFaMethod);
      setTwoFaSecret(res.data?.secret || '');
      setTwoFaOtpUri(res.data?.otpauthUri || '');
      if (twoFaMethod === 'email_otp') {
        await multiAdminApi.enable2FA({ method: 'email_otp' });
        onFlash('Email OTP two-factor verification enabled for your Primary Owner login.');
        await loadAllData();
      } else {
        onFlash('Authenticator secret generated. Enter a 6-digit code from your app to activate TOTP.');
      }
    } catch (err: any) {
      onError(err?.response?.data?.error || err?.message || 'Could not configure 2FA.');
    } finally {
      setBusy(false);
    }
  }

  async function handleOwnerConfirmTotp(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    try {
      await multiAdminApi.enable2FA({ method: 'totp', code: twoFaVerifyCode.trim() });
      setTwoFaSecret('');
      setTwoFaOtpUri('');
      setTwoFaVerifyCode('');
      onFlash('TOTP two-factor authentication enabled for your account.');
      await loadAllData();
    } catch (err: any) {
      onError(err?.response?.data?.error || err?.message || 'Invalid 6-digit authenticator code.');
    } finally {
      setBusy(false);
    }
  }

  async function handleOwnerDisable2FA() {
    setBusy(true);
    try {
      await multiAdminApi.disable2FA();
      setTwoFaSecret('');
      setTwoFaOtpUri('');
      onFlash('Two-factor authentication disabled for your account.');
      await loadAllData();
    } catch (err: any) {
      onError(err?.response?.data?.error || err?.message || 'Could not disable 2FA.');
    } finally {
      setBusy(false);
    }
  }

  function exportLogsCsv() {
    if (!filteredLogs.length) {
      onError('No activity logs match the current filters.');
      return;
    }
    const esc = (v: unknown) => `"${String(v ?? '').replace(/"/g, '""')}"`;
    const header = [
      'Timestamp',
      'Admin Name',
      'Admin Email',
      'Role',
      'Primary Owner',
      'Action',
      'Category',
      'Target Type',
      'Target ID',
      'Summary',
      'IP Address',
      'Account Status',
    ];
    const rows = filteredLogs.map((l) =>
      [
        esc(new Date(l.createdAt).toISOString()),
        esc(l.adminName),
        esc(l.adminEmail),
        esc(l.roleName),
        esc(l.isPrimaryOwner ? 'Yes' : 'No'),
        esc(l.actionPerformed),
        esc(l.category),
        esc(l.targetType),
        esc(l.targetId),
        esc(l.summary),
        esc(l.ipAddress),
        esc(l.accountStatus),
      ].join(',')
    );
    const csv = '\uFEFF' + [header.map(esc).join(','), ...rows].join('\r\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `yakaji-admin-activity-logs-${new Date().toISOString().slice(0, 10)}.csv`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    onFlash(`Exported ${filteredLogs.length} activity log record(s).`);
  }

  function copyText(value: string, label: string) {
    if (navigator.clipboard) {
      navigator.clipboard.writeText(value).then(
        () => onFlash(`${label} copied to clipboard.`),
        () => onError('Copy failed. Please select and copy manually.')
      );
    }
  }

  const tabs: Array<{ id: MultiAdminTab; label: string; count?: number }> = [
    { id: 'all', label: 'All Administrators', count: admins.length },
    { id: 'add', label: 'Add New Administrator' },
    { id: 'roles', label: 'Administrator Roles', count: roles.length },
    { id: 'permissions', label: 'Permission Management' },
    { id: 'logs', label: 'Activity Logs', count: activityLogs.length },
    { id: 'suspended', label: 'Suspended', count: suspendedAdmins.length },
    { id: 'invitations', label: 'Pending Invitations', count: invitations.filter((i) => i.status === 'pending').length },
    { id: 'notifications', label: 'Notification Routing' },
    { id: 'security', label: 'Login Monitor & 2FA' },
  ];

  return (
    <section className="panel multi-admin-console" id="admin-management">
      <div className="panel-title">
        <div>
          <span className="eyebrow">ENTERPRISE MULTI-ADMIN GOVERNANCE</span>
          <h2>Administrator Management</h2>
          <p className="muted">
            Appoint department admins, define custom roles (e.g. Regional Marketplace Manager), control exact category × action permissions, inspect immutable audit logs, and route alerts.
          </p>
        </div>
        <div className="admin-support-header-actions">
          <button type="button" className="secondary-btn" disabled={loading} onClick={() => void loadAllData()}>
            <RefreshCw size={15} /> {loading ? 'Refreshing...' : 'Refresh Directory'}
          </button>
          <button type="button" className="primary-btn" onClick={() => onTabChange('add')}>
            <UserPlus size={15} /> Add Administrator
          </button>
        </div>
      </div>

      <div className="multi-admin-tabs" role="tablist" aria-label="Administrator management sections">
        {tabs.map((tab) => (
          <button
            key={tab.id}
            type="button"
            role="tab"
            aria-selected={activeTab === tab.id}
            className={'multi-admin-tab' + (activeTab === tab.id ? ' active' : '')}
            onClick={() => onTabChange(tab.id)}
          >
            <span>{tab.label}</span>
            {typeof tab.count === 'number' && <b className="tabular-nums">{tab.count}</b>}
          </button>
        ))}
      </div>

      {latestInviteBanner && (
        <div className="invite-link-callout" role="status">
          <div className="invite-link-callout-copy">
            <strong>
              <CheckCircle2 size={16} /> Secure invitation ready for {latestInviteBanner.fullName} ({latestInviteBanner.roleName})
            </strong>
            <small>
              {latestInviteBanner.emailed
                ? `Invitation email dispatched to ${latestInviteBanner.email}. You can also copy the single-use setup link below:`
                : `Share this private single-use setup link with ${latestInviteBanner.email} so they can set their own password:`}
            </small>
            <code className="invite-link-code">{latestInviteBanner.inviteLink}</code>
          </div>
          <div className="invite-link-callout-actions">
            <button
              type="button"
              className="primary-btn compact-btn"
              onClick={() => copyText(latestInviteBanner.inviteLink, 'Invitation link')}
            >
              <Copy size={14} /> Copy Link
            </button>
            <button
              type="button"
              className="secondary-btn compact-btn"
              onClick={() => setLatestInviteBanner(null)}
            >
              Dismiss
            </button>
          </div>
        </div>
      )}

      {/* TAB 1: ALL ADMINISTRATORS */}
      {activeTab === 'all' && (
        <div className="multi-admin-section">
          <div className="multi-admin-toolbar">
            <label className="admin-inline-search">
              <Search size={15} />
              <input
                type="search"
                value={adminSearch}
                onChange={(e) => setAdminSearch(e.target.value)}
                placeholder="Search administrators by name, email, username, or role..."
              />
            </label>
            <select value={adminRoleFilter} onChange={(e) => setAdminRoleFilter(e.target.value)}>
              <option value="all">All roles ({admins.length})</option>
              {roles.map((r) => (
                <option key={r.id} value={r.id}>
                  {r.name}
                </option>
              ))}
            </select>
          </div>

          <div className="multi-admin-card-list">
            {filteredAdmins.length ? (
              filteredAdmins.map((admin) => {
                const grantedCount = countEnabledPermissions(admin.effectivePermissions);
                const hasOverrides = Boolean(
                  admin.customPermissions && Object.keys(admin.customPermissions).length > 0
                );
                return (
                  <article
                    key={admin.id}
                    className={'multi-admin-row-card' + (admin.isPrimaryOwner ? ' is-owner' : '')}
                  >
                    <div className="multi-admin-row-main">
                      <div className="multi-admin-row-top">
                        <b>{admin.fullName}</b>
                        <span className={'status ' + (admin.isPrimaryOwner ? 'approved' : '')}>
                          {admin.isPrimaryOwner && <Lock size={11} />}
                          {admin.roleName}
                        </span>
                        <span
                          className={
                            'status ' +
                            (admin.status === 'active'
                              ? 'approved'
                              : admin.status === 'suspended'
                                ? 'rejected'
                                : 'pending')
                          }
                        >
                          {admin.status}
                        </span>
                        {admin.isPrimaryOwner && (
                          <span className="status approved">Permanent Protected Super Owner</span>
                        )}
                        {admin.twoFactorEnabled && (
                          <span className="status approved">
                            2FA ({admin.twoFactorMethod === 'totp' ? 'Authenticator' : 'Email'})
                          </span>
                        )}
                      </div>
                      <small>
                        {admin.email} · @{admin.username}
                        {admin.phone ? ` · ${admin.phone}` : ''}
                      </small>
                      <small className="tabular-nums">
                        {grantedCount} granted permissions
                        {hasOverrides ? ' (custom overrides applied)' : ''} ·{' '}
                        {admin.lastLoginAt
                          ? `Last login ${new Date(admin.lastLoginAt).toLocaleString()}`
                          : 'No logins yet'}
                        {admin.suspendedReason ? ` · Suspended: ${admin.suspendedReason}` : ''}
                      </small>
                    </div>

                    <div className="multi-admin-row-actions">
                      {admin.isPrimaryOwner ? (
                        <div className="owner-protected-note">
                          <ShieldCheck size={15} />
                          <span>Protected Owner — Cannot be edited, suspended, demoted, or removed</span>
                        </div>
                      ) : (
                        <>
                          <button
                            type="button"
                            className="secondary-btn compact-btn"
                            disabled={busy}
                            onClick={() => openEditAdmin(admin)}
                          >
                            <Edit3 size={14} /> Edit Role &amp; Permissions
                          </button>
                          {admin.status === 'suspended' ? (
                            <button
                              type="button"
                              className="primary-btn compact-btn"
                              disabled={busy}
                              onClick={() => void handleReactivateAdmin(admin.id)}
                            >
                              <UserCheck size={14} /> Reactivate
                            </button>
                          ) : (
                            <button
                              type="button"
                              className="secondary-btn compact-btn"
                              disabled={busy}
                              onClick={() => {
                                setConfirmReason('');
                                setConfirmModal({
                                  kind: 'suspend',
                                  id: admin.id,
                                  title: `Suspend ${admin.fullName}?`,
                                  description:
                                    'Suspending immediately blocks console login and invalidates any active sessions.',
                                  confirmLabel: 'Suspend Administrator',
                                  reasonRequired: true,
                                });
                              }}
                            >
                              <UserX size={14} /> Suspend
                            </button>
                          )}
                          <button
                            type="button"
                            className="secondary-btn danger-outline-btn compact-btn"
                            disabled={busy}
                            onClick={() => {
                              setConfirmReason('');
                              setConfirmModal({
                                kind: 'remove',
                                id: admin.id,
                                title: `Permanently remove ${admin.fullName}?`,
                                description:
                                  'This revokes all administrator privileges, cancels pending invitations, and removes this admin account permanently.',
                                confirmLabel: 'Permanently Remove',
                              });
                            }}
                          >
                            <Trash2 size={14} /> Remove
                          </button>
                        </>
                      )}
                    </div>
                  </article>
                );
              })
            ) : (
              <p className="muted">No administrators match your search or role filter.</p>
            )}
          </div>
        </div>
      )}

      {/* TAB 2: ADD NEW ADMINISTRATOR */}
      {activeTab === 'add' && (
        <form className="multi-admin-section" onSubmit={(e) => void handleAddAdmin(e)}>
          <div className="multi-admin-subhead">
            <h3>Appoint a New Administrator</h3>
            <p className="muted">
              Invite a team member via single-use email setup link so they set their own private password, or activate directly with a temporary password.
            </p>
          </div>

          <div className="product-form">
            <label>
              Full name *
              <input
                required
                minLength={2}
                maxLength={100}
                value={addForm.fullName}
                onChange={(e) => setAddForm({ ...addForm, fullName: e.target.value })}
                placeholder="e.g. Ibrahim Musa"
              />
            </label>
            <label>
              Email address *
              <input
                required
                type="email"
                value={addForm.email}
                onChange={(e) => setAddForm({ ...addForm, email: e.target.value })}
                placeholder="admin.name@example.com"
              />
            </label>
            <label>
              Phone number
              <input
                type="tel"
                value={addForm.phone}
                onChange={(e) => setAddForm({ ...addForm, phone: e.target.value })}
                placeholder="+234 800 000 0000"
              />
            </label>
            <label>
              Administrator username *
              <input
                required
                minLength={3}
                maxLength={32}
                pattern="[a-zA-Z0-9._\-]{3,32}"
                value={addForm.username}
                onChange={(e) =>
                  setAddForm({
                    ...addForm,
                    username: e.target.value.toLowerCase().replace(/[^a-z0-9._-]/g, ''),
                  })
                }
                placeholder="e.g. ibrahim.orders"
              />
            </label>
            <label>
              Administrator role *
              <select
                value={addForm.roleId}
                onChange={(e) => {
                  const nextRoleId = e.target.value;
                  setAddForm({ ...addForm, roleId: nextRoleId });
                  const roleObj = roles.find((r) => r.id === nextRoleId);
                  if (roleObj && !addForm.useCustomOverrides) {
                    setAddMatrix(normalizePermissionMatrix(roleObj.permissions, false));
                  }
                }}
              >
                {nonOwnerRoles.map((r) => (
                  <option key={r.id} value={r.id}>
                    {r.name}
                  </option>
                ))}
              </select>
              <small>
                {roles.find((r) => r.id === addForm.roleId)?.description || 'Selected administrator role.'}
              </small>
            </label>
            <label>
              Onboarding &amp; account status *
              <select
                value={addForm.sendInvitation ? 'invited' : addForm.status}
                onChange={(e) => {
                  const val = e.target.value as 'invited' | 'active' | 'suspended';
                  setAddForm({
                    ...addForm,
                    status: val,
                    sendInvitation: val === 'invited',
                  });
                }}
              >
                <option value="invited">Send Secure Email Invitation (Recommended)</option>
                <option value="active">Activate Immediately (Set Temporary Password)</option>
                <option value="suspended">Create in Suspended State</option>
              </select>
            </label>

            {!addForm.sendInvitation && addForm.status === 'active' && (
              <label className="full-field">
                Initial private password (min 8 characters) *
                <input
                  required
                  type="password"
                  minLength={8}
                  maxLength={128}
                  autoComplete="new-password"
                  value={addForm.password}
                  onChange={(e) => setAddForm({ ...addForm, password: e.target.value })}
                  placeholder="Minimum 8 characters — stored with salted scrypt encryption"
                />
              </label>
            )}
          </div>

          <div className="multi-admin-toggles-row">
            <label className="multi-check-card">
              <input
                type="checkbox"
                checked={addForm.twoFactorEnabled}
                onChange={(e) => setAddForm({ ...addForm, twoFactorEnabled: e.target.checked })}
              />
              <div>
                <b>Require Two-Factor Verification (Email OTP)</b>
                <small>Prompts this admin for a 6-digit verification code on sign-in.</small>
              </div>
            </label>

            <label className="multi-check-card">
              <input
                type="checkbox"
                checked={addForm.useCustomOverrides}
                onChange={(e) => {
                  const checked = e.target.checked;
                  setAddForm({ ...addForm, useCustomOverrides: checked });
                  const roleObj = roles.find((r) => r.id === addForm.roleId);
                  if (checked && roleObj) {
                    setAddMatrix(normalizePermissionMatrix(roleObj.permissions, false));
                  }
                }}
              />
              <div>
                <b>Customize Individual Permissions</b>
                <small>Fine-tune category switches on top of the selected role.</small>
              </div>
            </label>
          </div>

          {addForm.useCustomOverrides && (
            <div className="multi-admin-matrix-box">
              <div className="multi-admin-subhead">
                <h4>Custom Permission Overrides ({countEnabledPermissions(addMatrix)} enabled)</h4>
                <p className="muted">
                  Override any category × action below. Administrator mutation powers remain restricted to the Primary Owner.
                </p>
              </div>
              <PermissionMatrixGrid matrix={addMatrix} onChange={setAddMatrix} />
            </div>
          )}

          <div className="multi-admin-form-footer">
            <button type="submit" className="primary-btn" disabled={busy}>
              <Send size={15} />{' '}
              {busy
                ? 'Creating administrator...'
                : addForm.sendInvitation
                  ? 'Create & Send Secure Invitation'
                  : 'Create Administrator Account'}
            </button>
          </div>
        </form>
      )}

      {/* TAB 3: ADMINISTRATOR ROLES */}
      {activeTab === 'roles' && (
        <div className="multi-admin-section">
          <div className="roles-two-col">
            <div className="roles-list-pane">
              <div className="multi-admin-subhead">
                <h3>Available Roles ({roles.length})</h3>
                <p className="muted">
                  Includes 8 enterprise preset roles plus unlimited custom roles you create.
                </p>
              </div>

              <div className="roles-stack">
                {roles.map((role) => (
                  <article
                    key={role.id}
                    className={'role-summary-card' + (role.isOwnerRole ? ' is-owner' : '')}
                  >
                    <div className="role-summary-top">
                      <div>
                        <b>{role.name}</b>
                        <div className="role-badges-line">
                          {role.isOwnerRole ? (
                            <span className="status approved"><Lock size={11} /> Immutable Super Owner</span>
                          ) : role.isSystem ? (
                            <span className="status">System Preset</span>
                          ) : (
                            <span className="status pending">Custom Role</span>
                          )}
                          <span className="muted tabular-nums">
                            {countEnabledPermissions(role.permissions)} permissions
                          </span>
                        </div>
                      </div>
                      {!role.isOwnerRole && (
                        <div className="role-card-btns">
                          <button
                            type="button"
                            className="secondary-btn compact-btn"
                            onClick={() => {
                              setRoleForm({
                                editingRoleId: role.id,
                                name: role.name,
                                description: role.description,
                              });
                              setRoleMatrix(normalizePermissionMatrix(role.permissions, false));
                            }}
                          >
                            <Edit3 size={13} /> Edit
                          </button>
                          {!role.isSystem && (
                            <button
                              type="button"
                              className="secondary-btn danger-outline-btn compact-btn"
                              onClick={() =>
                                setConfirmModal({
                                  kind: 'delete_role',
                                  id: role.id,
                                  title: `Delete custom role "${role.name}"?`,
                                  description:
                                    'Only custom roles with no assigned administrators can be deleted.',
                                  confirmLabel: 'Delete Custom Role',
                                })
                              }
                            >
                              <Trash2 size={13} />
                            </button>
                          )}
                        </div>
                      )}
                    </div>
                    <p className="muted">{role.description}</p>
                  </article>
                ))}
              </div>
            </div>

            <form className="role-editor-pane" onSubmit={(e) => void handleSaveRole(e)}>
              <div className="panel-title">
                <div>
                  <h3>
                    {roleForm.editingRoleId
                      ? `Edit Role: ${roleForm.name}`
                      : 'Create Custom Administrator Role'}
                  </h3>
                  <p className="muted">
                    Create custom titles like &ldquo;Regional Marketplace Manager&rdquo; with exact permission switches.
                  </p>
                </div>
                {roleForm.editingRoleId && (
                  <button
                    type="button"
                    className="secondary-btn compact-btn"
                    onClick={() => {
                      setRoleForm({ editingRoleId: '', name: '', description: '' });
                      setRoleMatrix(createEmptyPermissionMatrix(false));
                    }}
                  >
                    New Role
                  </button>
                )}
              </div>

              <div className="product-form">
                <label className="full-field">
                  Role name *
                  <input
                    required
                    minLength={3}
                    maxLength={80}
                    value={roleForm.name}
                    onChange={(e) => setRoleForm({ ...roleForm, name: e.target.value })}
                    placeholder="e.g. Regional Marketplace Manager"
                  />
                </label>
                <label className="full-field">
                  Role description
                  <textarea
                    rows={2}
                    maxLength={300}
                    value={roleForm.description}
                    onChange={(e) => setRoleForm({ ...roleForm, description: e.target.value })}
                    placeholder="Describe this role's operational scope..."
                  />
                </label>
              </div>

              <div className="multi-admin-matrix-box">
                <div className="multi-admin-subhead">
                  <h4>Role Permissions ({countEnabledPermissions(roleMatrix)} enabled)</h4>
                </div>
                <PermissionMatrixGrid matrix={roleMatrix} onChange={setRoleMatrix} />
              </div>

              <div className="multi-admin-form-footer">
                <button type="submit" className="primary-btn" disabled={busy}>
                  <Check size={15} />{' '}
                  {busy
                    ? 'Saving role...'
                    : roleForm.editingRoleId
                      ? 'Save Role Permissions'
                      : 'Create Custom Role'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* TAB 4: PERMISSION MANAGEMENT MATRIX */}
      {activeTab === 'permissions' && (
        <div className="multi-admin-section">
          <div className="multi-admin-subhead">
            <h3>Granular Permission Management</h3>
            <p className="muted">
              Select either an administrator role or an individual appointed administrator to toggle VIEW, CREATE, EDIT, DELETE, APPROVE, REJECT, and MANAGE across all 17 marketplace domains.
            </p>
          </div>

          <div className="perm-target-selector">
            <div className="profit-cal-tabs" role="tablist">
              <button
                type="button"
                className={permTargetType === 'role' ? 'active' : ''}
                onClick={() => {
                  setPermTargetType('role');
                  setPermTargetId(nonOwnerRoles[0]?.id || 'full_access_admin');
                }}
              >
                Configure by Role
              </button>
              <button
                type="button"
                className={permTargetType === 'admin' ? 'active' : ''}
                onClick={() => {
                  setPermTargetType('admin');
                  const firstNonOwner = admins.find((a) => !a.isPrimaryOwner);
                  setPermTargetId(firstNonOwner?.id || admins[0]?.id || '');
                }}
              >
                Configure Individual Admin Overrides
              </button>
            </div>

            {permTargetType === 'role' ? (
              <select value={permTargetId} onChange={(e) => setPermTargetId(e.target.value)}>
                {roles.map((r) => (
                  <option key={r.id} value={r.id}>
                    {r.name} {r.isOwnerRole ? '(Protected Owner)' : ''}
                  </option>
                ))}
              </select>
            ) : (
              <select value={permTargetId} onChange={(e) => setPermTargetId(e.target.value)}>
                {admins.map((a) => (
                  <option key={a.id} value={a.id}>
                    {a.fullName} — {a.roleName} {a.isPrimaryOwner ? '(Protected Owner)' : ''}
                  </option>
                ))}
              </select>
            )}

            <button
              type="button"
              className="primary-btn"
              disabled={
                busy ||
                (permTargetType === 'role' && Boolean(roles.find((r) => r.id === permTargetId)?.isOwnerRole)) ||
                (permTargetType === 'admin' && Boolean(admins.find((a) => a.id === permTargetId)?.isPrimaryOwner))
              }
              onClick={() => void handleSavePermissionMatrixTab()}
            >
              <Sliders size={15} /> {busy ? 'Saving...' : 'Save Permission Matrix'}
            </button>
          </div>

          {((permTargetType === 'role' && roles.find((r) => r.id === permTargetId)?.isOwnerRole) ||
            (permTargetType === 'admin' && admins.find((a) => a.id === permTargetId)?.isPrimaryOwner)) && (
            <div className="auth-alert auth-alert-info">
              <Lock size={16} />
              <p>
                Primary Owner permissions are permanently locked to full unrestricted access and cannot be reduced or modified.
              </p>
            </div>
          )}

          <PermissionMatrixGrid
            matrix={permTargetMatrix}
            onChange={setPermTargetMatrix}
            disabled={
              (permTargetType === 'role' && Boolean(roles.find((r) => r.id === permTargetId)?.isOwnerRole)) ||
              (permTargetType === 'admin' && Boolean(admins.find((a) => a.id === permTargetId)?.isPrimaryOwner))
            }
          />
        </div>
      )}

      {/* TAB 5: IMMUTABLE ACTIVITY LOGS */}
      {activeTab === 'logs' && (
        <div className="multi-admin-section">
          <div className="audit-immutable-banner">
            <Lock size={15} />
            <span>
              <strong>Immutable Audit Trail:</strong> Every administrative action, before/after state diff, IP address, and session context is permanently recorded. Log entries cannot be edited or deleted.
            </span>
          </div>

          <div className="multi-admin-toolbar">
            <label className="admin-inline-search">
              <Search size={15} />
              <input
                type="search"
                value={logSearch}
                onChange={(e) => setLogSearch(e.target.value)}
                placeholder="Search logs by admin, action, target ID, or IP..."
              />
            </label>
            <select value={logAdminFilter} onChange={(e) => setLogAdminFilter(e.target.value)}>
              <option value="all">All administrators</option>
              {admins.map((a) => (
                <option key={a.id} value={a.id}>
                  {a.fullName} ({a.roleName})
                </option>
              ))}
            </select>
            <select value={logCategoryFilter} onChange={(e) => setLogCategoryFilter(e.target.value)}>
              <option value="all">All categories</option>
              {[...PERMISSION_CATEGORIES, 'security', 'auth', 'system'].map((cat) => (
                <option key={cat} value={cat}>
                  {cat}
                </option>
              ))}
            </select>
            <button type="button" className="secondary-btn" onClick={exportLogsCsv}>
              <Download size={14} /> Export CSV ({filteredLogs.length})
            </button>
          </div>

          <div className="multi-admin-card-list">
            {filteredLogs.length ? (
              filteredLogs.slice(0, 120).map((log) => {
                const isExpanded = Boolean(expandedLogIds[log.id]);
                const hasDiff = Boolean(log.previousState || log.updatedState);
                return (
                  <article className="audit-log-card" key={log.id}>
                    <div className="audit-log-head">
                      <div>
                        <div className="audit-log-title-line">
                          <strong>{log.summary || log.actionPerformed}</strong>
                          <span className="status">{log.category}</span>
                          <span className="status approved">{log.actionPerformed.replace(/_/g, ' ')}</span>
                        </div>
                        <small>
                          Admin: <b>{log.adminName}</b> ({log.roleName}) · Target: {log.targetType}{' '}
                          <code>{log.targetId || '—'}</code> · {new Date(log.createdAt).toLocaleString()}
                        </small>
                        <small>
                          IP: {log.ipAddress || 'unknown'} · Status: {log.accountStatus}
                          {log.sessionInfo ? ` · ${log.sessionInfo}` : ''}
                        </small>
                      </div>
                      {hasDiff && (
                        <button
                          type="button"
                          className="secondary-btn compact-btn"
                          onClick={() =>
                            setExpandedLogIds((prev) => ({ ...prev, [log.id]: !prev[log.id] }))
                          }
                        >
                          <FileClock size={14} /> {isExpanded ? 'Hide State Diff' : 'Before / After'}
                        </button>
                      )}
                    </div>

                    {isExpanded && hasDiff && (
                      <div className="audit-diff-grid">
                        <div>
                          <small>Previous State</small>
                          <pre>{JSON.stringify(log.previousState ?? null, null, 2)}</pre>
                        </div>
                        <div>
                          <small>Updated State</small>
                          <pre>{JSON.stringify(log.updatedState ?? null, null, 2)}</pre>
                        </div>
                      </div>
                    )}
                  </article>
                );
              })
            ) : (
              <p className="muted">No administrator activity log entries match your filters.</p>
            )}
          </div>
        </div>
      )}

      {/* TAB 6: SUSPENDED ADMINISTRATORS */}
      {activeTab === 'suspended' && (
        <div className="multi-admin-section">
          <div className="multi-admin-subhead">
            <h3>Suspended Administrators ({suspendedAdmins.length})</h3>
            <p className="muted">
              Suspended accounts cannot sign in and any active sessions were invalidated immediately upon suspension.
            </p>
          </div>
          {suspendedAdmins.length ? (
            <div className="multi-admin-card-list">
              {suspendedAdmins.map((admin) => (
                <article className="multi-admin-row-card" key={admin.id}>
                  <div className="multi-admin-row-main">
                    <div className="multi-admin-row-top">
                      <b>{admin.fullName}</b>
                      <span className="status">{admin.roleName}</span>
                      <span className="status rejected">suspended</span>
                    </div>
                    <small>
                      {admin.email} · @{admin.username}
                      {admin.suspendedAt
                        ? ` · Suspended ${new Date(admin.suspendedAt).toLocaleString()}`
                        : ''}
                    </small>
                    <small>Reason: {admin.suspendedReason || 'Suspended by Primary Owner'}</small>
                  </div>
                  <div className="multi-admin-row-actions">
                    <button
                      type="button"
                      className="primary-btn compact-btn"
                      disabled={busy}
                      onClick={() => void handleReactivateAdmin(admin.id)}
                    >
                      <UserCheck size={14} /> Reactivate Access
                    </button>
                    <button
                      type="button"
                      className="secondary-btn danger-outline-btn compact-btn"
                      disabled={busy}
                      onClick={() =>
                        setConfirmModal({
                          kind: 'remove',
                          id: admin.id,
                          title: `Permanently remove ${admin.fullName}?`,
                          description: 'This permanently deletes the suspended administrator account.',
                          confirmLabel: 'Permanently Remove',
                        })
                      }
                    >
                      <Trash2 size={14} /> Remove Permanently
                    </button>
                  </div>
                </article>
              ))}
            </div>
          ) : (
            <div className="chart-empty compact">
              <CheckCircle2 size={26} />
              <b>No suspended administrators</b>
              <small>All appointed administrators are currently active or awaiting invitation activation.</small>
            </div>
          )}
        </div>
      )}

      {/* TAB 7: PENDING INVITATIONS */}
      {activeTab === 'invitations' && (
        <div className="multi-admin-section">
          <div className="multi-admin-toolbar">
            <div className="profit-cal-tabs" role="tablist">
              {(['all', 'pending', 'accepted', 'revoked'] as const).map((statusKey) => (
                <button
                  key={statusKey}
                  type="button"
                  className={inviteStatusFilter === statusKey ? 'active' : ''}
                  onClick={() => setInviteStatusFilter(statusKey)}
                >
                  {statusKey.charAt(0).toUpperCase() + statusKey.slice(1)} (
                  {statusKey === 'all'
                    ? invitations.length
                    : invitations.filter((i) => i.status === statusKey).length}
                  )
                </button>
              ))}
            </div>
          </div>

          <div className="multi-admin-card-list">
            {filteredInvitations.length ? (
              filteredInvitations.map((inv) => {
                const isExpired = inv.status === 'pending' && new Date(inv.expiresAt).getTime() <= Date.now();
                return (
                  <article className="multi-admin-row-card" key={inv.id}>
                    <div className="multi-admin-row-main">
                      <div className="multi-admin-row-top">
                        <b>{inv.fullName}</b>
                        <span className="status">{inv.roleName}</span>
                        <span
                          className={
                            'status ' +
                            (inv.status === 'accepted'
                              ? 'approved'
                              : inv.status === 'revoked' || isExpired
                                ? 'rejected'
                                : 'pending')
                          }
                        >
                          {isExpired ? 'expired' : inv.status}
                        </span>
                      </div>
                      <small>
                        {inv.email} · @{inv.username} · Invited by {inv.invitedByName}
                      </small>
                      <small>
                        Created {new Date(inv.createdAt).toLocaleString()} · Expires{' '}
                        {new Date(inv.expiresAt).toLocaleString()}
                      </small>
                    </div>

                    <div className="multi-admin-row-actions">
                      {inv.status === 'pending' && (
                        <>
                          <button
                            type="button"
                            className="secondary-btn compact-btn"
                            disabled={busy}
                            onClick={() => void handleResendInvite(inv)}
                          >
                            <Mail size={14} /> Resend &amp; Copy Link
                          </button>
                          <button
                            type="button"
                            className="secondary-btn danger-outline-btn compact-btn"
                            disabled={busy}
                            onClick={() =>
                              setConfirmModal({
                                kind: 'revoke_invite',
                                id: inv.id,
                                title: `Revoke invitation for ${inv.email}?`,
                                description:
                                  'The invitation link will stop working immediately and cannot be used to activate an account.',
                                confirmLabel: 'Revoke Invitation',
                              })
                            }
                          >
                            <X size={14} /> Revoke
                          </button>
                        </>
                      )}
                    </div>
                  </article>
                );
              })
            ) : (
              <div className="chart-empty compact">
                <Mail size={26} />
                <b>No invitations match this filter</b>
                <small>Send a new administrator invitation from the Add New Administrator tab.</small>
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB 8: NOTIFICATION ROUTING */}
      {activeTab === 'notifications' && (
        <div className="multi-admin-section">
          <div className="multi-admin-subhead">
            <h3><Bell size={16} /> Admin Notification Routing</h3>
            <p className="muted">
              Control which administrators receive alerts for orders, vendors, affiliates, deposits, withdrawals, support complaints, and system events. Non-owner admins only receive events aligned with their assigned permissions.
            </p>
          </div>

          <div className="multi-admin-card-list">
            {notifPrefs.map((row) => (
              <article className="notif-routing-card" key={row.adminId}>
                <div className="notif-routing-head">
                  <div>
                    <b>{row.name}</b>
                    <small>
                      {row.email} · {row.roleName}
                      {row.isPrimaryOwner ? ' · Protected Super Owner' : ''}
                    </small>
                  </div>
                  <button
                    type="button"
                    className="primary-btn compact-btn"
                    disabled={busy}
                    onClick={() => void handleSaveNotificationRow(row)}
                  >
                    Save Preferences
                  </button>
                </div>

                <div className="notif-event-grid">
                  {(notifMeta.length
                    ? notifMeta
                    : ADMIN_NOTIFICATION_EVENT_META.map((m) => ({
                        key: m.key,
                        label: m.label,
                        category: m.requiredCategory,
                      }))
                  ).map((ev) => {
                    const hasPerm = row.isPrimaryOwner || Boolean(row.permissions?.[ev.category]?.view);
                    const enabled = Boolean(row.enabledEvents?.[ev.key]);
                    return (
                      <label
                        key={ev.key}
                        className={'notif-event-toggle' + (!hasPerm ? ' is-unpermitted' : '')}
                        title={
                          !hasPerm
                            ? `Requires "${ev.category}" view permission for this admin to receive alerts.`
                            : ev.label
                        }
                      >
                        <input
                          type="checkbox"
                          checked={enabled}
                          disabled={!hasPerm}
                          onChange={() => toggleNotifCell(row.adminId, ev.key)}
                        />
                        <span>
                          <b>{ev.label}</b>
                          <small>{hasPerm ? `Category: ${ev.category}` : `No ${ev.category} permission`}</small>
                        </span>
                      </label>
                    );
                  })}
                </div>
              </article>
            ))}
          </div>
        </div>
      )}

      {/* TAB 9: LOGIN MONITOR & 2FA */}
      {activeTab === 'security' && (
        <div className="multi-admin-section">
          <div className="security-2fa-box">
            <div className="panel-title">
              <div>
                <h3><KeyRound size={16} /> Primary Owner Two-Factor Authentication (Optional 2FA)</h3>
                <p className="muted">
                  Add an authenticator app (TOTP) or 6-digit email verification code challenge to your Primary Owner login.
                </p>
              </div>
              <span className={'status ' + (ownerAccount?.twoFactorEnabled ? 'approved' : '')}>
                {ownerAccount?.twoFactorEnabled
                  ? `Enabled (${ownerAccount.twoFactorMethod === 'totp' ? 'Authenticator TOTP' : 'Email OTP'})`
                  : 'Disabled'}
              </span>
            </div>

            {ownerAccount?.twoFactorEnabled ? (
              <div className="owner-2fa-active-bar">
                <p className="muted">
                  Your Primary Owner account requires a 6-digit verification code whenever signing in.
                </p>
                <button
                  type="button"
                  className="secondary-btn danger-outline-btn"
                  disabled={busy}
                  onClick={() => void handleOwnerDisable2FA()}
                >
                  Disable 2FA
                </button>
              </div>
            ) : (
              <div className="owner-2fa-setup-box">
                <div className="owner-2fa-controls">
                  <select
                    value={twoFaMethod}
                    onChange={(e) => setTwoFaMethod(e.target.value as 'totp' | 'email_otp')}
                  >
                    <option value="totp">Authenticator App (TOTP · Google/Microsoft Authenticator)</option>
                    <option value="email_otp">Email One-Time Verification Code</option>
                  </select>
                  <button
                    type="button"
                    className="primary-btn"
                    disabled={busy}
                    onClick={() => void handleOwnerSetup2FA()}
                  >
                    {twoFaMethod === 'totp' ? 'Generate Authenticator Secret' : 'Enable Email OTP 2FA'}
                  </button>
                </div>

                {twoFaSecret && (
                  <form className="totp-verify-card" onSubmit={(e) => void handleOwnerConfirmTotp(e)}>
                    <p>
                      Enter this Base32 secret key into your authenticator app, then enter the 6-digit code below to activate TOTP:
                    </p>
                    <div className="totp-secret-row">
                      <code>{twoFaSecret}</code>
                      <button
                        type="button"
                        className="secondary-btn compact-btn"
                        onClick={() => copyText(twoFaSecret, 'Authenticator secret')}
                      >
                        <Copy size={13} /> Copy Secret
                      </button>
                    </div>
                    {twoFaOtpUri && <small className="muted">URI: {twoFaOtpUri}</small>}
                    <div className="totp-code-confirm-row">
                      <input
                        type="text"
                        inputMode="numeric"
                        maxLength={6}
                        required
                        value={twoFaVerifyCode}
                        onChange={(e) => setTwoFaVerifyCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
                        placeholder="Enter 6-digit code"
                      />
                      <button type="submit" className="primary-btn" disabled={busy || twoFaVerifyCode.length !== 6}>
                        Verify &amp; Activate TOTP
                      </button>
                    </div>
                  </form>
                )}
              </div>
            )}
          </div>

          <div className="multi-admin-subhead">
            <h3><ShieldAlert size={16} /> Administrator Login &amp; Access Monitoring ({loginEvents.length})</h3>
            <p className="muted">
              Tracks successful logins, failed attempts, 2FA challenges, and blocked attempts from suspended or removed admins.
            </p>
          </div>

          <div className="multi-admin-card-list">
            {loginEvents.length ? (
              loginEvents.slice(0, 60).map((ev) => (
                <article className="audit-log-card" key={ev.id}>
                  <div className="audit-log-head">
                    <div>
                      <div className="audit-log-title-line">
                        <strong>{ev.adminName || ev.email}</strong>
                        <span className="status">{ev.roleName}</span>
                        <span
                          className={
                            'status ' +
                            (ev.outcome === 'success'
                              ? 'approved'
                              : ev.outcome === '2fa_challenge' || ev.outcome === 'logout'
                                ? 'pending'
                                : 'rejected')
                          }
                        >
                          {ev.outcome.replace(/_/g, ' ')}
                        </span>
                      </div>
                      <small>
                        {ev.email} · {new Date(ev.createdAt).toLocaleString()} · IP: {ev.ipAddress || 'unknown'}
                      </small>
                      {ev.reason && <small>Detail: {ev.reason}</small>}
                    </div>
                  </div>
                </article>
              ))
            ) : (
              <p className="muted">No administrator login events logged yet.</p>
            )}
          </div>
        </div>
      )}

      {/* EDIT ADMINISTRATOR MODAL */}
      {editingAdmin && (
        <div className="overlay" onClick={() => !busy && setEditingAdmin(null)}>
          <section className="multi-admin-modal" onClick={(e) => e.stopPropagation()}>
            <div className="checkout-head">
              <div>
                <span className="eyebrow">EDIT ADMINISTRATOR</span>
                <h2>{editingAdmin.fullName}</h2>
              </div>
              <button type="button" className="icon-btn" onClick={() => setEditingAdmin(null)}>
                <X />
              </button>
            </div>

            <form className="multi-admin-section" onSubmit={(e) => void saveEditedAdmin(e)}>
              <div className="product-form">
                <label>
                  Full name
                  <input
                    required
                    value={editAdminForm.fullName}
                    onChange={(e) => setEditAdminForm({ ...editAdminForm, fullName: e.target.value })}
                  />
                </label>
                <label>
                  Phone number
                  <input
                    value={editAdminForm.phone}
                    onChange={(e) => setEditAdminForm({ ...editAdminForm, phone: e.target.value })}
                  />
                </label>
                <label>
                  Username
                  <input
                    required
                    value={editAdminForm.username}
                    onChange={(e) =>
                      setEditAdminForm({
                        ...editAdminForm,
                        username: e.target.value.toLowerCase().replace(/[^a-z0-9._-]/g, ''),
                      })
                    }
                  />
                </label>
                <label>
                  Assigned Role
                  <select
                    value={editAdminForm.roleId}
                    onChange={(e) => {
                      const nextRoleId = e.target.value;
                      setEditAdminForm({ ...editAdminForm, roleId: nextRoleId });
                      const baseRole = roles.find((r) => r.id === nextRoleId);
                      if (baseRole && !editAdminForm.hasCustomOverrides) {
                        setEditAdminMatrix(normalizePermissionMatrix(baseRole.permissions, false));
                      }
                    }}
                  >
                    {nonOwnerRoles.map((r) => (
                      <option key={r.id} value={r.id}>
                        {r.name}
                      </option>
                    ))}
                  </select>
                </label>
              </div>

              <div className="multi-admin-toggles-row">
                <label className="multi-check-card">
                  <input
                    type="checkbox"
                    checked={editAdminForm.twoFactorEnabled}
                    onChange={(e) =>
                      setEditAdminForm({ ...editAdminForm, twoFactorEnabled: e.target.checked })
                    }
                  />
                  <div>
                    <b>Require 2FA on Login</b>
                    <small>Enables Email OTP or TOTP verification for this admin.</small>
                  </div>
                </label>

                <label className="multi-check-card">
                  <input
                    type="checkbox"
                    checked={editAdminForm.hasCustomOverrides}
                    onChange={(e) => {
                      const checked = e.target.checked;
                      setEditAdminForm({ ...editAdminForm, hasCustomOverrides: checked });
                      const baseRole = roles.find((r) => r.id === editAdminForm.roleId);
                      if (!checked && baseRole) {
                        setEditAdminMatrix(normalizePermissionMatrix(baseRole.permissions, false));
                      }
                    }}
                  />
                  <div>
                    <b>Enable Custom Permission Overrides</b>
                    <small>Uncheck to reset strictly to the assigned role defaults.</small>
                  </div>
                </label>
              </div>

              {editAdminForm.hasCustomOverrides && (
                <div className="multi-admin-matrix-box">
                  <PermissionMatrixGrid matrix={editAdminMatrix} onChange={setEditAdminMatrix} />
                </div>
              )}

              <div className="multi-admin-form-footer">
                <button type="button" className="secondary-btn" onClick={() => setEditingAdmin(null)}>
                  Cancel
                </button>
                <button type="submit" className="primary-btn" disabled={busy}>
                  <Check size={15} /> {busy ? 'Saving...' : 'Save Administrator Changes'}
                </button>
              </div>
            </form>
          </section>
        </div>
      )}

      {/* SENSITIVE ACTION CONFIRMATION MODAL */}
      {confirmModal && (
        <div className="overlay" onClick={() => !busy && setConfirmModal(null)}>
          <section className="multi-admin-confirm-modal" onClick={(e) => e.stopPropagation()}>
            <div className="confirm-modal-head">
              <span className="confirm-modal-icon">
                <AlertTriangle size={22} />
              </span>
              <div>
                <h3>{confirmModal.title}</h3>
                <p className="muted">{confirmModal.description}</p>
              </div>
            </div>

            {confirmModal.reasonRequired && (
              <label className="confirm-reason-field">
                Suspension reason
                <input
                  value={confirmReason}
                  onChange={(e) => setConfirmReason(e.target.value)}
                  placeholder="e.g. Temporary policy review"
                />
              </label>
            )}

            <div className="confirm-modal-actions">
              <button
                type="button"
                className="secondary-btn"
                disabled={busy}
                onClick={() => setConfirmModal(null)}
              >
                Cancel
              </button>
              <button
                type="button"
                className="primary-btn danger-solid-btn"
                disabled={busy}
                onClick={() => void executeConfirmModal()}
              >
                {busy ? 'Processing...' : confirmModal.confirmLabel}
              </button>
            </div>
          </section>
        </div>
      )}
    </section>
  );
}
