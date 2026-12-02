import React from 'react';
import './AdminLayout.css';

export const NAV_TABS = {
  OVERVIEW: 'OVERVIEW',
  USERS: 'USERS',
  FOODS: 'FOODS',
  MEAL_LOGS: 'MEAL_LOGS',
  TIPS: 'TIPS'
};

const NavIcon = ({ name }) => {
  const props = {
    width: 18,
    height: 18,
    viewBox: '0 0 24 24',
    fill: 'none',
    stroke: 'currentColor',
    strokeWidth: 1.9,
    strokeLinecap: 'round',
    strokeLinejoin: 'round',
    'aria-hidden': 'true'
  };

  switch (name) {
    case NAV_TABS.OVERVIEW:
      return (
        <svg {...props}>
          <rect x="3" y="3" width="7" height="9" rx="1.5" />
          <rect x="14" y="3" width="7" height="5" rx="1.5" />
          <rect x="14" y="12" width="7" height="9" rx="1.5" />
          <rect x="3" y="16" width="7" height="5" rx="1.5" />
        </svg>
      );
    case NAV_TABS.USERS:
      return (
        <svg {...props}>
          <path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" />
          <circle cx="9" cy="7" r="4" />
          <path d="M22 21v-2a4 4 0 0 0-3-3.87" />
          <path d="M16 3.13a4 4 0 0 1 0 7.75" />
        </svg>
      );
    case NAV_TABS.FOODS:
      return (
        <svg {...props}>
          <path d="M3 2v7c0 1.1.9 2 2 2h4a2 2 0 0 0 2-2V2" />
          <path d="M7 2v20" />
          <path d="M21 15V2v0a5 5 0 0 0-5 5v6c0 1.1.9 2 2 2h3Zm0 0v7" />
        </svg>
      );
    case NAV_TABS.MEAL_LOGS:
      return (
        <svg {...props}>
          <path d="M23 19a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4l2-3h6l2 3h4a2 2 0 0 1 2 2z" />
          <circle cx="12" cy="13" r="4" />
        </svg>
      );
    case NAV_TABS.TIPS:
    default:
      return (
        <svg {...props}>
          <path d="M9 18h6" />
          <path d="M10 22h4" />
          <path d="M12 2a7 7 0 0 0-4 12.7V17h8v-2.3A7 7 0 0 0 12 2z" />
        </svg>
      );
  }
};

const NAV_ITEMS = [
  { id: NAV_TABS.OVERVIEW, label: 'Tổng quan', mobileLabel: 'Tổng quan' },
  { id: NAV_TABS.USERS, label: 'Người dùng', mobileLabel: 'Người dùng' },
  { id: NAV_TABS.FOODS, label: 'CSDL Món ăn', mobileLabel: 'Món ăn' },
  { id: NAV_TABS.MEAL_LOGS, label: 'Nhật ký bữa ăn', mobileLabel: 'Nhật ký' },
  { id: NAV_TABS.TIPS, label: 'Lời khuyên', mobileLabel: 'Lời khuyên' }
];

export const AdminLayout = ({
  activeTab,
  onTabChange,
  currentUser,
  isAdmin = true,
  onOpenLogin,
  onLogout,
  children
}) => {
  return (
    <div className="nl-layout-container">
      {/* Sticky Responsive Header */}
      <header className="nl-topbar">
        <div className="nl-topbar-inner">
          <div className="nl-brand-section">
            <img
              src="/favicon.png"
              alt="NutriLens"
              width={38}
              height={38}
              className="nl-brand-logo-img"
            />
            <div className="nl-brand-text">
              <span className="nl-brand-title">NutriLens Admin</span>
              <span className="nl-brand-badge">Operations &amp; Nutrition Control Center</span>
            </div>
          </div>

          {/* Desktop Navigation Tabs (visible only to authenticated Admins) */}
          {isAdmin && (
            <nav className="nl-desktop-nav" aria-label="Điều hướng chính">
              {NAV_ITEMS.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => onTabChange(item.id)}
                  className={`nl-nav-tab ${activeTab === item.id ? 'nl-nav-tab-active' : ''}`}
                  aria-current={activeTab === item.id ? 'page' : undefined}
                >
                  <NavIcon name={item.id} />
                  <span>{item.label}</span>
                </button>
              ))}
            </nav>
          )}

          {/* Controls & Auth State */}
          <div className="nl-controls-section">
            <span className="nl-status-indicator">
              <span className="nl-status-dot" />
              <span>Microservices</span>
            </span>

            {currentUser ? (
              <button
                type="button"
                onClick={onLogout}
                className="nl-auth-btn nl-logout-btn"
                title={`Đăng xuất (${currentUser.username})`}
              >
                {currentUser.username} (Thoát)
              </button>
            ) : (
              <button
                type="button"
                onClick={onOpenLogin}
                className="nl-auth-btn"
              >
                Đăng nhập Admin
              </button>
            )}
          </div>
        </div>
      </header>

      {/* Main Content Area */}
      <main className="nl-main-content">
        {children}
      </main>

      {/* Mobile-First Bottom Navigation Bar (visible only to authenticated Admins) */}
      {isAdmin && (
        <nav className="nl-mobile-bottom-nav" aria-label="Điều hướng di động">
          {NAV_ITEMS.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => onTabChange(item.id)}
              className={`nl-mobile-nav-item ${activeTab === item.id ? 'nl-mobile-nav-item-active' : ''}`}
              aria-current={activeTab === item.id ? 'page' : undefined}
            >
              <span className="nl-mobile-nav-icon">
                <NavIcon name={item.id} />
              </span>
              <span>{item.mobileLabel}</span>
            </button>
          ))}
        </nav>
      )}
    </div>
  );
};
