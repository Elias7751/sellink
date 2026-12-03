import React, { useState, useEffect, useMemo, useCallback, memo } from 'react';
import {
  Shield,
  Plus,
  Edit,
  Trash2,
  X,
  CheckCircle2,
  AlertCircle,
  Search,
  KeyRound,
  Users,
  ShieldCheck,
  UserX,
  CheckSquare,
  Square,
  LogOut
} from 'lucide-react';
import api from '../api/axios';
import ConfirmDialog from '../components/ConfirmDialog';

const AdminRow = memo(({ admin, roleBadge, onEdit, onQuickPerms, onForceLogout, onDelete }) => (
  <tr>
    <td>
      <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
        <div
          style={{
            width: '40px',
            height: '40px',
            borderRadius: '10px',
            background: roleBadge.isSuper ? 'var(--primary-soft)' : 'var(--surface-alt)',
            color: roleBadge.isSuper ? 'var(--primary-color)' : 'var(--text-main)',
            border: '1px solid var(--border-color)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            fontWeight: 700
          }}
        >
          <Shield size={18} />
        </div>
        <div>
          <div style={{ fontWeight: 700 }}>{admin.fullName}</div>
          <div style={{ fontSize: '12px', color: 'var(--text-muted)' }}>{admin.email || 'بدون بريد إلكتروني'}</div>
        </div>
      </div>
    </td>
    <td dir="ltr" style={{ textAlign: 'right', fontFamily: 'monospace', fontSize: '13px' }}>{admin.phone}</td>
    <td>
      <span className={`badge ${roleBadge.cls}`}>{roleBadge.label}</span>
    </td>
    <td>
      <span className={`badge ${admin.status === 'active' ? 'badge-success' : 'badge-danger'}`}>
        {admin.status === 'active' ? 'نشط' : 'موقوف'}
      </span>
    </td>
    <td>
      <div style={{ display: 'flex', gap: '6px' }}>
        <button
          type="button"
          onClick={() => onQuickPerms(admin)}
          className="btn btn-secondary"
          style={{ padding: '6px 10px', fontSize: '12px', gap: '4px' }}
          title="تعديل الصلاحيات السريع"
        >
          <KeyRound size={14} />
          الصلاحيات
        </button>
        <button
          type="button"
          onClick={() => onEdit(admin)}
          className="btn btn-secondary"
          style={{ padding: '6px', minWidth: 'auto' }}
          title="تعديل البيانات"
        >
          <Edit size={16} />
        </button>
        <button
          type="button"
          onClick={() => onForceLogout(admin)}
          className="btn btn-secondary"
          style={{ padding: '6px', minWidth: 'auto' }}
          title="طرد الجلسات النشطة (Force Logout)"
        >
          <LogOut size={16} />
        </button>
        <button
          type="button"
          onClick={() => onDelete(admin.id)}
          className="btn btn-ghost-danger"
          style={{ padding: '6px', minWidth: 'auto' }}
          title="حذف المشرف"
        >
          <Trash2 size={16} />
        </button>
      </div>
    </td>
  </tr>
));

