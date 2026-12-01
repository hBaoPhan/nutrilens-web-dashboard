import React from 'react';
import './AdminAccessGate.css';

export const AdminAccessGate = ({
  currentUser,
  onOpenLogin,
  onSwitchAccount,
  description
}) => {
  const isLoggedInNonAdmin = Boolean(currentUser && currentUser.role !== 'ROLE_ADMIN');

  return (
    <div className="nl-gate-wrapper">
      <section className="nl-gate-card" aria-label="Yêu cầu đăng nhập Quản trị viên">
        <h2 className="nl-gate-title">
          {isLoggedInNonAdmin ? 'Không có quyền Quản trị viên' : 'Yêu cầu quyền Quản trị viên'}
        </h2>
        <p className="nl-gate-description">
          {isLoggedInNonAdmin
            ? `Tài khoản "${currentUser.username}" không có quyền truy cập trang quản trị. Vui lòng đăng xuất và đăng nhập bằng tài khoản Quản trị viên để tiếp tục.`
            : (description || 'Hệ thống quản trị, danh sách tài khoản và thông tin sức khỏe người dùng được bảo vệ nghiêm ngặt. Vui lòng đăng nhập bằng tài khoản Quản trị viên để tiếp tục.')}
        </p>

        {isLoggedInNonAdmin ? (
          <button
            type="button"
            onClick={onSwitchAccount || onOpenLogin}
            className="nl-gate-btn"
          >
            Đăng nhập tài khoản Quản trị viên
          </button>
        ) : (
          <button
            type="button"
            onClick={onOpenLogin}
            className="nl-gate-btn"
          >
            Đăng nhập Quản trị viên
          </button>
        )}
      </section>
    </div>
  );
};
