import React, { useState, useEffect, useCallback } from 'react';
import { adminApi, mealLogApi } from '../services/api';
import { AuthSecurityPanel } from './AuthSecurityPanel';
import './UsersManagementTab.css';

const SUB_TABS = {
  ACCOUNTS: 'ACCOUNTS',
  SESSIONS: 'SESSIONS',
  LOGIN_HISTORY: 'LOGIN_HISTORY'
};

const ROLE_LABELS = {
  ROLE_ADMIN: 'Quản trị viên',
  ROLE_NUTRITIONIST: 'Chuyên gia DD',
  ROLE_USER: 'Người dùng'
};

const GOAL_LABELS = {
  LOSE_WEIGHT: 'Giảm cân',
  MAINTAIN: 'Duy trì',
  GAIN_WEIGHT: 'Tăng cân'
};

const ACTIVITY_LABELS = {
  SEDENTARY: 'Ít vận động',
  LIGHT: 'Vận động nhẹ',
  MODERATE: 'Vận động vừa',
  ACTIVE: 'Năng động',
  VERY_ACTIVE: 'Cường độ cao'
};

const getInitials = (fullName, username) => {
  const source = (fullName || username || 'U').trim();
  const parts = source.split(/\s+/);
  if (parts.length >= 2) {
    return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
  }
  return source.slice(0, 2).toUpperCase();
};

const getBmiLabel = (bmi) => {
  if (bmi == null || Number.isNaN(Number(bmi))) return 'Chưa có';
  const val = Number(bmi);
  if (val < 18.5) return `${val} · Thiếu cân`;
  if (val < 23) return `${val} · Bình thường`;
  if (val < 25) return `${val} · Thừa cân`;
  return `${val} · Béo phì`;
};

const getRoleBadgeClass = (role) => {
  if (role === 'ROLE_ADMIN') return 'nl-role-badge nl-role-admin';
  if (role === 'ROLE_NUTRITIONIST') return 'nl-role-badge nl-role-nutritionist';
  return 'nl-role-badge nl-role-user';
};

const splitClinicalTags = (raw) => {
  if (!raw || !raw.trim()) return [];
  return raw
    .split(/[,;|/]/)
    .map((item) => item.trim())
    .filter((item) => item.length > 0 && !['none', 'không', 'khong', 'n/a', '-'].includes(item.toLowerCase()));
};

const formatDateTime = (iso) => {
  if (!iso) return '—';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return String(iso);
  return date.toLocaleDateString('vi-VN', { day: '2-digit', month: '2-digit', year: 'numeric' });
};

