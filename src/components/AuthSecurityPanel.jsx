import React, { useState, useEffect, useCallback } from 'react';
import { adminApi } from '../services/api';
import './AuthSecurityPanel.css';

const EVENT_TYPE_META = {
  LOGIN_SUCCESS: { label: 'Đăng nhập thành công', cls: 'nl-event-badge nl-event-success' },
  LOGIN_FAILED: { label: 'Đăng nhập thất bại', cls: 'nl-event-badge nl-event-failed' },
  REGISTER_SUCCESS: { label: 'Đăng ký mới', cls: 'nl-event-badge nl-event-info' },
  REFRESH_SUCCESS: { label: 'Làm mới phiên', cls: 'nl-event-badge nl-event-neutral' },
  LOGOUT: { label: 'Đăng xuất', cls: 'nl-event-badge nl-event-neutral' },
  SESSION_REVOKED: { label: 'Thu hồi phiên', cls: 'nl-event-badge nl-event-warn' },
  REFRESH_REPLAY_DETECTED: { label: 'Cảnh báo tái sử dụng phiên', cls: 'nl-event-badge nl-event-danger' }
};

const EVENT_FILTER_CHIPS = [
  { id: 'ALL', label: 'Tất cả sự kiện' },
  { id: 'LOGIN_SUCCESS', label: 'Thành công' },
  { id: 'LOGIN_FAILED', label: 'Thất bại' },
  { id: 'SESSION_REVOKED', label: 'Thu hồi phiên' },
  { id: 'REFRESH_REPLAY_DETECTED', label: 'Cảnh báo bảo mật' },
  { id: 'LOGOUT', label: 'Đăng xuất' },
  { id: 'REGISTER_SUCCESS', label: 'Đăng ký mới' }
];

const formatTimestamp = (iso) => {
  if (!iso) return '—';
  const dt = new Date(iso);
  if (Number.isNaN(dt.getTime())) return String(iso);
  return dt.toLocaleString('vi-VN', {
    hour: '2-digit',
    minute: '2-digit',
    day: '2-digit',
    month: '2-digit',
    year: 'numeric'
  });
};

