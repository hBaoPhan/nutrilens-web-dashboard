import React, { useState, useEffect, useCallback, useMemo, useId } from 'react';
import DOMPurify from 'dompurify';
import { mealLogApi } from '../services/api';
import './MealLogDashboard.css';

const ScannerIcon = () => (
  <svg
    width="14"
    height="14"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="2"
    strokeLinecap="round"
    strokeLinejoin="round"
    aria-hidden="true"
  >
    <path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2" />
    <circle cx="12" cy="7" r="4" />
  </svg>
);

const getScannerInfo = (meal) => {
  const fullName = (meal?.userFullName || '').trim();
  const username = (meal?.username || '').trim();
  if (fullName && username && fullName.toLowerCase() !== username.toLowerCase()) {
    return { primary: fullName, handle: `@${username}` };
  }
  if (fullName) {
    return { primary: fullName, handle: '' };
  }
  if (username) {
    return { primary: `@${username}`, handle: '' };
  }
  return { primary: 'Người dùng ẩn danh', handle: '' };
};

export const MealLogDashboard = ({ initialData = [], userId }) => {
  const [mealLogs, setMealLogs] = useState(initialData);
  const [selectedMeal, setSelectedMeal] = useState(initialData[0] || null);
  const [portionRatio, setPortionRatio] = useState(1.0);
  const [searchTerm, setSearchTerm] = useState('');
  const [isMutating, setIsMutating] = useState(false);
  const [actionMessage, setActionMessage] = useState('');
  const sliderInputId = useId();

  // Sync state if initialData is fetched asynchronously from backend API
  useEffect(() => {
    setMealLogs(initialData || []);
    if (initialData && initialData.length > 0) {
      setSelectedMeal((prev) => (prev ? initialData.find((m) => m.id === prev.id) || initialData[0] : initialData[0]));
    } else {
      setSelectedMeal(null);
    }
  }, [initialData]);

  const filteredMeals = useMemo(() => {
    const keyword = searchTerm.trim().toLowerCase();
    if (!keyword) return mealLogs;
    return mealLogs.filter((meal) => {
      const fullName = (meal.userFullName || '').toLowerCase();
      const username = (meal.username || '').toLowerCase();
      const foodName = (meal.foodName || '').toLowerCase();
      return fullName.includes(keyword) || username.includes(keyword) || foodName.includes(keyword);
    });
  }, [mealLogs, searchTerm]);

  const handleSelectMeal = useCallback((meal) => {
    setSelectedMeal(meal);
    setPortionRatio(1.0); // Reset portion for newly selected meal
    setActionMessage('');
  }, []);

  const handleSliderChange = (e) => {
    const ratio = parseFloat(e.target.value);
    setPortionRatio(ratio);
  };

  const handleSavePortion = async () => {
    if (!selectedMeal || isMutating || Math.abs(portionRatio - 1.0) < 0.01) return;
    setIsMutating(true);
    setActionMessage('');
    try {
      const updated = await mealLogApi.updateMealLog(selectedMeal.id, {
        portionScale: Number(portionRatio.toFixed(2))
      });
      setMealLogs((prev) => prev.map((m) => (m.id === updated.id ? updated : m)));
      setSelectedMeal(updated);
      setPortionRatio(1.0);
      setActionMessage('Đã cập nhật khẩu phần thành công!');
    } catch (err) {
      setActionMessage(err.message || 'Không thể cập nhật nhật ký bữa ăn');
    } finally {
      setIsMutating(false);
    }
  };

  const handleDeleteMeal = async () => {
    if (!selectedMeal || isMutating) return;
    if (!window.confirm('Bạn có chắc muốn xóa nhật ký bữa ăn này không?')) return;
    setIsMutating(true);
    setActionMessage('');
    try {
      const deletedId = selectedMeal.id;
      await mealLogApi.deleteMealLog(deletedId);
      setMealLogs((prev) => {
        const remaining = prev.filter((m) => m.id !== deletedId);
        setSelectedMeal(remaining[0] || null);
        return remaining;
      });
      setPortionRatio(1.0);
    } catch (err) {
      setActionMessage(err.message || 'Không thể xóa nhật ký bữa ăn');
    } finally {
      setIsMutating(false);
    }
  };

  const getSanitizedNotes = (dirtyHtml) => {
    return {
      __html: DOMPurify.sanitize(dirtyHtml || '', {
        ALLOWED_TAGS: ['b', 'i', 'em', 'strong', 'p', 'span'],
        ALLOWED_ATTR: ['class']
      })
    };
  };

  const selectedScanner = selectedMeal ? getScannerInfo(selectedMeal) : null;

  return (
    <div className="nl-dashboard-container">
      <header className="nl-header">
        <h1 className="nl-title">AR NutriLens - Bảng Nhật Ký Dinh Dưỡng 3D</h1>
        <span className="nl-status-pill">Hệ thống MySQL 8.0 Sẵn sàng</span>
      </header>

      <div className="nl-main-grid">
        {/* Cột trái: Danh sách các bữa ăn đã quét AR */}
        <section className="nl-meal-list-section">
          <h2 className="nl-section-title">Lịch sử quét AR</h2>
          <input
            type="search"
            aria-label="Lọc lịch sử quét theo người dùng hoặc món ăn"
            placeholder="Lọc theo người quét hoặc tên món..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="nl-meal-filter-input"
          />
          <div className="nl-cards-scroll">
            {filteredMeals.length === 0 ? (
              <p className="nl-empty-state">Chưa có bữa ăn nào được ghi nhận</p>
            ) : (
              filteredMeals.map((meal) => {
                const leadItem = Array.isArray(meal.items) && meal.items.length > 0 ? meal.items[0] : null;
                const leadEmoji = leadItem?.emoji || '🥗';
                const leadBg = leadItem?.iconBgColor || '#FFEFE6';
                const scanner = getScannerInfo(meal);
                return (
                  <button
                    type="button"
                    key={meal.id}
                    onClick={() => handleSelectMeal(meal)}
                    className={`nl-meal-item-btn ${selectedMeal?.id === meal.id ? 'nl-meal-item-active' : ''}`}
                  >
                    <div className="nl-meal-item-header">
                      <div className="nl-meal-header-left">
                        <span
                          className="nl-meal-emoji-badge"
                          style={{ backgroundColor: leadBg }}
                          aria-hidden="true"
                        >
                          {leadEmoji}
                        </span>
                        <span className="nl-meal-type-tag">{meal.mealType}</span>
                      </div>
                      <span className="nl-meal-time">{meal.loggedAtDisplay || meal.loggedAt}</span>
                    </div>
                    <div className="nl-meal-scanner-row" data-testid={`scanner-${meal.id}`}>
                      <ScannerIcon />
                      <span className="nl-meal-scanner-name">{scanner.primary}</span>
                      {scanner.handle && <span className="nl-meal-scanner-handle">{scanner.handle}</span>}
                    </div>
                    <div className="nl-meal-item-summary">
                      <span data-testid={`kcal-${meal.id}`}>{meal.totalKcal} kcal</span>
                      <span>{meal.totalWeightG}g</span>
                    </div>
                  </button>
                );
              })
            )}
          </div>
        </section>

        {/* Cột phải: Chi tiết bóc tách thành phần & mô phỏng vận động */}
        {selectedMeal && (
          <section className="nl-detail-section">
            <div className="nl-detail-card">
              <div className="nl-detail-header">
                <div>
                  <h3 className="nl-detail-title">{selectedMeal.foodName || 'Chi tiết bữa ăn'}</h3>
                  <p className="nl-detail-subtitle">Tính toán thể tích từ AR Depth Map &amp; Khối lượng riêng</p>
                  {selectedScanner && (
                    <div className="nl-detail-scanner-pill" data-testid="detail-scanner-badge">
                      <ScannerIcon />
                      <span>
                        Người quét: <strong>{selectedScanner.primary}</strong>
                        {selectedScanner.handle ? ` (${selectedScanner.handle})` : ''}
                      </span>
                    </div>
                  )}
                </div>
                <div className="nl-burn-badge" data-testid="burn-badge">
                  🏃 {Math.round((selectedMeal.totalKcal * portionRatio) / 10)} phút chạy bộ
                </div>
              </div>

              {Array.isArray(selectedMeal.items) && selectedMeal.items.length > 0 && (
                <div className="nl-detail-items-list">
                  {selectedMeal.items.map((item, idx) => (
                    <div key={item.id || `${item.foodCode}-${idx}`} className="nl-detail-item-chip">
                      <span
                        className="nl-meal-emoji-badge"
                        style={{ backgroundColor: item.iconBgColor || '#FFEFE6' }}
                        aria-hidden="true"
                      >
                        {item.emoji || '🥗'}
                      </span>
                      <strong>{item.foodName}</strong>
                      <span className="nl-detail-item-meta">
                        {Math.round((item.calculatedKcal || 0) * portionRatio)} kcal • {Math.round((item.estimatedWeightG || 0) * portionRatio)}g
                      </span>
                    </div>
                  ))}
                </div>
              )}

              {/* Tương tác mô phỏng giảm khẩu phần */}
              <div className="nl-portion-controller">
                <div className="nl-slider-header">
                  <label htmlFor={sliderInputId} className="nl-slider-text">
                    Khẩu phần kiểm soát: <strong>{Math.round(portionRatio * 100)}%</strong>
                  </label>
                  <span className="nl-slider-kcal" data-testid="adjusted-kcal">
                    {(selectedMeal.totalKcal * portionRatio).toFixed(1)} kcal
                  </span>
                </div>
                <input
                  id={sliderInputId}
                  data-testid="portion-slider"
                  type="range"
                  min="0.10"
                  max="1.00"
                  step="0.05"
                  value={portionRatio}
                  onChange={handleSliderChange}
                  className="nl-range-input"
                />
                <div className="nl-meal-actions">
                  <button
                    type="button"
                    className="nl-btn-save-portion"
                    onClick={handleSavePortion}
                    disabled={isMutating || Math.abs(portionRatio - 1.0) < 0.01}
                  >
                    Lưu khẩu phần mới
                  </button>
                  <button
                    type="button"
                    className="nl-btn-delete-meal"
                    onClick={handleDeleteMeal}
                    disabled={isMutating}
                  >
                    Xóa nhật ký
                  </button>
                </div>
                {actionMessage && <p className="nl-action-feedback">{actionMessage}</p>}
              </div>

              {/* Ghi chú từ người dùng - Bảo vệ XSS nghiêm ngặt bằng DOMPurify */}
              {selectedMeal.userNotes && (
                <div className="nl-user-notes-box">
                  <span className="nl-notes-label">Ghi chú người dùng:</span>
                  <div
                    data-testid="user-notes-display"
                    className="nl-notes-content"
                    dangerouslySetInnerHTML={getSanitizedNotes(selectedMeal.userNotes)}
                  />
                </div>
              )}
            </div>
          </section>
        )}
      </div>
    </div>
  );
};