export const UsersManagementTab = ({ currentUser, onOpenLogin, onStatsInvalidated }) => {
  const [activeSubTab, setActiveSubTab] = useState(SUB_TABS.ACCOUNTS);
  const [securityFilterUsername, setSecurityFilterUsername] = useState('');
  const [users, setUsers] = useState([]);
  const [pageInfo, setPageInfo] = useState({ page: 0, size: 15, totalElements: 0, totalPages: 0 });
  const [searchInput, setSearchInput] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [roleFilter, setRoleFilter] = useState('ALL');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [goalFilter, setGoalFilter] = useState('ALL');
  const [isLoading, setIsLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');

  // Drawer state
  const [selectedUser, setSelectedUser] = useState(null);
  const [pendingRole, setPendingRole] = useState('ROLE_USER');
  const [userMealLogs, setUserMealLogs] = useState([]);
  const [loadingMeals, setLoadingMeals] = useState(false);
  const [userSessions, setUserSessions] = useState([]);
  const [loadingSessions, setLoadingSessions] = useState(false);
  const [revokingDrawerSessionId, setRevokingDrawerSessionId] = useState(null);
  const [isMutating, setIsMutating] = useState(false);
  const [actionFeedback, setActionFeedback] = useState(null);

  const isAdmin = currentUser?.role === 'ROLE_ADMIN';

  // Debounce search query
  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearch(searchInput);
      setPageInfo((prev) => ({ ...prev, page: 0 }));
    }, 300);
    return () => clearTimeout(timer);
  }, [searchInput]);

  const fetchUsers = useCallback(async (targetPage = 0) => {
    if (!isAdmin) {
      setUsers([]);
      setPageInfo({ page: 0, size: 15, totalElements: 0, totalPages: 0 });
      return;
    }

    setIsLoading(true);
    setErrorMessage('');
    try {
      const result = await adminApi.getUsers({
        search: debouncedSearch,
        role: roleFilter,
        isActive: statusFilter,
        fitnessGoal: goalFilter,
        page: targetPage,
        size: 15
      });
      setUsers(Array.isArray(result.content) ? result.content : []);
      setPageInfo({
        page: result.page ?? targetPage,
        size: result.size ?? 15,
        totalElements: result.totalElements ?? 0,
        totalPages: result.totalPages ?? 0
      });
    } catch (err) {
      setErrorMessage(err.message || 'Không thể tải danh sách người dùng');
      setUsers([]);
    } finally {
      setIsLoading(false);
    }
  }, [isAdmin, debouncedSearch, roleFilter, statusFilter, goalFilter]);

  useEffect(() => {
    fetchUsers(pageInfo.page);
  }, [fetchUsers, pageInfo.page]);

  const handleOpenDetail = async (user) => {
    setSelectedUser(user);
    setPendingRole(user.role || 'ROLE_USER');
    setActionFeedback(null);
    setUserMealLogs([]);
    setUserSessions([]);
    setLoadingMeals(true);
    setLoadingSessions(true);

    const [logsRes, sessionsRes] = await Promise.allSettled([
      mealLogApi.getMealLogsByUsername(user.username, 5),
      adminApi.getActiveSessions(user.username)
    ]);

    setUserMealLogs(logsRes.status === 'fulfilled' && Array.isArray(logsRes.value) ? logsRes.value : []);
    setUserSessions(sessionsRes.status === 'fulfilled' && Array.isArray(sessionsRes.value) ? sessionsRes.value : []);
    setLoadingMeals(false);
    setLoadingSessions(false);
  };

  const handleRevokeUserSession = async (sessionId) => {
    setRevokingDrawerSessionId(sessionId);
    setActionFeedback(null);
    try {
      await adminApi.revokeSession(sessionId);
      setUserSessions((prev) => prev.filter((s) => s.sessionId !== sessionId));
      setActionFeedback({ type: 'success', text: `Đã thu hồi phiên đăng nhập #${sessionId}.` });
    } catch (err) {
      setActionFeedback({ type: 'error', text: err.message || 'Không thể thu hồi phiên đăng nhập.' });
    } finally {
      setRevokingDrawerSessionId(null);
    }
  };

  const handleInspectUserLoginHistory = (username) => {
    setSecurityFilterUsername(username || '');
    setSelectedUser(null);
    setActionFeedback(null);
    setActiveSubTab(SUB_TABS.LOGIN_HISTORY);
  };

  const handleCloseDetail = () => {
    setSelectedUser(null);
    setActionFeedback(null);
  };

  const handleRoleUpdate = async () => {
    if (!selectedUser || pendingRole === selectedUser.role) return;
    setIsMutating(true);
    setActionFeedback(null);
    try {
      const updated = await adminApi.updateUserRole(selectedUser.id, pendingRole);
      setSelectedUser(updated);
      setUsers((prev) => prev.map((u) => (u.id === updated.id ? updated : u)));
      setActionFeedback({ type: 'success', text: `Đã cập nhật vai trò thành ${ROLE_LABELS[updated.role] || updated.role}.` });
      if (onStatsInvalidated) onStatsInvalidated();
    } catch (err) {
      setActionFeedback({ type: 'error', text: err.message || 'Không thể đổi vai trò tài khoản.' });
    } finally {
      setIsMutating(false);
    }
  };

  const handleToggleStatus = async () => {
    if (!selectedUser) return;
    const nextActive = !selectedUser.isActive;
    setIsMutating(true);
    setActionFeedback(null);
    try {
      const updated = await adminApi.updateUserStatus(
        selectedUser.id,
        nextActive,
        nextActive ? 'Admin unlocked account' : 'Admin locked account'
      );
      setSelectedUser(updated);
      setUsers((prev) => prev.map((u) => (u.id === updated.id ? updated : u)));
      setActionFeedback({
        type: 'success',
        text: nextActive
          ? 'Đã mở khóa tài khoản người dùng.'
          : 'Đã khóa tài khoản và thu hồi toàn bộ phiên đăng nhập.'
      });
      if (onStatsInvalidated) onStatsInvalidated();
    } catch (err) {
      setActionFeedback({ type: 'error', text: err.message || 'Không thể thay đổi trạng thái tài khoản.' });
    } finally {
      setIsMutating(false);
    }
  };

  if (!isAdmin) {
    return (
      <div className="nl-users-container">
        <div className="nl-users-header-row">
          <div>
            <h1 className="nl-users-heading">Quản Lý Người Dùng</h1>
            <p className="nl-users-subheading">
              Quản trị tài khoản, phân quyền vai trò và theo dõi hồ sơ dinh dưỡng lâm sàng
            </p>
          </div>
        </div>
        <div className="nl-users-state-box">
          <h2 className="nl-users-state-title">Yêu cầu quyền Quản trị viên</h2>
          <p className="nl-users-state-desc">
            Danh sách tài khoản và thông tin sức khỏe người dùng được bảo vệ nghiêm ngặt.
            Vui lòng đăng nhập bằng tài khoản Quản trị viên để tiếp tục.
          </p>
          {onOpenLogin && (
            <button type="button" onClick={onOpenLogin} className="nl-users-cta-btn">
              Đăng nhập Quản trị viên
            </button>
          )}
        </div>
      </div>
    );
  }

  const isViewingSelf =
    selectedUser &&
    currentUser?.username &&
    selectedUser.username.toLowerCase() === currentUser.username.toLowerCase();

  return (
    <div className="nl-users-container">
      <div className="nl-users-header-row">
        <div>
          <h1 className="nl-users-heading">Quản Lý Người Dùng &amp; Bảo Mật Phiên</h1>
          <p className="nl-users-subheading">
            Tra cứu hồ sơ sức khỏe, phân quyền truy cập, giám sát phiên hoạt động và nhật ký đăng nhập
          </p>
        </div>
        {activeSubTab === SUB_TABS.ACCOUNTS && (
          <div className="nl-users-header-meta">
            <span className="nl-users-count-pill" data-testid="users-total-count">
              {pageInfo.totalElements} tài khoản
            </span>
            <button
              type="button"
              onClick={() => fetchUsers(pageInfo.page)}
              className="nl-users-refresh-btn"
            >
              <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
                <path d="M21 12a9 9 0 1 1-2.64-6.36" />
                <polyline points="21 3 21 9 15 9" />
              </svg>
              <span>Làm mới</span>
            </button>
          </div>
        )}
      </div>

      {/* Sub-tabs: Accounts / Active Sessions / Login History */}
      <div className="nl-users-subtabs" role="tablist" aria-label="Chế độ xem quản lý người dùng">
        <button
          type="button"
          role="tab"
          aria-selected={activeSubTab === SUB_TABS.ACCOUNTS}
          onClick={() => setActiveSubTab(SUB_TABS.ACCOUNTS)}
          className={`nl-users-subtab ${activeSubTab === SUB_TABS.ACCOUNTS ? 'nl-users-subtab-active' : ''}`}
        >
          Danh sách tài khoản
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={activeSubTab === SUB_TABS.SESSIONS}
          onClick={() => {
            setSecurityFilterUsername('');
            setActiveSubTab(SUB_TABS.SESSIONS);
          }}
          className={`nl-users-subtab ${activeSubTab === SUB_TABS.SESSIONS ? 'nl-users-subtab-active' : ''}`}
        >
          Phiên đang hoạt động
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={activeSubTab === SUB_TABS.LOGIN_HISTORY}
          onClick={() => {
            setSecurityFilterUsername('');
            setActiveSubTab(SUB_TABS.LOGIN_HISTORY);
          }}
          className={`nl-users-subtab ${activeSubTab === SUB_TABS.LOGIN_HISTORY ? 'nl-users-subtab-active' : ''}`}
        >
          Nhật ký đăng nhập
        </button>
      </div>

      {activeSubTab === SUB_TABS.SESSIONS && (
        <AuthSecurityPanel mode="SESSIONS" initialUsername={securityFilterUsername} />
      )}

      {activeSubTab === SUB_TABS.LOGIN_HISTORY && (
        <AuthSecurityPanel mode="LOGIN_HISTORY" initialUsername={securityFilterUsername} />
      )}

      {activeSubTab === SUB_TABS.ACCOUNTS && (
        <>
          {/* Filter Toolbar */}
      <div className="nl-users-toolbar">
        <div className="nl-users-toolbar-top">
          <div className="nl-users-search-wrap">
            <span className="nl-users-search-icon" aria-hidden="true">
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <circle cx="11" cy="11" r="8" />
                <line x1="21" y1="21" x2="16.65" y2="16.65" />
              </svg>
            </span>
            <input
              type="search"
              aria-label="Tìm kiếm người dùng"
              placeholder="Tìm theo tên, @username hoặc email..."
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              className="nl-users-search-input"
            />
          </div>

          <div className="nl-users-select-group">
            <select
              aria-label="Lọc theo trạng thái tài khoản"
              value={statusFilter}
              onChange={(e) => {
                setStatusFilter(e.target.value);
                setPageInfo((p) => ({ ...p, page: 0 }));
              }}
              className="nl-users-select"
            >
              <option value="ALL">Mọi trạng thái</option>
              <option value="ACTIVE">Đang hoạt động</option>
              <option value="LOCKED">Đã khóa</option>
            </select>

            <select
              aria-label="Lọc theo mục tiêu thể hình"
              value={goalFilter}
              onChange={(e) => {
                setGoalFilter(e.target.value);
                setPageInfo((p) => ({ ...p, page: 0 }));
              }}
              className="nl-users-select"
            >
              <option value="ALL">Mọi mục tiêu</option>
              <option value="LOSE_WEIGHT">Giảm cân</option>
              <option value="MAINTAIN">Duy trì</option>
              <option value="GAIN_WEIGHT">Tăng cân</option>
            </select>
          </div>
        </div>

        <div className="nl-users-chips" role="group" aria-label="Lọc theo vai trò">
          {[
            { id: 'ALL', label: 'Tất cả vai trò' },
            { id: 'ROLE_USER', label: 'Người dùng' },
            { id: 'ROLE_NUTRITIONIST', label: 'Chuyên gia DD' },
            { id: 'ROLE_ADMIN', label: 'Quản trị viên' }
          ].map((chip) => (
            <button
              key={chip.id}
              type="button"
              onClick={() => {
                setRoleFilter(chip.id);
                setPageInfo((p) => ({ ...p, page: 0 }));
              }}
              className={`nl-users-chip ${roleFilter === chip.id ? 'nl-users-chip-active' : ''}`}
            >
              {chip.label}
            </button>
          ))}
        </div>
      </div>

      {/* Error State */}
      {errorMessage && (
        <div className="nl-users-state-box nl-users-state-error" role="alert">
          <h2 className="nl-users-state-title">Không thể tải dữ liệu người dùng</h2>
          <p className="nl-users-state-desc">{errorMessage}</p>
          <button type="button" onClick={() => fetchUsers(pageInfo.page)} className="nl-users-cta-btn">
            Thử lại
          </button>
        </div>
      )}

      {/* Loading / Empty */}
      {!errorMessage && isLoading && (
        <div className="nl-users-state-box">
          <p className="nl-users-state-desc">Đang tải danh sách người dùng...</p>
        </div>
      )}

      {!errorMessage && !isLoading && users.length === 0 && (
        <div className="nl-users-state-box">
          <h2 className="nl-users-state-title">Không có người dùng phù hợp</h2>
          <p className="nl-users-state-desc">
            Thử thay đổi từ khóa tìm kiếm hoặc xóa bớt bộ lọc vai trò, trạng thái.
          </p>
        </div>
      )}

      {/* Desktop Data Table */}
      {!errorMessage && !isLoading && users.length > 0 && (
        <>
          <div className="nl-users-table-wrap">
            <table className="nl-users-table">
              <thead>
                <tr>
                  <th className="nl-users-th">Người dùng</th>
                  <th className="nl-users-th">Email</th>
                  <th className="nl-users-th">Vai trò</th>
                  <th className="nl-users-th">Thể trạng &amp; Mục tiêu</th>
                  <th className="nl-users-th">Bệnh lý / Dị ứng</th>
                  <th className="nl-users-th">Trạng thái</th>
                  <th className="nl-users-th">Thao tác</th>
                </tr>
              </thead>
              <tbody>
                {users.map((user) => {
                  const conditions = splitClinicalTags(user.healthConditions);
                  const allergies = splitClinicalTags(user.allergies);
                  return (
                    <tr key={user.id} className="nl-users-row">
                      <td className="nl-users-td">
                        <div className="nl-user-identity">
                          <div className={`nl-user-avatar ${!user.isActive ? 'nl-user-avatar-locked' : ''}`}>
                            {getInitials(user.fullName, user.username)}
                          </div>
                          <div className="nl-user-name-col">
                            <span className="nl-user-fullname">{user.fullName || user.username}</span>
                            <span className="nl-user-handle">@{user.username}</span>
                          </div>
                        </div>
                      </td>
                      <td className="nl-users-td">{user.email}</td>
                      <td className="nl-users-td">
                        <span className={getRoleBadgeClass(user.role)}>
                          {ROLE_LABELS[user.role] || user.role}
                        </span>
                      </td>
                      <td className="nl-users-td">
                        <div className="nl-users-metrics-cell">
                          <span>BMI {user.bmi ?? '—'} · {user.dailyCalorieGoal ?? 2000} kcal/ngày</span>
                          <span className="nl-users-goal-text">
                            {GOAL_LABELS[user.fitnessGoal] || user.fitnessGoal || 'Duy trì'}
                          </span>
                        </div>
                      </td>
                      <td className="nl-users-td">
                        <div className="nl-clinical-tags">
                          {conditions.slice(0, 2).map((c) => (
                            <span key={`c-${c}`} className="nl-clinical-tag">{c}</span>
                          ))}
                          {allergies.slice(0, 2).map((a) => (
                            <span key={`a-${a}`} className="nl-allergy-tag">Dị ứng: {a}</span>
                          ))}
                          {conditions.length === 0 && allergies.length === 0 && (
                            <span className="nl-clinical-none">Không ghi nhận</span>
                          )}
                        </div>
                      </td>
                      <td className="nl-users-td">
                        <span className={user.isActive ? 'nl-status-pill-active' : 'nl-status-pill-locked'}>
                          {user.isActive ? 'Hoạt động' : 'Đã khóa'}
                        </span>
                      </td>
                      <td className="nl-users-td">
                        <div className="nl-users-actions">
                          <button
                            type="button"
                            onClick={() => handleOpenDetail(user)}
                            className="nl-btn-detail"
                          >
                            Chi tiết
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {/* Mobile Stacked Cards */}
          <div className="nl-users-mobile-list">
            {users.map((user) => (
              <article key={user.id} className="nl-user-mobile-card">
                <div className="nl-user-mobile-top">
                  <div className="nl-user-identity">
                    <div className={`nl-user-avatar ${!user.isActive ? 'nl-user-avatar-locked' : ''}`}>
                      {getInitials(user.fullName, user.username)}
                    </div>
                    <div className="nl-user-name-col">
                      <span className="nl-user-fullname">{user.fullName || user.username}</span>
                      <span className="nl-user-handle">@{user.username} · {user.email}</span>
                    </div>
                  </div>
                  <span className={user.isActive ? 'nl-status-pill-active' : 'nl-status-pill-locked'}>
                    {user.isActive ? 'Hoạt động' : 'Khóa'}
                  </span>
                </div>

                <div className="nl-user-mobile-metrics">
                  <div>
                    <span className="nl-user-mobile-stat-label">BMI</span>
                    <span className="nl-user-mobile-stat-val">{user.bmi ?? '—'}</span>
                  </div>
                  <div>
                    <span className="nl-user-mobile-stat-label">Mục tiêu</span>
                    <span className="nl-user-mobile-stat-val">
                      {GOAL_LABELS[user.fitnessGoal] || 'Duy trì'}
                    </span>
                  </div>
                  <div>
                    <span className="nl-user-mobile-stat-label">Calo/ngày</span>
                    <span className="nl-user-mobile-stat-val">{user.dailyCalorieGoal ?? 2000}</span>
                  </div>
                </div>

                <div className="nl-user-mobile-footer">
                  <span className={getRoleBadgeClass(user.role)}>
                    {ROLE_LABELS[user.role] || user.role}
                  </span>
                  <button
                    type="button"
                    onClick={() => handleOpenDetail(user)}
                    className="nl-btn-detail"
                  >
                    Xem hồ sơ &amp; Quản trị
                  </button>
                </div>
              </article>
            ))}
          </div>

          {/* Pagination */}
          {pageInfo.totalPages > 1 && (
            <div className="nl-pagination-bar">
              <span>
                Trang {pageInfo.page + 1} / {pageInfo.totalPages} ({pageInfo.totalElements} người dùng)
              </span>
              <div className="nl-pagination-btns">
                <button
                  type="button"
                  disabled={pageInfo.page <= 0}
                  onClick={() => setPageInfo((p) => ({ ...p, page: Math.max(0, p.page - 1) }))}
                  className="nl-page-btn"
                >
                  Trước
                </button>
                <button
                  type="button"
                  disabled={pageInfo.page + 1 >= pageInfo.totalPages}
                  onClick={() => setPageInfo((p) => ({ ...p, page: p.page + 1 }))}
                  className="nl-page-btn"
                >
                  Tiếp
                </button>
              </div>
            </div>
          )}
        </>
      )}
        </>
      )}

      {/* User Detail Slide-over Drawer */}
      {selectedUser && (
        <div
          className="nl-drawer-backdrop"
          role="dialog"
          aria-modal="true"
          aria-label={`Hồ sơ người dùng ${selectedUser.username}`}
          onClick={(e) => {
            if (e.target === e.currentTarget) handleCloseDetail();
          }}
        >
          <div className="nl-drawer-panel">
            <div className="nl-drawer-header">
              <div className="nl-user-identity">
                <div className={`nl-user-avatar ${!selectedUser.isActive ? 'nl-user-avatar-locked' : ''}`}>
                  {getInitials(selectedUser.fullName, selectedUser.username)}
                </div>
                <div className="nl-user-name-col">
                  <span className="nl-user-fullname">{selectedUser.fullName || selectedUser.username}</span>
                  <span className="nl-user-handle">
                    @{selectedUser.username} · {selectedUser.email}
                  </span>
                  <span className="nl-recent-meal-meta">
                    Tham gia: {formatDateTime(selectedUser.createdAt)}
                  </span>
                </div>
              </div>
              <button
                type="button"
                onClick={handleCloseDetail}
                className="nl-drawer-close"
                aria-label="Đóng hồ sơ người dùng"
              >
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
                  <line x1="18" y1="6" x2="6" y2="18" />
                  <line x1="6" y1="6" x2="18" y2="18" />
                </svg>
              </button>
            </div>

            {actionFeedback && (
              <div
                className={`nl-feedback-banner ${
                  actionFeedback.type === 'success' ? 'nl-feedback-success' : 'nl-feedback-error'
                }`}
                role="status"
              >
                {actionFeedback.text}
              </div>
            )}

            {/* Biometrics Section */}
            <section className="nl-drawer-section">
              <h2 className="nl-drawer-section-title">Chỉ số nhân trắc &amp; Dinh dưỡng</h2>
              <div className="nl-bio-grid">
                <div className="nl-bio-item">
                  <span className="nl-bio-label">BMI</span>
                  <span className="nl-bio-value">{getBmiLabel(selectedUser.bmi)}</span>
                </div>
                <div className="nl-bio-item">
                  <span className="nl-bio-label">Chiều cao / Cân nặng</span>
                  <span className="nl-bio-value">
                    {selectedUser.heightCm ?? '—'} cm · {selectedUser.weightKg ?? '—'} kg
                  </span>
                </div>
                <div className="nl-bio-item">
                  <span className="nl-bio-label">Mục tiêu Calo / ngày</span>
                  <span className="nl-bio-value">{selectedUser.dailyCalorieGoal ?? 2000} kcal</span>
                </div>
                <div className="nl-bio-item">
                  <span className="nl-bio-label">Mục tiêu &amp; Vận động</span>
                  <span className="nl-bio-value">
                    {GOAL_LABELS[selectedUser.fitnessGoal] || selectedUser.fitnessGoal || 'Duy trì'} ·{' '}
                    {ACTIVITY_LABELS[selectedUser.activityLevel] || selectedUser.activityLevel || 'Vừa'}
                  </span>
                </div>
              </div>
            </section>

            {/* Clinical Info Section */}
            <section className="nl-drawer-section">
              <h2 className="nl-drawer-section-title">Bệnh lý nền &amp; Dị ứng thực phẩm</h2>
              <div className="nl-clinical-tags">
                {splitClinicalTags(selectedUser.healthConditions).map((c) => (
                  <span key={`d-c-${c}`} className="nl-clinical-tag">Bệnh lý: {c}</span>
                ))}
                {splitClinicalTags(selectedUser.allergies).map((a) => (
                  <span key={`d-a-${a}`} className="nl-allergy-tag">Dị ứng: {a}</span>
                ))}
                {splitClinicalTags(selectedUser.healthConditions).length === 0 &&
                  splitClinicalTags(selectedUser.allergies).length === 0 && (
                    <span className="nl-clinical-none">Người dùng chưa khai báo bệnh lý nền hoặc dị ứng.</span>
                  )}
              </div>
            </section>

            {/* Admin Controls */}
            <section className="nl-drawer-section">
              <h2 className="nl-drawer-section-title">Quản trị quyền &amp; Trạng thái tài khoản</h2>
              <div className="nl-admin-control-box">
                <div className="nl-role-edit-row">
                  <select
                    aria-label="Chọn vai trò mới"
                    value={pendingRole}
                    disabled={isViewingSelf || isMutating}
                    onChange={(e) => setPendingRole(e.target.value)}
                    className="nl-role-select-full"
                  >
                    <option value="ROLE_USER">Người dùng</option>
                    <option value="ROLE_NUTRITIONIST">Chuyên gia dinh dưỡng</option>
                    <option value="ROLE_ADMIN">Quản trị viên</option>
                  </select>
                  <button
                    type="button"
                    disabled={isViewingSelf || isMutating || pendingRole === selectedUser.role}
                    onClick={handleRoleUpdate}
                    className="nl-btn-save-role"
                  >
                    Lưu vai trò
                  </button>
                </div>

                <button
                  type="button"
                  disabled={isViewingSelf || isMutating}
                  onClick={handleToggleStatus}
                  className={selectedUser.isActive ? 'nl-btn-lock' : 'nl-btn-unlock'}
                >
                  {selectedUser.isActive
                    ? 'Khóa tài khoản & Thu hồi phiên đăng nhập'
                    : 'Mở khóa tài khoản này'}
                </button>

                {isViewingSelf && (
                  <p className="nl-self-guard-note">
                    Để đảm bảo an toàn hệ thống, bạn không thể tự hạ quyền hoặc tự khóa tài khoản đang đăng nhập.
                  </p>
                )}
              </div>
            </section>

            {/* Active Sessions for this User */}
            <section className="nl-drawer-section">
              <h2 className="nl-drawer-section-title">Phiên đang hoạt động ({userSessions.length})</h2>
              {loadingSessions ? (
                <p className="nl-clinical-none">Đang kiểm tra thiết bị đang đăng nhập...</p>
              ) : userSessions.length === 0 ? (
                <p className="nl-clinical-none">Không có phiên đăng nhập nào đang hoạt động.</p>
              ) : (
                <div className="nl-recent-meals-list">
                  {userSessions.map((sess) => (
                    <div key={sess.sessionId} className="nl-recent-meal-item">
                      <div>
                        <div className="nl-recent-meal-name">
                          {sess.deviceName || 'Thiết bị không rõ'} · {sess.platform || 'UNKNOWN'}
                        </div>
                        <div className="nl-recent-meal-meta">
                          IP: {sess.ipAddress || '—'} · Hết hạn: {formatDateTime(sess.expiresAt)}
                        </div>
                      </div>
                      <button
                        type="button"
                        disabled={revokingDrawerSessionId === sess.sessionId}
                        onClick={() => handleRevokeUserSession(sess.sessionId)}
                        className="nl-drawer-session-revoke"
                      >
                        {revokingDrawerSessionId === sess.sessionId ? 'Đang thu hồi...' : 'Thu hồi'}
                      </button>
                    </div>
                  ))}
                </div>
              )}
              <button
                type="button"
                onClick={() => handleInspectUserLoginHistory(selectedUser.username)}
                className="nl-drawer-link-btn"
              >
                Xem toàn bộ nhật ký đăng nhập của @{selectedUser.username}
              </button>
            </section>

            {/* Recent Meal Logs */}
            <section className="nl-drawer-section">
              <h2 className="nl-drawer-section-title">Nhật ký bữa ăn gần nhất</h2>
              {loadingMeals ? (
                <p className="nl-clinical-none">Đang tải lịch sử bữa ăn...</p>
              ) : userMealLogs.length === 0 ? (
                <p className="nl-clinical-none">Chưa có bữa ăn nào được ghi nhận.</p>
              ) : (
                <div className="nl-recent-meals-list">
                  {userMealLogs.map((log) => (
                    <div key={log.id} className="nl-recent-meal-item">
                      <div>
                        <div className="nl-recent-meal-name">{log.foodName || 'Bữa ăn NutriLens'}</div>
                        <div className="nl-recent-meal-meta">
                          {log.mealType} · {log.loggedAtDisplay || formatDateTime(log.loggedAt)}
                        </div>
                      </div>
                      <span className="nl-recent-meal-kcal">{Math.round(Number(log.totalKcal || 0))} kcal</span>
                    </div>
                  ))}
                </div>
              )}
            </section>
          </div>
        </div>
      )}
    </div>
  );
};
