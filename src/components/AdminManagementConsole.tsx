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
  Plus,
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
import { suggestAdminUsername } from '../utils/adminDashboardNav';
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

type PrimaryConsoleTab = 'all' | 'add' | 'roles' | 'notifications' | 'logs';
type TeamStatusFilter = 'all' | 'active' | 'invited' | 'suspended' | 'removed';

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

function normalizePrimaryTab(tab: MultiAdminTab): PrimaryConsoleTab {
  if (tab === 'add') return 'add';
  if (tab === 'roles' || tab === 'permissions') return 'roles';
  if (tab === 'notifications' || tab === 'security') return 'notifications';
  if (tab === 'logs') return 'logs';
  return 'all';
}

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
  const [removedAdmins, setRemovedAdmins] = useState<AdminAccountRecord[]>([]);
  const [roles, setRoles] = useState<AdminRoleRecord[]>([]);
  const [invitations, setInvitations] = useState<Array<Omit<AdminInvitationRecord, 'tokenHash'>>>([]);
  const [activityLogs, setActivityLogs] = useState<AdminActivityLogRecord[]>([]);
  const [loginEvents, setLoginEvents] = useState<AdminLoginEventRecord[]>([]);
  const [notifPrefs, setNotifPrefs] = useState<AdminNotificationPrefRow[]>([]);
  const [notifMeta, setNotifMeta] = useState<
    Array<{ key: AdminNotificationEventType; label: string; category: PermissionCategory }>
  >([]);

  // Team list filters
  const [teamFilter, setTeamFilter] = useState<TeamStatusFilter>('all');
  const [adminSearch, setAdminSearch] = useState('');
  const [adminRoleFilter, setAdminRoleFilter] = useState('all');

  // Audit log filters
  const [logSearch, setLogSearch] = useState('');
  const [logAdminFilter, setLogAdminFilter] = useState('all');
  const [logCategoryFilter, setLogCategoryFilter] = useState('all');
  const [expandedLogIds, setExpandedLogIds] = useState<Record<string, boolean>>({});

  // Roles & permissions sub-view
  const [rolesMode, setRolesMode] = useState<'roles' | 'overrides'>('roles');
  const [showRoleEditor, setShowRoleEditor] = useState(false);

  // Add New Administrator form state
  const [usernameEditedManually, setUsernameEditedManually] = useState(false);
  const [showAdvancedAdd, setShowAdvancedAdd] = useState(false);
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

  // Edit Administrator modal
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

  // Individual Admin Permission Overrides editor
  const [permTargetAdminId, setPermTargetAdminId] = useState('');
  const [permTargetMatrix, setPermTargetMatrix] = useState<AdminPermissionMatrix>(() =>
    createEmptyPermissionMatrix(false)
  );

  // Confirmation modal
  const [confirmModal, setConfirmModal] = useState<ConfirmDialogState>(null);
  const [confirmReason, setConfirmReason] = useState('');

  // Owner 2FA setup
  const [twoFaMethod, setTwoFaMethod] = useState<'totp' | 'email_otp'>('totp');
  const [twoFaSecret, setTwoFaSecret] = useState('');
  const [twoFaOtpUri, setTwoFaOtpUri] = useState('');
  const [twoFaVerifyCode, setTwoFaVerifyCode] = useState('');

  const primaryTab = normalizePrimaryTab(activeTab);

  // Sync sub-filters when caller jumps to legacy tab IDs (e.g. 'suspended', 'invitations', 'permissions')
  useEffect(() => {
    if (activeTab === 'suspended') setTeamFilter('suspended');
    else if (activeTab === 'invitations') setTeamFilter('invited');
    else if (activeTab === 'all' && teamFilter === 'removed') setTeamFilter('all');
    if (activeTab === 'permissions') setRolesMode('overrides');
  }, [activeTab]);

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
      const loadedAdmins = (adminsRes.data?.administrators || []).filter((a) => a.status !== 'removed');
      const loadedRemoved =
        adminsRes.data?.removedAdministrators ||
        (adminsRes.data?.administrators || []).filter((a) => a.status === 'removed');
      const loadedRoles = rolesRes.data?.roles || [];
      setAdmins(loadedAdmins);
      setRemovedAdmins(loadedRemoved);
      setRoles(loadedRoles);
      setInvitations(invitesRes.data?.invitations || []);
      setActivityLogs(logsRes.data?.logs || []);
      setLoginEvents(loginsRes.data?.events || []);
      setNotifPrefs(prefsRes.data?.preferences || []);
      setNotifMeta(prefsRes.data?.eventMeta || []);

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

  // Keep Individual Admin Permission Overrides matrix synced
  useEffect(() => {
    const nonOwners = admins.filter((a) => !a.isPrimaryOwner);
    const adm = nonOwners.find((a) => a.id === permTargetAdminId) || nonOwners[0];
    if (adm) {
      if (adm.id !== permTargetAdminId) setPermTargetAdminId(adm.id);
      setPermTargetMatrix(normalizePermissionMatrix(adm.effectivePermissions, false));
    } else {
      setPermTargetAdminId('');
      setPermTargetMatrix(createEmptyPermissionMatrix(false));
    }
  }, [permTargetAdminId, admins]);

  const nonOwnerRoles = useMemo(() => roles.filter((r) => !r.isOwnerRole), [roles]);

  const inviteByAdminId = useMemo(() => {
    const map = new Map<string, Omit<AdminInvitationRecord, 'tokenHash'>>();
    for (const inv of invitations) {
      if (!map.has(inv.adminId) || inv.status === 'pending') {
        map.set(inv.adminId, inv);
      }
    }
    return map;
  }, [invitations]);

  const activeCount = useMemo(
    () => admins.filter((a) => a.status === 'active').length,
    [admins]
  );
  const invitedCount = useMemo(
    () => admins.filter((a) => a.status === 'invited').length,
    [admins]
  );
  const suspendedCount = useMemo(
    () => admins.filter((a) => a.status === 'suspended').length,
    [admins]
  );

  const visibleTeamList = useMemo(() => {
    const source = teamFilter === 'removed' ? removedAdmins : admins;
    const q = adminSearch.trim().toLowerCase();
    return source.filter((a) => {
      if (teamFilter === 'active' && a.status !== 'active') return false;
      if (teamFilter === 'invited' && a.status !== 'invited') return false;
      if (teamFilter === 'suspended' && a.status !== 'suspended') return false;
      if (adminRoleFilter !== 'all' && a.roleId !== adminRoleFilter) return false;
      if (!q) return true;
      return [a.fullName, a.email, a.username, a.phone, a.roleName, a.status]
        .some((v) => String(v || '').toLowerCase().includes(q));
    });
  }, [admins, removedAdmins, teamFilter, adminSearch, adminRoleFilter]);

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
      const cleanUsername =
        (addForm.username.trim() || suggestAdminUsername(addForm.fullName, addForm.email))
          .toLowerCase()
          .replace(/^@+/, '');

      const res = await multiAdminApi.createAdmin({
        fullName: addForm.fullName.trim(),
        email: addForm.email.trim().toLowerCase(),
        phone: addForm.phone.trim(),
        username: cleanUsername,
        roleId: addForm.roleId,
        status: addForm.sendInvitation ? 'invited' : addForm.status,
        sendInvitation: addForm.sendInvitation,
        ...(addForm.password ? { password: addForm.password } : {}),
        twoFactorEnabled: addForm.twoFactorEnabled,
        ...(customOverrides && Object.keys(customOverrides).length
          ? { customPermissions: customOverrides }
          : {}),
      });

      const msg = res.data?.message || 'Administrator added.';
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
      setUsernameEditedManually(false);
      setShowAdvancedAdd(false);
      setTeamFilter('all');
      onTabChange('all');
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
      onError('The Primary Owner account is protected and cannot be modified.');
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
        onFlash(res.data?.message || 'Administrator suspended.');
      } else if (confirmModal.kind === 'remove') {
        const res = await multiAdminApi.removeAdmin(confirmModal.id);
        const removedId = confirmModal.id;
        setAdmins((curr) => curr.filter((a) => a.id !== removedId));
        onFlash(res.data?.message || 'Administrator removed.');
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
      setShowRoleEditor(false);
      await loadAllData();
      onDataChanged?.();
    } catch (err: any) {
      onError(err?.response?.data?.error || err?.message || 'Could not save administrator role.');
    } finally {
      setBusy(false);
    }
  }

  async function handleSaveAdminOverrides() {
    const admin = admins.find((a) => a.id === permTargetAdminId);
    if (!admin || admin.isPrimaryOwner) {
      onError('Select an appointed administrator first.');
      return;
    }
    setBusy(true);
    try {
      const baseRole = roles.find((r) => r.id === admin.roleId);
      const diff = baseRole
        ? extractCustomOverrides(baseRole.permissions, permTargetMatrix)
        : permTargetMatrix;
      const res = await multiAdminApi.updateAdmin(admin.id, {
        customPermissions: Object.keys(diff).length ? diff : null,
      });
      onFlash(res.data?.message || `Saved permissions for ${admin.fullName}.`);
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
          : `New invitation link ready for ${inv.email}. Copy and share it.`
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
      onFlash(`Alert settings saved for ${row.name}.`);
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
      onFlash('TOTP two-factor authentication enabled.');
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
      onFlash('Two-factor authentication disabled.');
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
        () => onFlash(`${label} copied.`),
        () => onError('Copy failed. Please select and copy manually.')
      );
    }
  }

  const tabs: Array<{ id: PrimaryConsoleTab; label: string; count?: number }> = [
    { id: 'all', label: 'Team Members', count: admins.length },
    { id: 'add', label: 'Add Admin' },
    { id: 'roles', label: 'Roles & Access', count: roles.length },
    { id: 'notifications', label: 'Alerts & 2FA' },
    { id: 'logs', label: 'Activity Logs', count: activityLogs.length },
  ];

  const nonOwnerAdmins = useMemo(() => admins.filter((a) => !a.isPrimaryOwner), [admins]);

  return (
    <section className="panel multi-admin-console" id="admin-management">
      <div className="panel-title">
        <div>
          <span className="eyebrow">ADMINISTRATOR TEAM DIRECTORY</span>
          <h2>Manage Marketplace Admins</h2>
          <p className="muted">
            Add new admins, change what they can access, pause an account, or remove any appointed admin in one click.
          </p>
        </div>
        <div className="admin-support-header-actions">
          <button type="button" className="secondary-btn" disabled={loading} onClick={() => void loadAllData()}>
            <RefreshCw size={15} /> {loading ? 'Refreshing...' : 'Refresh'}
          </button>
          <button type="button" className="primary-btn" onClick={() => onTabChange('add')}>
            <UserPlus size={15} /> Add Admin
          </button>
        </div>
      </div>

      <div className="multi-admin-tabs" role="tablist" aria-label="Administrator management sections">
        {tabs.map((tab) => (
          <button
            key={tab.id}
            type="button"
            role="tab"
            aria-selected={primaryTab === tab.id}
            className={'multi-admin-tab' + (primaryTab === tab.id ? ' active' : '')}
            onClick={() => {
              if (tab.id === 'all') setTeamFilter('all');
              onTabChange(tab.id);
            }}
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
              <CheckCircle2 size={16} /> Invitation ready for {latestInviteBanner.fullName} ({latestInviteBanner.roleName})
            </strong>
            <small>
              {latestInviteBanner.emailed
                ? `Email sent to ${latestInviteBanner.email}. You can also copy the setup link below:`
                : `Share this private single-use setup link with ${latestInviteBanner.email} so they can set their password:`}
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

      {/* TAB 1: TEAM MEMBERS */}
      {primaryTab === 'all' && (
        <div className="multi-admin-section">
          <div className="multi-admin-filter-chips" role="group" aria-label="Filter team by status">
            <button
              type="button"
              className={'team-filter-chip' + (teamFilter === 'all' ? ' active' : '')}
              onClick={() => setTeamFilter('all')}
            >
              All team <span className="tabular-nums">{admins.length}</span>
            </button>
            <button
              type="button"
              className={'team-filter-chip' + (teamFilter === 'active' ? ' active' : '')}
              onClick={() => setTeamFilter('active')}
            >
              Active <span className="tabular-nums">{activeCount}</span>
            </button>
            <button
              type="button"
              className={'team-filter-chip' + (teamFilter === 'invited' ? ' active' : '')}
              onClick={() => setTeamFilter('invited')}
            >
              Pending invites <span className="tabular-nums">{invitedCount}</span>
            </button>
            <button
              type="button"
              className={'team-filter-chip' + (teamFilter === 'suspended' ? ' active' : '')}
              onClick={() => setTeamFilter('suspended')}
            >
              Suspended <span className="tabular-nums">{suspendedCount}</span>
            </button>
            {removedAdmins.length > 0 && (
              <button
                type="button"
                className={'team-filter-chip' + (teamFilter === 'removed' ? ' active' : '')}
                onClick={() => setTeamFilter('removed')}
              >
                Removed history <span className="tabular-nums">{removedAdmins.length}</span>
              </button>
            )}
          </div>

          <div className="multi-admin-toolbar">
            <label className="admin-inline-search">
              <Search size={15} />
              <input
                type="search"
                value={adminSearch}
                onChange={(e) => setAdminSearch(e.target.value)}
                placeholder="Search by name, email, username, or role..."
              />
            </label>
            <select value={adminRoleFilter} onChange={(e) => setAdminRoleFilter(e.target.value)}>
              <option value="all">All roles</option>
              {roles.map((r) => (
                <option key={r.id} value={r.id}>
                  {r.name}
                </option>
              ))}
            </select>
          </div>

          <div className="multi-admin-card-list">
            {visibleTeamList.length ? (
              visibleTeamList.map((admin) => {
                const grantedCount = countEnabledPermissions(admin.effectivePermissions);
                const isRemoved = admin.status === 'removed';
                const pendingInvite = admin.status === 'invited' ? inviteByAdminId.get(admin.id) : undefined;
                return (
                  <article
                    key={admin.id}
                    className={
                      'multi-admin-row-card' +
                      (admin.isPrimaryOwner ? ' is-owner' : '') +
                      (isRemoved ? ' is-removed' : '')
                    }
                  >
                    <div className="multi-admin-row-main">
                      <div className="multi-admin-row-top">
                        <b>{admin.fullName}</b>
                        <span className="team-meta-sep" aria-hidden="true">·</span>
                        <span className="team-role-label">
                          {admin.isPrimaryOwner && <Lock size={12} />}
                          {admin.roleName}
                        </span>
                        <span
                          className={
                            'status ' +
                            (admin.status === 'active'
                              ? 'approved'
                              : admin.status === 'suspended' || admin.status === 'removed'
                                ? 'rejected'
                                : 'pending')
                          }
                        >
                          {admin.status}
                        </span>
                      </div>
                      <small>
                        {admin.email} · @{admin.username}
                        {admin.phone ? ` · ${admin.phone}` : ''}
                      </small>
                      <small className="tabular-nums">
                        {isRemoved
                          ? `Removed ${admin.removedAt ? new Date(admin.removedAt).toLocaleString() : ''} · Access & login revoked`
                          : `${grantedCount} permissions · ${
                              admin.lastLoginAt
                                ? `Last sign-in ${new Date(admin.lastLoginAt).toLocaleString()}`
                                : 'Has not signed in yet'
                            }${admin.suspendedReason ? ` · Reason: ${admin.suspendedReason}` : ''}`}
                      </small>
                    </div>

                    <div className="multi-admin-row-actions">
                      {admin.isPrimaryOwner ? (
                        <div className="owner-protected-note">
                          <ShieldCheck size={15} />
                          <span>Primary Owner · Protected</span>
                        </div>
                      ) : isRemoved ? (
                        <span className="muted">Access permanently revoked</span>
                      ) : (
                        <>
                          {admin.status === 'invited' && pendingInvite && pendingInvite.status === 'pending' && (
                            <button
                              type="button"
                              className="secondary-btn compact-btn"
                              disabled={busy}
                              onClick={() => void handleResendInvite(pendingInvite)}
                            >
                              <Mail size={14} /> Copy / Resend Invite
                            </button>
                          )}

                          <button
                            type="button"
                            className="secondary-btn compact-btn"
                            aria-label={`Edit role for ${admin.fullName}`}
                            disabled={busy}
                            onClick={() => openEditAdmin(admin)}
                          >
                            <Edit3 size={14} /> Edit Role
                          </button>

                          {admin.status === 'suspended' ? (
                            <button
                              type="button"
                              className="primary-btn compact-btn"
                              aria-label={`Reactivate ${admin.fullName}`}
                              disabled={busy}
                              onClick={() => void handleReactivateAdmin(admin.id)}
                            >
                              <UserCheck size={14} /> Reactivate
                            </button>
                          ) : admin.status === 'active' ? (
                            <button
                              type="button"
                              className="secondary-btn compact-btn"
                              aria-label={`Suspend ${admin.fullName}`}
                              disabled={busy}
                              onClick={() => {
                                setConfirmReason('');
                                setConfirmModal({
                                  kind: 'suspend',
                                  id: admin.id,
                                  title: `Pause ${admin.fullName}?`,
                                  description:
                                    'They will be signed out immediately and cannot open the admin dashboard until you reactivate them.',
                                  confirmLabel: 'Suspend Admin',
                                  reasonRequired: true,
                                });
                              }}
                            >
                              <UserX size={14} /> Suspend
                            </button>
                          ) : null}

                          <button
                            type="button"
                            className="secondary-btn danger-outline-btn compact-btn"
                            aria-label={`Remove ${admin.fullName}`}
                            disabled={busy}
                            onClick={() => {
                              setConfirmReason('');
                              setConfirmModal({
                                kind: 'remove',
                                id: admin.id,
                                title: `Remove ${admin.fullName} from admin team?`,
                                description:
                                  'This removes their administrator role right away and ends their admin access. Their customer orders or wallet (if any) stay safe.',
                                confirmLabel: 'Remove Admin',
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
              <div className="chart-empty compact">
                <UserCheck size={26} />
                <b>No administrators in this view</b>
                <small>
                  {teamFilter === 'all'
                    ? 'Click "Add Admin" above to appoint a marketplace administrator.'
                    : 'Switch filter above or add a new administrator.'}
                </small>
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB 2: ADD ADMIN */}
      {primaryTab === 'add' && (
        <form className="multi-admin-section" onSubmit={(e) => void handleAddAdmin(e)}>
          <div className="multi-admin-subhead">
            <h3>Add a New Administrator</h3>
            <p className="muted">
              Enter their name, email, and role. Send an invitation link or set a password so they can sign in right away.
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
                onChange={(e) => {
                  const fullName = e.target.value;
                  setAddForm((curr) => ({
                    ...curr,
                    fullName,
                    username: usernameEditedManually
                      ? curr.username
                      : suggestAdminUsername(fullName, curr.email),
                  }));
                }}
                placeholder="e.g. Ibrahim Musa"
              />
            </label>

            <label>
              Email address *
              <input
                required
                type="email"
                value={addForm.email}
                onChange={(e) => {
                  const email = e.target.value;
                  setAddForm((curr) => ({
                    ...curr,
                    email,
                    username: usernameEditedManually
                      ? curr.username
                      : suggestAdminUsername(curr.fullName, email),
                  }));
                }}
                placeholder="admin.name@example.com"
              />
            </label>

            <label>
              Admin role *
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
              How should they sign in? *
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
                <option value="invited">Send Invite Link (they set their own password)</option>
                <option value="active">Set Password Now (active immediately)</option>
                <option value="suspended">Save as Paused / Suspended</option>
              </select>
            </label>

            {!addForm.sendInvitation && addForm.status === 'active' && (
              <label className="full-field">
                Temporary sign-in password (min 8 characters) *
                <input
                  required
                  type="password"
                  minLength={8}
                  maxLength={128}
                  autoComplete="new-password"
                  value={addForm.password}
                  onChange={(e) => setAddForm({ ...addForm, password: e.target.value })}
                  placeholder="Enter at least 8 characters"
                />
              </label>
            )}

            <label>
              Phone number (optional)
              <input
                type="tel"
                value={addForm.phone}
                onChange={(e) => setAddForm({ ...addForm, phone: e.target.value })}
                placeholder="+234 800 000 0000"
              />
            </label>

            <label>
              Username *
              <input
                required
                minLength={3}
                maxLength={32}
                pattern="[a-zA-Z0-9._\-]{3,32}"
                value={addForm.username}
                onChange={(e) => {
                  setUsernameEditedManually(true);
                  setAddForm({
                    ...addForm,
                    username: e.target.value.toLowerCase().replace(/[^a-z0-9._-]/g, ''),
                  });
                }}
                placeholder="auto-generated from name/email"
              />
              <small>Auto-filled from email or name. You can edit if needed.</small>
            </label>
          </div>

          <div>
            <button
              type="button"
              className="secondary-btn compact-btn"
              onClick={() => setShowAdvancedAdd((v) => !v)}
            >
              <Sliders size={14} />{' '}
              {showAdvancedAdd ? 'Hide optional 2FA & custom permissions' : 'Optional: 2FA & custom permissions'}
            </button>
          </div>

          {showAdvancedAdd && (
            <div className="multi-admin-toggles-row">
              <label className="multi-check-card">
                <input
                  type="checkbox"
                  checked={addForm.twoFactorEnabled}
                  onChange={(e) => setAddForm({ ...addForm, twoFactorEnabled: e.target.checked })}
                />
                <div>
                  <b>Require Email OTP Verification on Sign-in</b>
                  <small>Sends a 6-digit security code when this admin signs in.</small>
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
                  <small>Fine-tune what this person can see or edit beyond their role.</small>
                </div>
              </label>
            </div>
          )}

          {showAdvancedAdd && addForm.useCustomOverrides && (
            <div className="multi-admin-matrix-box">
              <div className="multi-admin-subhead">
                <h4>Custom Permissions ({countEnabledPermissions(addMatrix)} enabled)</h4>
              </div>
              <PermissionMatrixGrid matrix={addMatrix} onChange={setAddMatrix} />
            </div>
          )}

          <div className="multi-admin-form-footer">
            <button
              type="button"
              className="secondary-btn"
              disabled={busy}
              onClick={() => onTabChange('all')}
            >
              Cancel
            </button>
            <button type="submit" className="primary-btn" disabled={busy}>
              <Send size={15} />{' '}
              {busy
                ? 'Adding admin...'
                : addForm.sendInvitation
                  ? 'Add Admin & Create Invite Link'
                  : 'Create Admin Account'}
            </button>
          </div>
        </form>
      )}

      {/* TAB 3: ROLES & ACCESS */}
      {primaryTab === 'roles' && (
        <div className="multi-admin-section">
          <div className="multi-admin-toolbar">
            <div className="profit-cal-tabs" role="tablist">
              <button
                type="button"
                className={rolesMode === 'roles' ? 'active' : ''}
                onClick={() => setRolesMode('roles')}
              >
                Roles ({roles.length})
              </button>
              <button
                type="button"
                className={rolesMode === 'overrides' ? 'active' : ''}
                onClick={() => setRolesMode('overrides')}
              >
                Per-Admin Overrides
              </button>
            </div>
            {rolesMode === 'roles' && (
              <button
                type="button"
                className="primary-btn compact-btn"
                onClick={() => {
                  setRoleForm({ editingRoleId: '', name: '', description: '' });
                  setRoleMatrix(createEmptyPermissionMatrix(false));
                  setShowRoleEditor((v) => !v);
                }}
              >
                <Plus size={14} /> {showRoleEditor ? 'Close Role Form' : 'Create Custom Role'}
              </button>
            )}
          </div>

          {rolesMode === 'roles' ? (
            <>
              {showRoleEditor && (
                <form className="role-editor-pane" onSubmit={(e) => void handleSaveRole(e)}>
                  <div className="panel-title">
                    <div>
                      <h3>
                        {roleForm.editingRoleId
                          ? `Edit Role: ${roleForm.name}`
                          : 'Create Custom Administrator Role'}
                      </h3>
                      <p className="muted">
                        Choose a clear title and tick the exact sections this role can view or manage.
                      </p>
                    </div>
                    <button
                      type="button"
                      className="secondary-btn compact-btn"
                      onClick={() => setShowRoleEditor(false)}
                    >
                      Close
                    </button>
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
                        placeholder="e.g. Regional Manager"
                      />
                    </label>
                    <label className="full-field">
                      Role description
                      <textarea
                        rows={2}
                        maxLength={300}
                        value={roleForm.description}
                        onChange={(e) => setRoleForm({ ...roleForm, description: e.target.value })}
                        placeholder="What does this role handle?"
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
                          ? 'Save Role'
                          : 'Create Role'}
                    </button>
                  </div>
                </form>
              )}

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
                          <span>
                            {role.isOwnerRole
                              ? 'Primary Owner · Full Locked Access'
                              : role.isSystem
                                ? 'Built-in Role'
                                : 'Custom Role'}
                          </span>
                          <span>·</span>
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
                              setShowRoleEditor(true);
                            }}
                          >
                            <Edit3 size={13} /> Edit Permissions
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
                                  description: 'Only roles with no assigned administrators can be deleted.',
                                  confirmLabel: 'Delete Role',
                                })
                              }
                            >
                              <Trash2 size={13} /> Delete
                            </button>
                          )}
                        </div>
                      )}
                    </div>
                    <p className="muted">{role.description}</p>
                  </article>
                ))}
              </div>
            </>
          ) : nonOwnerAdmins.length ? (
            <div className="multi-admin-section">
              <div className="perm-target-selector">
                <select value={permTargetAdminId} onChange={(e) => setPermTargetAdminId(e.target.value)}>
                  {nonOwnerAdmins.map((a) => (
                    <option key={a.id} value={a.id}>
                      {a.fullName} ({a.roleName})
                    </option>
                  ))}
                </select>
                <button
                  type="button"
                  className="primary-btn"
                  disabled={busy || !permTargetAdminId}
                  onClick={() => void handleSaveAdminOverrides()}
                >
                  <Sliders size={15} /> {busy ? 'Saving...' : 'Save Admin Permissions'}
                </button>
              </div>
              <PermissionMatrixGrid matrix={permTargetMatrix} onChange={setPermTargetMatrix} />
            </div>
          ) : (
            <div className="chart-empty compact">
              <UsersHintIcon />
              <b>No appointed team admins yet</b>
              <small>Add an administrator first to customize their individual permissions.</small>
            </div>
          )}
        </div>
      )}

      {/* TAB 4: ALERTS & 2FA SECURITY */}
      {primaryTab === 'notifications' && (
        <div className="multi-admin-section">
          <div className="security-2fa-box">
            <div className="panel-title">
              <div>
                <h3><KeyRound size={16} /> Primary Owner Two-Factor Authentication (2FA)</h3>
                <p className="muted">
                  Optionally require a 6-digit code from an authenticator app or email whenever signing in as Owner.
                </p>
              </div>
              <span className={'status ' + (ownerAccount?.twoFactorEnabled ? 'approved' : '')}>
                {ownerAccount?.twoFactorEnabled
                  ? `Enabled (${ownerAccount.twoFactorMethod === 'totp' ? 'Authenticator' : 'Email OTP'})`
                  : 'Off'}
              </span>
            </div>

            {ownerAccount?.twoFactorEnabled ? (
              <div className="owner-2fa-active-bar">
                <p className="muted">
                  Your Primary Owner account is protected with 2FA.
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
                    <option value="totp">Authenticator App (TOTP)</option>
                    <option value="email_otp">Email Verification Code</option>
                  </select>
                  <button
                    type="button"
                    className="primary-btn"
                    disabled={busy}
                    onClick={() => void handleOwnerSetup2FA()}
                  >
                    {twoFaMethod === 'totp' ? 'Generate Secret' : 'Enable Email OTP'}
                  </button>
                </div>

                {twoFaSecret && (
                  <form className="totp-verify-card" onSubmit={(e) => void handleOwnerConfirmTotp(e)}>
                    <p>
                      Add this key to your authenticator app, then enter the 6-digit code to activate:
                    </p>
                    <div className="totp-secret-row">
                      <code>{twoFaSecret}</code>
                      <button
                        type="button"
                        className="secondary-btn compact-btn"
                        onClick={() => copyText(twoFaSecret, 'Authenticator secret')}
                      >
                        <Copy size={13} /> Copy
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
                        placeholder="6-digit code"
                      />
                      <button type="submit" className="primary-btn" disabled={busy || twoFaVerifyCode.length !== 6}>
                        Activate 2FA
                      </button>
                    </div>
                  </form>
                )}
              </div>
            )}
          </div>

          <div className="multi-admin-subhead">
            <h3><Bell size={16} /> Admin Alert Routing</h3>
            <p className="muted">Choose which operational notifications each active administrator receives.</p>
          </div>

          <div className="multi-admin-card-list">
            {notifPrefs.map((row) => (
              <article className="notif-routing-card" key={row.adminId}>
                <div className="notif-routing-head">
                  <div>
                    <b>{row.name}</b>
                    <small>
                      {row.email} · {row.roleName}
                      {row.isPrimaryOwner ? ' · Owner' : ''}
                    </small>
                  </div>
                  <button
                    type="button"
                    className="primary-btn compact-btn"
                    disabled={busy}
                    onClick={() => void handleSaveNotificationRow(row)}
                  >
                    Save Alerts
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
                            ? `Requires "${ev.category}" permission for this admin.`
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
                          <small>{hasPerm ? ev.category : `No ${ev.category} access`}</small>
                        </span>
                      </label>
                    );
                  })}
                </div>
              </article>
            ))}
          </div>

          <div className="multi-admin-subhead">
            <h3><ShieldAlert size={16} /> Recent Admin Sign-Ins ({loginEvents.length})</h3>
          </div>

          <div className="multi-admin-card-list">
            {loginEvents.length ? (
              loginEvents.slice(0, 25).map((ev) => (
                <article className="audit-log-card" key={ev.id}>
                  <div className="audit-log-head">
                    <div>
                      <div className="audit-log-title-line">
                        <strong>{ev.adminName || ev.email}</strong>
                        <span className="muted">· {ev.roleName}</span>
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
                      <small className="tabular-nums">
                        {ev.email} · {new Date(ev.createdAt).toLocaleString()} · IP: {ev.ipAddress || 'unknown'}
                        {ev.reason ? ` · ${ev.reason}` : ''}
                      </small>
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

      {/* TAB 5: ACTIVITY LOGS */}
      {primaryTab === 'logs' && (
        <div className="multi-admin-section">
          <div className="audit-immutable-banner">
            <Lock size={15} />
            <span>
              <strong>Permanent Audit Trail:</strong> Every admin action and state change is logged automatically and cannot be deleted.
            </span>
          </div>

          <div className="multi-admin-toolbar">
            <label className="admin-inline-search">
              <Search size={15} />
              <input
                type="search"
                value={logSearch}
                onChange={(e) => setLogSearch(e.target.value)}
                placeholder="Search logs by admin, action, or reference..."
              />
            </label>
            <select value={logAdminFilter} onChange={(e) => setLogAdminFilter(e.target.value)}>
              <option value="all">All admins</option>
              {admins.map((a) => (
                <option key={a.id} value={a.id}>
                  {a.fullName}
                </option>
              ))}
            </select>
            <select value={logCategoryFilter} onChange={(e) => setLogCategoryFilter(e.target.value)}>
              <option value="all">All areas</option>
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
              filteredLogs.slice(0, 100).map((log) => {
                const isExpanded = Boolean(expandedLogIds[log.id]);
                const hasDiff = Boolean(log.previousState || log.updatedState);
                return (
                  <article className="audit-log-card" key={log.id}>
                    <div className="audit-log-head">
                      <div>
                        <div className="audit-log-title-line">
                          <strong>{log.summary || log.actionPerformed}</strong>
                          <span className="status approved">{log.actionPerformed.replace(/_/g, ' ')}</span>
                        </div>
                        <small className="tabular-nums">
                          {log.adminName} ({log.roleName}) · {log.category} ·{' '}
                          {new Date(log.createdAt).toLocaleString()} · IP {log.ipAddress || 'unknown'}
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
                          <FileClock size={14} /> {isExpanded ? 'Hide Details' : 'Details'}
                        </button>
                      )}
                    </div>

                    {isExpanded && hasDiff && (
                      <div className="audit-diff-grid">
                        <div>
                          <small>Before</small>
                          <pre>{JSON.stringify(log.previousState ?? null, null, 2)}</pre>
                        </div>
                        <div>
                          <small>After</small>
                          <pre>{JSON.stringify(log.updatedState ?? null, null, 2)}</pre>
                        </div>
                      </div>
                    )}
                  </article>
                );
              })
            ) : (
              <p className="muted">No activity log entries match your filters.</p>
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
                    <b>Require 2FA on Sign-In</b>
                    <small>Prompts for a verification code when signing in.</small>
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
                    <b>Customize Individual Permissions</b>
                    <small>Uncheck to reset to the selected role defaults.</small>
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
                  <Check size={15} /> {busy ? 'Saving...' : 'Save Changes'}
                </button>
              </div>
            </form>
          </section>
        </div>
      )}

      {/* CONFIRMATION MODAL */}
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
                Reason (optional)
                <input
                  value={confirmReason}
                  onChange={(e) => setConfirmReason(e.target.value)}
                  placeholder="e.g. Temporary review"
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
                {busy ? 'Working...' : confirmModal.confirmLabel}
              </button>
            </div>
          </section>
        </div>
      )}
    </section>
  );
}

function UsersHintIcon() {
  return <ShieldCheck size={26} />;
}