export const AuthSecurityPanel = ({ mode = 'SESSIONS', initialUsername = '' }) => {
  const [usernameInput, setUsernameInput] = useState(initialUsername);
  const [appliedUsername, setAppliedUsername] = useState(initialUsername);
  const [eventTypeFilter, setEventTypeFilter] = useState('ALL');

  // Sessions state
  const [sessions, setSessions] = useState([]);
  const [confirmingSessionId, setConfirmingSessionId] = useState(null);
  const [revokingId, setRevokingId] = useState(null);

  // Login history state
  const [historyItems, setHistoryItems] = useState([]);
  const [historyPage, setHistoryPage] = useState({ page: 0, totalPages: 0, totalElements: 0 });

  // Shared UI state
  const [isLoading, setIsLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');
  const [feedback, setFeedback] = useState(null);

  useEffect(() => {
    setUsernameInput(initialUsername);
    setAppliedUsername(initialUsername);
    setHistoryPage((p) => ({ ...p, page: 0 }));
  }, [initialUsername]);

  const fetchSessions = useCallback(async () => {
    setIsLoading(true);
    setErrorMessage('');
    try {
      const list = await adminApi.getActiveSessions(appliedUsername);
      setSessions(Array.isArray(list) ? list : []);
    } catch (err) {
      setErrorMessage(err.message || 'Không thể tải danh sách phiên đang hoạt động');
      setSessions([]);
    } finally {
      setIsLoading(false);
    }
  }, [appliedUsername]);

  const fetchLoginHistory = useCallback(async (targetPage = 0) => {
    setIsLoading(true);
    setErrorMessage('');
    try {
      const res = await adminApi.getLoginHistory({
        username: appliedUsername,
        eventType: eventTypeFilter,
        page: targetPage,
        size: 20
      });
      setHistoryItems(Array.isArray(res.content) ? res.content : []);
      setHistoryPage({
        page: res.number ?? res.page ?? targetPage,
        totalPages: res.totalPages ?? 0,
        totalElements: res.totalElements ?? 0
      });
    } catch (err) {
      setErrorMessage(err.message || 'Không thể tải nhật ký đăng nhập');
      setHistoryItems([]);
    } finally {
      setIsLoading(false);
    }
  }, [appliedUsername, eventTypeFilter]);

  useEffect(() => {
    setFeedback(null);
    setConfirmingSessionId(null);
    if (mode === 'SESSIONS') {
      fetchSessions();
    } else {
      fetchLoginHistory(historyPage.page);
    }
  }, [mode, fetchSessions, fetchLoginHistory, historyPage.page]);

  const handleSearchSubmit = (e) => {
    e.preventDefault();
    setAppliedUsername(usernameInput.trim());
    setHistoryPage((p) => ({ ...p, page: 0 }));
  };

  const handleClearSearch = () => {
    setUsernameInput('');
    setAppliedUsername('');
    setHistoryPage((p) => ({ ...p, page: 0 }));
  };

  const handleRevokeSession = async (sessionId) => {
    setRevokingId(sessionId);
    setFeedback(null);
    try {
      await adminApi.revokeSession(sessionId);
      setSessions((prev) => prev.filter((s) => s.sessionId !== sessionId));
      setConfirmingSessionId(null);
      setFeedback({ type: 'success', text: `Đã thu hồi phiên #${sessionId} thành công.` });
    } catch (err) {
      setFeedback({ type: 'error', text: err.message || 'Thu hồi phiên thất bại.' });
    } finally {
      setRevokingId(null);
    }
  };

  return (
    <div className="nl-sec-panel">
      {/* Toolbar */}
      <div className="nl-sec-toolbar">
        <div className="nl-sec-toolbar-row">
          <form onSubmit={handleSearchSubmit} className="nl-sec-search-form">
            <input
              type="search"
              aria-label="Lọc theo tên đăng nhập"
              placeholder="Lọc chính xác theo tên đăng nhập (VD: baophan)..."
              value={usernameInput}
              onChange={(e) => setUsernameInput(e.target.value)}
              className="nl-sec-input"
            />
            <button type="submit" className="nl-sec-search-btn">
              Lọc
            </button>
            {appliedUsername && (
              <button type="button" onClick={handleClearSearch} className="nl-sec-clear-btn">
                Xóa lọc
              </button>
            )}
          </form>

          <div className="nl-sec-toolbar-right">
            <span className="nl-sec-count-badge" data-testid="security-panel-count">
              {mode === 'SESSIONS'
                ? `${sessions.length} phiên hoạt động`
                : `${historyPage.totalElements} bản ghi`}
            </span>
            <button
              type="button"
              onClick={() => (mode === 'SESSIONS' ? fetchSessions() : fetchLoginHistory(historyPage.page))}
              className="nl-users-refresh-btn"
            >
              Làm mới
            </button>
          </div>
        </div>

        {mode === 'LOGIN_HISTORY' && (
          <div className="nl-sec-chips" role="group" aria-label="Lọc theo loại sự kiện">
            {EVENT_FILTER_CHIPS.map((chip) => (
              <button
                key={chip.id}
                type="button"
                onClick={() => {
                  setEventTypeFilter(chip.id);
                  setHistoryPage((p) => ({ ...p, page: 0 }));
                }}
                className={`nl-sec-chip ${eventTypeFilter === chip.id ? 'nl-sec-chip-active' : ''}`}
              >
                {chip.label}
              </button>
            ))}
          </div>
        )}
      </div>

      {feedback && (
        <div
          className={`nl-feedback-banner ${
            feedback.type === 'success' ? 'nl-feedback-success' : 'nl-feedback-error'
          }`}
          role="status"
        >
          {feedback.text}
        </div>
      )}

      {errorMessage && (
        <div className="nl-users-state-box nl-users-state-error" role="alert">
          <h2 className="nl-users-state-title">Không thể tải dữ liệu</h2>
          <p className="nl-users-state-desc">{errorMessage}</p>
        </div>
      )}

      {!errorMessage && isLoading && (
        <div className="nl-users-state-box">
          <p className="nl-users-state-desc">
            {mode === 'SESSIONS' ? 'Đang tải danh sách phiên đang hoạt động...' : 'Đang tải nhật ký đăng nhập...'}
          </p>
        </div>
      )}

      {/* MODE 1: ACTIVE SESSIONS */}
      {!errorMessage && !isLoading && mode === 'SESSIONS' && (
        sessions.length === 0 ? (
          <div className="nl-users-state-box">
            <h2 className="nl-users-state-title">Không có phiên nào đang hoạt động</h2>
            <p className="nl-users-state-desc">
              {appliedUsername
                ? `Tài khoản "${appliedUsername}" hiện không có phiên đăng nhập nào còn hiệu lực.`
                : 'Chưa ghi nhận phiên đăng nhập nào đang hoạt động trong hệ thống.'}
            </p>
          </div>
        ) : (
          <>
            <div className="nl-sec-table-wrap">
              <table className="nl-sec-table">
                <thead>
                  <tr>
                    <th className="nl-sec-th">Tài khoản</th>
                    <th className="nl-sec-th">Thiết bị &amp; Nền tảng</th>
                    <th className="nl-sec-th">Địa chỉ IP</th>
                    <th className="nl-sec-th">Đăng nhập lúc</th>
                    <th className="nl-sec-th">Hết hạn lúc</th>
                    <th className="nl-sec-th">Thao tác</th>
                  </tr>
                </thead>
                <tbody>
                  {sessions.map((s) => (
                    <tr key={s.sessionId} className="nl-sec-row">
                      <td className="nl-sec-td">
                        <strong>@{s.username}</strong>
                      </td>
                      <td className="nl-sec-td">
                        <div className="nl-device-col">
                          <span className="nl-device-name">{s.deviceName || 'Thiết bị không rõ'}</span>
                          <span>
                            <span className="nl-platform-pill">{s.platform || 'UNKNOWN'}</span>
                          </span>
                        </div>
                      </td>
                      <td className="nl-sec-td">
                        <span className="nl-ip-mono">{s.ipAddress || '—'}</span>
                      </td>
                      <td className="nl-sec-td">
                        <span className="nl-time-mono">{formatTimestamp(s.createdAt)}</span>
                      </td>
                      <td className="nl-sec-td">
                        <span className="nl-time-mono">{formatTimestamp(s.expiresAt)}</span>
                      </td>
                      <td className="nl-sec-td">
                        {confirmingSessionId === s.sessionId ? (
                          <div className="nl-revoke-group">
                            <button
                              type="button"
                              disabled={revokingId === s.sessionId}
                              onClick={() => handleRevokeSession(s.sessionId)}
                              className="nl-btn-revoke-confirm"
                            >
                              {revokingId === s.sessionId ? 'Đang thu hồi...' : 'Xác nhận'}
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmingSessionId(null)}
                              className="nl-btn-revoke-cancel"
                            >
                              Hủy
                            </button>
                          </div>
                        ) : (
                          <button
                            type="button"
                            onClick={() => setConfirmingSessionId(s.sessionId)}
                            className="nl-btn-revoke"
                          >
                            Thu hồi phiên
                          </button>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="nl-sec-mobile-list">
              {sessions.map((s) => (
                <article key={s.sessionId} className="nl-sec-card">
                  <div className="nl-sec-card-top">
                    <span className="nl-sec-card-user">@{s.username}</span>
                    <span className="nl-platform-pill">{s.platform || 'UNKNOWN'}</span>
                  </div>
                  <div className="nl-device-name">{s.deviceName || 'Thiết bị không rõ'}</div>
                  <div className="nl-sec-card-meta">
                    <div>
                      <span className="nl-sec-card-label">Địa chỉ IP</span>
                      <span className="nl-sec-card-val nl-ip-mono">{s.ipAddress || '—'}</span>
                    </div>
                    <div>
                      <span className="nl-sec-card-label">Hết hạn</span>
                      <span className="nl-sec-card-val">{formatTimestamp(s.expiresAt)}</span>
                    </div>
                  </div>
                  {confirmingSessionId === s.sessionId ? (
                    <div className="nl-revoke-group">
                      <button
                        type="button"
                        disabled={revokingId === s.sessionId}
                        onClick={() => handleRevokeSession(s.sessionId)}
                        className="nl-btn-revoke-confirm"
                      >
                        Xác nhận thu hồi
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmingSessionId(null)}
                        className="nl-btn-revoke-cancel"
                      >
                        Hủy
                      </button>
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setConfirmingSessionId(s.sessionId)}
                      className="nl-btn-revoke"
                    >
                      Thu hồi phiên #{s.sessionId}
                    </button>
                  )}
                </article>
              ))}
            </div>
          </>
        )
      )}

      {/* MODE 2: LOGIN AUDIT HISTORY */}
      {!errorMessage && !isLoading && mode === 'LOGIN_HISTORY' && (
        historyItems.length === 0 ? (
          <div className="nl-users-state-box">
            <h2 className="nl-users-state-title">Chưa có nhật ký đăng nhập phù hợp</h2>
            <p className="nl-users-state-desc">
              Thử thay đổi bộ lọc sự kiện hoặc tên tài khoản để xem lịch sử xác thực.
            </p>
          </div>
        ) : (
          <>
            <div className="nl-sec-table-wrap">
              <table className="nl-sec-table">
                <thead>
                  <tr>
                    <th className="nl-sec-th">Thời gian</th>
                    <th className="nl-sec-th">Tài khoản</th>
                    <th className="nl-sec-th">Sự kiện</th>
                    <th className="nl-sec-th">Thiết bị &amp; Nền tảng</th>
                    <th className="nl-sec-th">Địa chỉ IP</th>
                    <th className="nl-sec-th">Chi tiết / Lý do</th>
                  </tr>
                </thead>
                <tbody>
                  {historyItems.map((log) => {
                    const meta = EVENT_TYPE_META[log.eventType] || {
                      label: log.eventType || 'Sự kiện',
                      cls: 'nl-event-badge nl-event-neutral'
                    };
                    return (
                      <tr key={log.id} className="nl-sec-row">
                        <td className="nl-sec-td">
                          <span className="nl-time-mono">{formatTimestamp(log.loggedAt)}</span>
                        </td>
                        <td className="nl-sec-td">
                          <strong>@{log.username}</strong>
                        </td>
                        <td className="nl-sec-td">
                          <span className={meta.cls}>{meta.label}</span>
                        </td>
                        <td className="nl-sec-td">
                          <div className="nl-device-col">
                            <span className="nl-device-name">{log.deviceName || 'Thiết bị không rõ'}</span>
                            <span>
                              <span className="nl-platform-pill">{log.platform || 'UNKNOWN'}</span>
                            </span>
                          </div>
                        </td>
                        <td className="nl-sec-td">
                          <span className="nl-ip-mono">{log.ipAddress || '—'}</span>
                        </td>
                        <td className="nl-sec-td">
                          {log.failureReason ? (
                            <span className="nl-failure-reason">{log.failureReason}</span>
                          ) : (
                            <span className="nl-clinical-none">—</span>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            <div className="nl-sec-mobile-list">
              {historyItems.map((log) => {
                const meta = EVENT_TYPE_META[log.eventType] || {
                  label: log.eventType || 'Sự kiện',
                  cls: 'nl-event-badge nl-event-neutral'
                };
                return (
                  <article key={log.id} className="nl-sec-card">
                    <div className="nl-sec-card-top">
                      <span className="nl-sec-card-user">@{log.username}</span>
                      <span className={meta.cls}>{meta.label}</span>
                    </div>
                    <div className="nl-device-name">
                      {log.deviceName || 'Thiết bị không rõ'} · {log.platform || 'UNKNOWN'}
                    </div>
                    <div className="nl-sec-card-meta">
                      <div>
                        <span className="nl-sec-card-label">Thời gian</span>
                        <span className="nl-sec-card-val">{formatTimestamp(log.loggedAt)}</span>
                      </div>
                      <div>
                        <span className="nl-sec-card-label">Địa chỉ IP</span>
                        <span className="nl-sec-card-val nl-ip-mono">{log.ipAddress || '—'}</span>
                      </div>
                    </div>
                    {log.failureReason && (
                      <div className="nl-failure-reason">Lý do: {log.failureReason}</div>
                    )}
                  </article>
                );
              })}
            </div>

            {historyPage.totalPages > 1 && (
              <div className="nl-pagination-bar">
                <span>
                  Trang {historyPage.page + 1} / {historyPage.totalPages} ({historyPage.totalElements} bản ghi)
                </span>
                <div className="nl-pagination-btns">
                  <button
                    type="button"
                    disabled={historyPage.page <= 0}
                    onClick={() => setHistoryPage((p) => ({ ...p, page: Math.max(0, p.page - 1) }))}
                    className="nl-page-btn"
                  >
                    Trước
                  </button>
                  <button
                    type="button"
                    disabled={historyPage.page + 1 >= historyPage.totalPages}
                    onClick={() => setHistoryPage((p) => ({ ...p, page: p.page + 1 }))}
                    className="nl-page-btn"
                  >
                    Tiếp
                  </button>
                </div>
              </div>
            )}
          </>
        )
      )}
    </div>
  );
};