const Admins = () => {
  const [admins, setAdmins] = useState([]);
  const [permissionGroups, setPermissionGroups] = useState([]);
  const [presets, setPresets] = useState({});
  const [cities, setCities] = useState([]);
  const [categories, setCategories] = useState([]);
  const [loading, setLoading] = useState(true);
  const [searchInput, setSearchInput] = useState('');
  const [searchTerm, setSearchTerm] = useState('');
  const [presetFilter, setPresetFilter] = useState('all');

  const [showModal, setShowModal] = useState(false);
  const [editingAdmin, setEditingAdmin] = useState(null);
  const [permsOnlyMode, setPermsOnlyMode] = useState(false);
  const [deleteTargetId, setDeleteTargetId] = useState(null);
  const [feedback, setFeedback] = useState(null);
  const [modalError, setModalError] = useState('');
  const [saving, setSaving] = useState(false);

  const [formData, setFormData] = useState({
    fullName: '',
    email: '',
    phone: '',
    password: '',
    status: 'active',
    adminPreset: 'store_moderator',
    permissionsExpiresAt: '',
    scopedCityIds: [],
    scopedCategoryIds: [],
    permissions: []
  });

  // Debounced search for low CPU usage
  useEffect(() => {
    const t = setTimeout(() => setSearchTerm(searchInput.trim().toLowerCase()), 250);
    return () => clearTimeout(t);
  }, [searchInput]);

  const showFeedback = useCallback((type, text) => {
    setFeedback({ type, text });
    setTimeout(() => setFeedback(null), 4000);
  }, []);

  const fetchData = useCallback(async () => {
    try {
      setLoading(true);
      const [adminsRes, permsRes, citiesRes, catsRes] = await Promise.all([
        api.get('/admin/admins'),
        api.get('/admin/permissions'),
        api.get('/cities').catch(() => ({ data: { data: [] } })),
        api.get('/categories').catch(() => ({ data: { data: [] } }))
      ]);
      setAdmins(adminsRes.data?.data || []);
      setCities(citiesRes.data?.data || []);
      setCategories(catsRes.data?.data || []);
      if (permsRes.data?.data) {
        setPermissionGroups(permsRes.data.data.groups || []);
        setPresets(permsRes.data.data.presets || {});
      }
    } catch (error) {
      console.error('Error fetching admins:', error);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  const allPermissionKeys = useMemo(
    () => permissionGroups.flatMap((g) => g.items.map((i) => i.key)),
    [permissionGroups]
  );

  const stats = useMemo(() => {
    const total = admins.length;
    const superCount = admins.filter((a) => !a.permissions || a.permissions.includes('*')).length;
    const activeCount = admins.filter((a) => a.status === 'active').length;
    const blockedCount = total - activeCount;
    return { total, superCount, activeCount, blockedCount };
  }, [admins]);

  const filteredAdmins = useMemo(() => {
    return admins.filter((a) => {
      const matchesSearch =
        !searchTerm ||
        (a.fullName || '').toLowerCase().includes(searchTerm) ||
        (a.phone || '').toLowerCase().includes(searchTerm) ||
        (a.email || '').toLowerCase().includes(searchTerm);
      if (!matchesSearch) return false;
      if (presetFilter === 'all') return true;
      const isSuper = !a.permissions || a.permissions.includes('*');
      if (presetFilter === 'super_admin') return isSuper || a.adminPreset === 'super_admin';
      return (a.adminPreset || 'custom') === presetFilter;
    });
  }, [admins, searchTerm, presetFilter]);

  const parsePerms = (raw) => {
    if (!raw) return null;
    if (Array.isArray(raw)) return raw;
    if (typeof raw === 'string') {
      try {
        const parsed = JSON.parse(raw);
        return Array.isArray(parsed) ? parsed : null;
      } catch {
        return null;
      }
    }
    return null;
  };

  const getRoleDisplay = useCallback(
    (admin) => {
      const perms = parsePerms(admin.permissions);
      if (!perms || perms.includes('*')) {
        return { label: 'مدير عام (كامل الصلاحيات)', cls: 'badge-success', isSuper: true };
      }
      if (admin.adminPreset && presets[admin.adminPreset]) {
        return { label: `${presets[admin.adminPreset].label} (${perms.length})`, cls: 'badge-info', isSuper: false };
      }
      return { label: `صلاحيات مخصصة (${perms.length})`, cls: 'badge-warning', isSuper: false };
    },
    [presets]
  );

  const handleOpenAddModal = useCallback(() => {
    setEditingAdmin(null);
    setPermsOnlyMode(false);
    setModalError('');
    const defaultPreset = 'store_moderator';
    const defaultPerms = presets[defaultPreset]?.permissions || ['dashboard.view'];
    setFormData({
      fullName: '',
      email: '',
      phone: '',
      password: '',
      status: 'active',
      adminPreset: defaultPreset,
      permissionsExpiresAt: '',
      scopedCityIds: [],
      scopedCategoryIds: [],
      permissions: defaultPerms
    });
    setShowModal(true);
  }, [presets]);

  const handleOpenEditModal = useCallback((admin, onlyPerms = false) => {
    setEditingAdmin(admin);
    setPermsOnlyMode(onlyPerms);
    setModalError('');
    const parsedPerms = parsePerms(admin.permissions);
    const currentPerms = !parsedPerms ? ['*'] : parsedPerms;
    setFormData({
      fullName: admin.fullName || '',
      email: admin.email || '',
      phone: admin.phone || '',
      password: '',
      status: admin.status || 'active',
      adminPreset: admin.adminPreset || (currentPerms.includes('*') ? 'super_admin' : 'custom'),
      permissionsExpiresAt: admin.permissionsExpiresAt ? String(admin.permissionsExpiresAt).slice(0, 10) : '',
      scopedCityIds: parsePerms(admin.scopedCityIds) || [],
      scopedCategoryIds: parsePerms(admin.scopedCategoryIds) || [],
      permissions: currentPerms
    });
    setShowModal(true);
  }, []);

  const handleForceLogout = useCallback(async (admin) => {
    try {
      await api.post(`/admin/users/${admin.id}/force-logout`);
      showFeedback('success', `تم إبطال جميع جلسات "${admin.fullName}" بنجاح.`);
    } catch (error) {
      showFeedback('error', error.response?.data?.message || 'فشل إبطال الجلسات.');
    }
  }, [showFeedback]);

  const handleCloneFromAdmin = (sourceAdminId) => {
    if (!sourceAdminId) return;
    const source = admins.find((a) => a.id === sourceAdminId);
    if (!source) return;
    const cloned = !source.permissions ? ['*'] : [...source.permissions];
    setFormData((prev) => ({
      ...prev,
      adminPreset: source.adminPreset || (cloned.includes('*') ? 'super_admin' : 'custom'),
      permissions: cloned
    }));
  };

  const handlePresetChange = (presetKey) => {
    if (presetKey === 'custom') {
      setFormData((prev) => ({
        ...prev,
        adminPreset: 'custom',
        permissions: prev.permissions.includes('*') ? ['dashboard.view'] : prev.permissions
      }));
      return;
    }
    const presetPerms = presets[presetKey]?.permissions || ['dashboard.view'];
    setFormData((prev) => ({
      ...prev,
      adminPreset: presetKey,
      permissions: [...presetPerms]
    }));
  };

  const handleTogglePermission = (permKey) => {
    setFormData((prev) => {
      let next = prev.permissions.includes('*') ? [...allPermissionKeys] : [...prev.permissions];
      if (next.includes(permKey)) {
        next = next.filter((p) => p !== permKey);
      } else {
        next.push(permKey);
      }
      return {
        ...prev,
        adminPreset: 'custom',
        permissions: next
      };
    });
  };

  const handleToggleGroup = (groupItems) => {
    const keys = groupItems.map((i) => i.key);
    setFormData((prev) => {
      const current = prev.permissions.includes('*') ? [...allPermissionKeys] : [...prev.permissions];
      const allSelected = keys.every((k) => current.includes(k));
      const next = allSelected
        ? current.filter((k) => !keys.includes(k))
        : Array.from(new Set([...current, ...keys]));
      return {
        ...prev,
        adminPreset: 'custom',
        permissions: next
      };
    });
  };

  const handleSelectAllPermissions = (selectAll) => {
    setFormData((prev) => ({
      ...prev,
      adminPreset: selectAll ? 'super_admin' : 'custom',
      permissions: selectAll ? ['*'] : []
    }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setModalError('');
    try {
      setSaving(true);
      if (editingAdmin && permsOnlyMode) {
        await api.patch(`/admin/admins/${editingAdmin.id}/permissions`, {
          adminPreset: formData.adminPreset,
          permissions: formData.permissions,
          permissionsExpiresAt: formData.permissionsExpiresAt || null
        });
        showFeedback('success', 'تم تحديث مصفوفة الصلاحيات بنجاح.');
      } else {
        const payload = {
          ...formData,
          fullName: formData.fullName.trim(),
          phone: formData.phone.trim(),
          email: formData.email.trim() || null,
          permissionsExpiresAt: formData.permissionsExpiresAt || null
        };
        if (editingAdmin) {
          if (!payload.password) delete payload.password;
          await api.put(`/admin/admins/${editingAdmin.id}`, payload);
          showFeedback('success', 'تم تحديث بيانات وصلاحيات المشرف بنجاح.');
        } else {
          await api.post('/admin/admins', payload);
          showFeedback('success', 'تم إنشاء المشرف وتعيين صلاحياته بنجاح.');
        }
      }
      setShowModal(false);
      await fetchData();
    } catch (error) {
      const msg = error.response?.data?.message || 'حدث خطأ أثناء حفظ البيانات.';
      setModalError(msg);
      showFeedback('error', msg);
    } finally {
      setSaving(false);
    }
  };

  const confirmDeleteAdmin = async () => {
    if (!deleteTargetId) return;
    try {
      await api.delete(`/admin/admins/${deleteTargetId}`);
      showFeedback('success', 'تم حذف المشرف بنجاح.');
      fetchData();
    } catch (error) {
      showFeedback('error', error.response?.data?.message || 'فشل حذف المشرف.');
    } finally {
      setDeleteTargetId(null);
    }
  };

  const activePermCount = formData.permissions.includes('*')
    ? allPermissionKeys.length
    : formData.permissions.length;

  return (
    <div>
      <div className="page-header" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '12px' }}>
        <div>
          <h1 className="page-title">إدارة المشرفين والصلاحيات</h1>
          <p style={{ margin: '4px 0 0', fontSize: '13px', color: 'var(--text-muted)' }}>
            تحكم دقيق بصلاحيات مدراء النظام، قوالب الأدوار، وتحديد الوصول لكل شاشة وإجراء
          </p>
        </div>
        <button type="button" onClick={handleOpenAddModal} className="btn btn-primary">
          <Plus size={18} />
          إضافة مشرف جديد
        </button>
      </div>

      {/* KPI Strip */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: '14px', marginBottom: '20px' }}>
        <div className="glass-card" style={{ padding: '16px', display: 'flex', alignItems: 'center', gap: '12px' }}>
          <div style={{ width: '40px', height: '40px', borderRadius: '10px', background: 'var(--primary-soft)', color: 'var(--primary-color)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
            <Users size={20} />
          </div>
          <div>
            <div style={{ fontSize: '12px', color: 'var(--text-muted)' }}>إجمالي المشرفين</div>
            <div style={{ fontSize: '20px', fontWeight: 800 }}>{stats.total}</div>
          </div>
        </div>
        <div className="glass-card" style={{ padding: '16px', display: 'flex', alignItems: 'center', gap: '12px' }}>
          <div style={{ width: '40px', height: '40px', borderRadius: '10px', background: 'var(--success-soft)', color: 'var(--success)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
            <ShieldCheck size={20} />
          </div>
          <div>
            <div style={{ fontSize: '12px', color: 'var(--text-muted)' }}>مدير عام (كامل)</div>
            <div style={{ fontSize: '20px', fontWeight: 800 }}>{stats.superCount}</div>
          </div>
        </div>
        <div className="glass-card" style={{ padding: '16px', display: 'flex', alignItems: 'center', gap: '12px' }}>
          <div style={{ width: '40px', height: '40px', borderRadius: '10px', background: 'rgba(16,185,129,0.12)', color: '#059669', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
            <CheckCircle2 size={20} />
          </div>
          <div>
            <div style={{ fontSize: '12px', color: 'var(--text-muted)' }}>الحسابات النشطة</div>
            <div style={{ fontSize: '20px', fontWeight: 800 }}>{stats.activeCount}</div>
          </div>
        </div>
        <div className="glass-card" style={{ padding: '16px', display: 'flex', alignItems: 'center', gap: '12px' }}>
          <div style={{ width: '40px', height: '40px', borderRadius: '10px', background: 'var(--danger-soft)', color: 'var(--danger)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
            <UserX size={20} />
          </div>
          <div>
            <div style={{ fontSize: '12px', color: 'var(--text-muted)' }}>الحسابات الموقوفة</div>
            <div style={{ fontSize: '20px', fontWeight: 800 }}>{stats.blockedCount}</div>
          </div>
        </div>
      </div>

      {feedback && (
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: '10px',
            padding: '12px 16px',
            borderRadius: '10px',
            marginBottom: '20px',
            background: feedback.type === 'success' ? 'var(--success-soft)' : 'var(--danger-soft)',
            color: feedback.type === 'success' ? 'var(--success)' : 'var(--danger)',
            fontWeight: 600,
            fontSize: '14px'
          }}
        >
          {feedback.type === 'success' ? <CheckCircle2 size={18} /> : <AlertCircle size={18} />}
          <span>{feedback.text}</span>
        </div>
      )}

      {/* Search & Filter Bar */}
      <div className="glass-card" style={{ padding: '16px', marginBottom: '18px', display: 'flex', gap: '12px', flexWrap: 'wrap', alignItems: 'center' }}>
        <div style={{ flex: 1, minWidth: '240px', position: 'relative' }}>
          <Search size={17} style={{ position: 'absolute', right: '12px', top: '50%', transform: 'translateY(-50%)', color: 'var(--text-muted)' }} />
          <input
            type="text"
            className="input-field"
            style={{ paddingRight: '38px', margin: 0 }}
            placeholder="بحث بالاسم، الهاتف، أو البريد الإلكتروني..."
            value={searchInput}
            onChange={(e) => setSearchInput(e.target.value)}
          />
        </div>
        <select
          className="input-field"
          style={{ width: 'auto', minWidth: '200px', margin: 0 }}
          value={presetFilter}
          onChange={(e) => setPresetFilter(e.target.value)}
        >
          <option value="all">جميع الأدوار والقوالب</option>
          {Object.entries(presets).map(([key, info]) => (
            <option key={key} value={key}>{info.label}</option>
          ))}
          <option value="custom">صلاحيات مخصصة</option>
        </select>
      </div>

      <div className="glass-card">
        <div className="table-container" tabIndex="0" role="region" aria-label="قائمة المشرفين">
          <table>
            <thead>
              <tr>
                <th>المشرف</th>
                <th>رقم الهاتف</th>
                <th>الدور والصلاحيات</th>
                <th>الحالة</th>
                <th>إجراءات</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td colSpan="5" style={{ textAlign: 'center', padding: '32px', color: 'var(--text-muted)' }}>
                    جاري تحميل المشرفين...
                  </td>
                </tr>
              ) : filteredAdmins.length === 0 ? (
                <tr>
                  <td colSpan="5" style={{ textAlign: 'center', padding: '32px', color: 'var(--text-muted)' }}>
                    لا يوجد مشرفون مطابقون للبحث
                  </td>
                </tr>
              ) : (
                filteredAdmins.map((admin) => (
                  <AdminRow
                    key={admin.id}
                    admin={admin}
                    roleBadge={getRoleDisplay(admin)}
                    onEdit={(a) => handleOpenEditModal(a, false)}
                    onQuickPerms={(a) => handleOpenEditModal(a, true)}
                    onForceLogout={handleForceLogout}
                    onDelete={setDeleteTargetId}
                  />
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {showModal && (
        <div className="modal-overlay" style={{ overflowY: 'auto', padding: '24px 16px' }}>
          <div className="glass-card modal-content" style={{ maxWidth: '820px', width: '100%', maxHeight: '90vh', overflowY: 'auto' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '20px' }}>
              <div>
                <h2 style={{ margin: 0 }}>
                  {permsOnlyMode
                    ? `مصفوفة صلاحيات: ${editingAdmin?.fullName}`
                    : editingAdmin
                    ? 'تعديل بيانات وصلاحيات المشرف'
                    : 'إضافة مشرف جديد'}
                </h2>
                <p style={{ margin: '4px 0 0', fontSize: '12px', color: 'var(--text-muted)' }}>
                  حدد قالب الدور أو خصص كل صلاحية بدقة حسب احتياج النظام
                </p>
              </div>
              <button type="button" onClick={() => setShowModal(false)} className="btn btn-secondary" style={{ padding: '6px' }}>
                <X size={20} />
              </button>
            </div>

            <form onSubmit={handleSubmit}>
              {!permsOnlyMode && (
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '12px', marginBottom: '16px' }}>
                  <div className="input-group" style={{ margin: 0 }}>
                    <label>الاسم الكامل *</label>
                    <input
                      type="text"
                      className="input-field"
                      required
                      value={formData.fullName}
                      onChange={(e) => setFormData({ ...formData, fullName: e.target.value })}
                    />
                  </div>
                  <div className="input-group" style={{ margin: 0 }}>
                    <label>رقم الهاتف *</label>
                    <input
                      type="text"
                      className="input-field"
                      placeholder="77xxxxxxx (7-15 رقماً)"
                      required
                      value={formData.phone}
                      onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
                    />
                  </div>
                  <div className="input-group" style={{ margin: 0 }}>
                    <label>البريد الإلكتروني (اختياري)</label>
                    <input
                      type="email"
                      className="input-field"
                      placeholder="admin@example.com"
                      value={formData.email}
                      onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                    />
                  </div>
                  <div className="input-group" style={{ margin: 0 }}>
                    <label>{editingAdmin ? 'كلمة مرور جديدة (اختياري)' : 'كلمة المرور *'}</label>
                    <input
                      type="password"
                      className="input-field"
                      minLength={editingAdmin ? undefined : 6}
                      placeholder={editingAdmin ? 'اتركه فارغاً للإبقاء على الحالية' : '6 أحرف على الأقل'}
                      required={!editingAdmin}
                      value={formData.password}
                      onChange={(e) => setFormData({ ...formData, password: e.target.value })}
                    />
                  </div>
                </div>
              )}

              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '12px', marginBottom: '18px' }}>
                <div className="input-group" style={{ margin: 0 }}>
                  <label>قالب الدور السريع (Role Preset)</label>
                  <select
                    className="input-field"
                    value={formData.adminPreset}
                    onChange={(e) => handlePresetChange(e.target.value)}
                  >
                    {Object.entries(presets).map(([key, info]) => (
                      <option key={key} value={key}>{info.label}</option>
                    ))}
                    <option value="custom">صلاحيات مخصصة (Custom)</option>
                  </select>
                </div>

                {editingAdmin && !permsOnlyMode && (
                  <div className="input-group" style={{ margin: 0 }}>
                    <label>الحالة</label>
                    <select
                      className="input-field"
                      value={formData.status}
                      onChange={(e) => setFormData({ ...formData, status: e.target.value })}
                    >
                      <option value="active">نشط</option>
                      <option value="blocked">موقوف</option>
                    </select>
                  </div>
                )}

                <div className="input-group" style={{ margin: 0 }}>
                  <label>انتهاء الصلاحية المؤقتة (اختياري)</label>
                  <input
                    type="date"
                    className="input-field"
                    value={formData.permissionsExpiresAt}
                    onChange={(e) => setFormData({ ...formData, permissionsExpiresAt: e.target.value })}
                  />
                </div>

                <div className="input-group" style={{ margin: 0 }}>
                  <label>نسخ الصلاحيات من مشرف آخر</label>
                  <select
                    className="input-field"
                    defaultValue=""
                    onChange={(e) => handleCloneFromAdmin(e.target.value)}
                  >
                    <option value="">-- اختر مشرفاً للنسخ --</option>
                    {admins
                      .filter((a) => !editingAdmin || a.id !== editingAdmin.id)
                      .map((a) => (
                        <option key={a.id} value={a.id}>
                          {a.fullName} ({a.phone})
                        </option>
                      ))}
                  </select>
                </div>
              </div>

              {/* Scoped Cities & Categories (Optional) */}
              {!permsOnlyMode && (cities.length > 0 || categories.length > 0) && (
                <div style={{ marginBottom: '18px', padding: '12px 14px', borderRadius: '10px', background: 'var(--surface-alt)', border: '1px solid var(--border-color)' }}>
                  <div style={{ fontWeight: 700, fontSize: '13px', marginBottom: '8px' }}>
                    تقييد النطاق الجغرافي والتصنيفات (اختياري — اتركه فارغاً للكل)
                  </div>
                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '12px' }}>
                    {cities.length > 0 && (
                      <div>
                        <div style={{ fontSize: '12px', color: 'var(--text-muted)', marginBottom: '6px' }}>المدن المصرح بها</div>
                        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px' }}>
                          {cities.map((c) => {
                            const checked = formData.scopedCityIds.includes(c.id);
                            return (
                              <label key={c.id} style={{ display: 'flex', alignItems: 'center', gap: '5px', fontSize: '12px', cursor: 'pointer' }}>
                                <input
                                  type="checkbox"
                                  checked={checked}
                                  onChange={() =>
                                    setFormData((prev) => ({
                                      ...prev,
                                      scopedCityIds: checked
                                        ? prev.scopedCityIds.filter((id) => id !== c.id)
                                        : [...prev.scopedCityIds, c.id]
                                    }))
                                  }
                                />
                                <span>{c.nameAr}</span>
                              </label>
                            );
                          })}
                        </div>
                      </div>
                    )}
                    {categories.length > 0 && (
                      <div>
                        <div style={{ fontSize: '12px', color: 'var(--text-muted)', marginBottom: '6px' }}>التصنيفات المصرح بها</div>
                        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px' }}>
                          {categories.map((cat) => {
                            const checked = formData.scopedCategoryIds.includes(cat.id);
                            return (
                              <label key={cat.id} style={{ display: 'flex', alignItems: 'center', gap: '5px', fontSize: '12px', cursor: 'pointer' }}>
                                <input
                                  type="checkbox"
                                  checked={checked}
                                  onChange={() =>
                                    setFormData((prev) => ({
                                      ...prev,
                                      scopedCategoryIds: checked
                                        ? prev.scopedCategoryIds.filter((id) => id !== cat.id)
                                        : [...prev.scopedCategoryIds, cat.id]
                                    }))
                                  }
                                />
                                <span>{cat.nameAr}</span>
                              </label>
                            );
                          })}
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              )}

              {/* Granular Permission Matrix */}
              <div style={{ marginBottom: '20px' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '10px', marginBottom: '12px' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                    <strong style={{ fontSize: '14px' }}>مصفوفة الصلاحيات التفصيلية</strong>
                    <span className="badge badge-info">
                      {activePermCount} / {allPermissionKeys.length} مفعّلة
                    </span>
                  </div>
                  <div style={{ display: 'flex', gap: '8px' }}>
                    <button
                      type="button"
                      className="btn btn-secondary"
                      style={{ padding: '5px 10px', fontSize: '12px' }}
                      onClick={() => handleSelectAllPermissions(true)}
                    >
                      <CheckSquare size={14} /> تحديد الكل
                    </button>
                    <button
                      type="button"
                      className="btn btn-secondary"
                      style={{ padding: '5px 10px', fontSize: '12px' }}
                      onClick={() => handleSelectAllPermissions(false)}
                    >
                      <Square size={14} /> إلغاء الكل
                    </button>
                  </div>
                </div>

                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))', gap: '12px' }}>
                  {permissionGroups.map((grp) => {
                    const current = formData.permissions.includes('*') ? allPermissionKeys : formData.permissions;
                    const allGroupChecked = grp.items.every((i) => current.includes(i.key));
                    return (
                      <div
                        key={grp.group}
                        style={{
                          background: 'var(--surface-alt)',
                          border: '1px solid var(--border-color)',
                          borderRadius: '10px',
                          padding: '12px 14px'
                        }}
                      >
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '10px' }}>
                          <span style={{ fontWeight: 700, fontSize: '13px', color: 'var(--primary-color)' }}>
                            {grp.group}
                          </span>
                          <button
                            type="button"
                            onClick={() => handleToggleGroup(grp.items)}
                            style={{
                              background: 'transparent',
                              border: 'none',
                              color: 'var(--text-muted)',
                              fontSize: '11px',
                              cursor: 'pointer',
                              fontWeight: 600
                            }}
                          >
                            {allGroupChecked ? 'إلغاء المجموعة' : 'تحديد المجموعة'}
                          </button>
                        </div>
                        <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                          {grp.items.map((item) => {
                            const isChecked = formData.permissions.includes('*') || formData.permissions.includes(item.key);
                            return (
                              <label key={item.key} style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '13px', cursor: 'pointer' }}>
                                <input
                                  type="checkbox"
                                  checked={isChecked}
                                  onChange={() => handleTogglePermission(item.key)}
                                  style={{ width: '16px', height: '16px', accentColor: '#059669' }}
                                />
                                <span>{item.label}</span>
                              </label>
                            );
                          })}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              {modalError && (
                <div
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: '10px',
                    padding: '11px 14px',
                    borderRadius: '10px',
                    marginBottom: '14px',
                    background: 'var(--danger-soft)',
                    color: 'var(--danger)',
                    fontWeight: 600,
                    fontSize: '13.5px'
                  }}
                >
                  <AlertCircle size={18} style={{ flexShrink: 0 }} />
                  <span>{modalError}</span>
                </div>
              )}

              <div style={{ display: 'flex', gap: '12px' }}>
                <button type="submit" disabled={saving} className="btn btn-primary" style={{ flex: 1 }}>
                  {saving ? 'جاري الحفظ...' : 'حفظ المشرف والصلاحيات'}
                </button>
                <button type="button" className="btn btn-secondary" onClick={() => setShowModal(false)} style={{ flex: 1 }}>
                  إلغاء
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      <ConfirmDialog
        open={!!deleteTargetId}
        title="حذف المشرف"
        message="هل أنت متأكد من رغبتك في حذف هذا المشرف؟ سيتم سحب صلاحياته فوراً."
        confirmLabel="حذف المشرف"
        cancelLabel="إلغاء"
        variant="danger"
        onConfirm={confirmDeleteAdmin}
        onCancel={() => setDeleteTargetId(null)}
      />
    </div>
  );
};

export default Admins;
