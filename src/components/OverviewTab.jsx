import React, { useMemo } from 'react';
import './OverviewTab.css';
import { NAV_TABS } from './AdminLayout';

const MEAL_TYPE_LABELS = {
  BREAKFAST: 'Bữa sáng',
  LUNCH: 'Bữa trưa',
  DINNER: 'Bữa tối'
};

const GOAL_LABELS = {
  LOSE_WEIGHT: 'Giảm cân',
  MAINTAIN: 'Duy trì',
  GAIN_WEIGHT: 'Tăng cân'
};

const shortDateLabel = (isoDate) => {
  if (!isoDate || isoDate.length < 10) return isoDate || '';
  return `${isoDate.slice(8, 10)}/${isoDate.slice(5, 7)}`;
};

const getServiceBadgeClass = (status) => {
  const normalized = (status || '').toUpperCase();
  if (normalized === 'OFFLINE' || normalized === 'DOWN') {
    return 'nl-service-badge nl-service-badge-offline';
  }
  if (normalized === 'DEGRADED') {
    return 'nl-service-badge nl-service-badge-degraded';
  }
  return 'nl-service-badge';
};

const ActivityTrendChart = ({ points = [] }) => {
  if (!points || points.length === 0) {
    return (
      <div className="nl-chart-empty">
        Chưa có dữ liệu xu hướng trong khoảng thời gian đã chọn.
      </div>
    );
  }

  const width = 640;
  const height = 210;
  const padLeft = 36;
  const padRight = 18;
  const padTop = 18;
  const padBottom = 30;
  const innerW = width - padLeft - padRight;
  const innerH = height - padTop - padBottom;

  const maxValue = Math.max(
    4,
    ...points.map((p) => Math.max(Number(p.mealScans) || 0, Number(p.newUsers) || 0))
  );

  const stepX = points.length > 1 ? innerW / (points.length - 1) : 0;
  const toX = (idx) => (points.length > 1 ? padLeft + idx * stepX : padLeft + innerW / 2);
  const toY = (val) => padTop + innerH - ((Number(val) || 0) / maxValue) * innerH;

  const scanCoords = points.map((p, i) => ({ x: toX(i), y: toY(p.mealScans), val: Number(p.mealScans) || 0, date: p.date }));
  const userCoords = points.map((p, i) => ({ x: toX(i), y: toY(p.newUsers), val: Number(p.newUsers) || 0, date: p.date }));

  const scanPath = scanCoords.map((c, i) => `${i === 0 ? 'M' : 'L'} ${c.x.toFixed(1)} ${c.y.toFixed(1)}`).join(' ');
  const areaPath =
    scanCoords.length > 1
      ? `${scanPath} L ${scanCoords[scanCoords.length - 1].x.toFixed(1)} ${(padTop + innerH).toFixed(1)} L ${scanCoords[0].x.toFixed(1)} ${(padTop + innerH).toFixed(1)} Z`
      : '';
  const userPath = userCoords.map((c, i) => `${i === 0 ? 'M' : 'L'} ${c.x.toFixed(1)} ${c.y.toFixed(1)}`).join(' ');

  const yTicks = [0, Math.round(maxValue / 2), maxValue];
  const labelStride = points.length > 14 ? 5 : points.length > 8 ? 2 : 1;

  return (
    <div className="nl-trend-chart-wrap">
      <svg
        viewBox={`0 0 ${width} ${height}`}
        className="nl-trend-svg"
        role="img"
        aria-label="Biểu đồ xu hướng lượt quét bữa ăn và người dùng đăng ký mới theo ngày"
      >
        {yTicks.map((tick) => {
          const y = toY(tick);
          return (
            <g key={`yt-${tick}`}>
              <line x1={padLeft} y1={y} x2={width - padRight} y2={y} className="nl-chart-gridline" />
              <text x={padLeft - 8} y={y + 4} textAnchor="end" className="nl-chart-axis-text">
                {tick}
              </text>
            </g>
          );
        })}

        {areaPath && <path d={areaPath} fill="rgba(5, 150, 105, 0.12)" />}
        {scanPath && <path d={scanPath} fill="none" stroke="#059669" strokeWidth="2.5" strokeLinejoin="round" />}
        {userPath && (
          <path
            d={userPath}
            fill="none"
            stroke="#0284c7"
            strokeWidth="2"
            strokeDasharray="5 4"
            strokeLinejoin="round"
          />
        )}

        {scanCoords.map((c, idx) => (
          <g key={`pt-${c.date}`}>
            <circle cx={c.x} cy={c.y} r="3.5" fill="#059669">
              <title>{`${shortDateLabel(c.date)}: ${c.val} lượt quét bữa ăn`}</title>
            </circle>
            {(idx % labelStride === 0 || idx === scanCoords.length - 1) && (
              <text x={c.x} y={height - 8} textAnchor="middle" className="nl-chart-axis-text">
                {shortDateLabel(c.date)}
              </text>
            )}
          </g>
        ))}

        {userCoords.map((c) => (
          <circle key={`upt-${c.date}`} cx={c.x} cy={c.y} r="3" fill="#0284c7">
            <title>{`${shortDateLabel(c.date)}: ${c.val} người dùng mới`}</title>
          </circle>
        ))}
      </svg>
    </div>
  );
};

export const OverviewTab = ({
  foods = [],
  mealLogs = [],
  tips = [],
  systemStats = null,
  statsDays = 7,
  onStatsDaysChange,
  onNavigateTab
}) => {
  const avgKcal = useMemo(() => {
    if (systemStats?.averageKcalPerMeal != null) {
      return Math.round(Number(systemStats.averageKcalPerMeal));
    }
    if (!mealLogs.length) return 0;
    const sum = mealLogs.reduce((acc, curr) => acc + (Number(curr.totalKcal) || 0), 0);
    return Math.round(sum / mealLogs.length);
  }, [mealLogs, systemStats]);

  const totalUsersCount = systemStats?.totalUsers ?? 0;
  const activeUsersCount = systemStats?.activeUsersCount ?? totalUsersCount;
  const lockedUsersCount = systemStats?.lockedUsersCount ?? 0;
  const newUsers7d = systemStats?.newUsersLast7Days ?? 0;
  const dauCount = systemStats?.dauCount ?? 0;
  const wauCount = systemStats?.wauCount ?? 0;
  const totalFoodsCount = systemStats?.totalFoods ?? foods.length;
  const totalLogsCount = systemStats?.totalMealLogs ?? mealLogs.length;
  const todayLogsCount = systemStats?.todayMealLogs ?? 0;
  const totalTipsCount = systemStats?.totalTips ?? tips.length;
  const avgAiConfidence = systemStats?.averageAiConfidence ?? 0;
  const lowConfidenceCount = systemStats?.lowConfidenceItemsCount ?? 0;
  const waterRate = systemStats?.waterGoalCompletionRate ?? 0;
  const chatConversations = systemStats?.totalChatConversations ?? 0;
  const chatMessages = systemStats?.totalChatMessages ?? 0;

  const dailyTrend = systemStats?.dailyActivityTrend || [];
  const topFoods = systemStats?.topScannedFoods || [];
  const topFoodMax = topFoods.length > 0 ? Math.max(1, ...topFoods.map((f) => Number(f.scanCount) || 0)) : 1;

  const mealDistEntries = Object.entries(systemStats?.mealTypeDistribution || {})
    .filter(([key, val]) => key !== 'SNACK' || Number(val) > 0);
  const mealDistTotal = Math.max(1, mealDistEntries.reduce((acc, [, v]) => acc + (Number(v) || 0), 0));

  const goalDistEntries = Object.entries(systemStats?.fitnessGoalDistribution || {})
    .filter(([key, val]) => key !== 'GAIN_MUSCLE' || Number(val) > 0);
  const goalDistTotal = Math.max(1, goalDistEntries.reduce((acc, [, v]) => acc + (Number(v) || 0), 0));

  const macro = systemStats?.macroAverageBreakdown || { proteinG: 0, carbG: 0, fatG: 0 };
  const macroTotal = Math.max(
    1,
    (Number(macro.proteinG) || 0) + (Number(macro.carbG) || 0) + (Number(macro.fatG) || 0)
  );
  const proteinPct = Math.round(((Number(macro.proteinG) || 0) / macroTotal) * 100);
  const carbPct = Math.round(((Number(macro.carbG) || 0) / macroTotal) * 100);
  const fatPct = Math.max(0, 100 - proteinPct - carbPct);

  const topConditions = systemStats?.topHealthConditions || [];
  const topAllergies = systemStats?.topAllergies || [];
  const healthMap = systemStats?.serviceHealth || {};

  const servicesList = [
    { name: 'API Gateway (Spring Cloud)', port: 'Port 8080 · JWT & Redis Rate Limit', status: healthMap.apiGateway || systemStats?.springBootStatus || 'UP' },
    { name: 'Auth Service (Tài khoản & Xác thực)', port: 'Port 8081 · nutrilens-auth-db', status: healthMap.authService || systemStats?.springBootStatus || 'UP' },
    { name: 'Nutrition Service (Foods & Tips)', port: 'Port 8082 · nutrilens-nutrition-db', status: healthMap.nutritionService || systemStats?.springBootStatus || 'UP' },
    { name: 'Meal Service (Nhật ký & Thống kê)', port: 'Port 8083 · nutrilens-meal-db', status: healthMap.mealService || systemStats?.springBootStatus || 'UP' },
    { name: 'FastAPI YOLOv8-seg & RAG AI', port: 'Port 8000 · Vision & Clinical Chatbot', status: healthMap.aiService || systemStats?.aiServiceStatus || 'UP' },
    { name: 'MySQL 8.0 Cluster & Redis', port: 'Ports 3308-3310 · utf8mb4_unicode_ci', status: healthMap.database || systemStats?.databaseStatus || 'UP' }
  ];

  return (
    <div className="nl-overview-container">
      <div className="nl-overview-header-row">
        <div>
          <h1 className="nl-overview-heading">Tổng Quan &amp; Thống Kê NutriLens</h1>
          <p className="nl-overview-subheading">
            Theo dõi tăng trưởng người dùng, chất lượng nhận diện món ăn, hành vi dinh dưỡng và sức khỏe hệ thống
          </p>
        </div>

        {onStatsDaysChange && (
          <div className="nl-overview-controls">
            <div className="nl-range-group" role="group" aria-label="Khoảng thời gian thống kê">
              {[7, 30].map((d) => (
                <button
                  key={d}
                  type="button"
                  onClick={() => onStatsDaysChange(d)}
                  className={`nl-range-btn ${statsDays === d ? 'nl-range-btn-active' : ''}`}
                >
                  {d} ngày
                </button>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* 6 Executive KPI Cards */}
      <section className="nl-kpi-grid" aria-label="Chỉ số tổng quan">
        <button
          type="button"
          onClick={() => onNavigateTab(NAV_TABS.USERS)}
          className="nl-kpi-card nl-kpi-card-interactive"
        >
          <div className="nl-kpi-top">
            <span className="nl-kpi-label">Tổng người dùng</span>
            <span className="nl-kpi-icon-badge" aria-hidden="true">
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" />
                <circle cx="9" cy="7" r="4" />
                <path d="M22 21v-2a4 4 0 0 0-3-3.87" />
              </svg>
            </span>
          </div>
          <div className="nl-kpi-value" data-testid="kpi-total-users">{totalUsersCount}</div>
          <div className="nl-kpi-footer">
            {activeUsersCount} hoạt động · {lockedUsersCount} khóa · +{newUsers7d} tuần này
          </div>
        </button>

        <div className="nl-kpi-card">
          <div className="nl-kpi-top">
            <span className="nl-kpi-label">Hoạt động (DAU / WAU)</span>
            <span className="nl-kpi-icon-badge nl-kpi-icon-sky" aria-hidden="true">
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <polyline points="22 12 18 12 15 21 9 3 6 12 2 12" />
              </svg>
            </span>
          </div>
          <div className="nl-kpi-value">{dauCount} / {wauCount}</div>
          <div className="nl-kpi-footer-muted">
            Đạt mục tiêu uống nước hôm nay: {waterRate}%
          </div>
        </div>

        <button
          type="button"
          onClick={() => onNavigateTab(NAV_TABS.MEAL_LOGS)}
          className="nl-kpi-card nl-kpi-card-interactive"
        >
          <div className="nl-kpi-top">
            <span className="nl-kpi-label">Lượt quét bữa ăn</span>
            <span className="nl-kpi-icon-badge" aria-hidden="true">
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <path d="M23 19a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4l2-3h6l2 3h4a2 2 0 0 1 2 2z" />
                <circle cx="12" cy="13" r="4" />
              </svg>
            </span>
          </div>
          <div className="nl-kpi-value">{totalLogsCount}</div>
          <div className="nl-kpi-footer">+{todayLogsCount} lượt quét hôm nay</div>
        </button>

        <div className="nl-kpi-card">
          <div className="nl-kpi-top">
            <span className="nl-kpi-label">Calo TB / Bữa</span>
            <span className="nl-kpi-icon-badge nl-kpi-icon-amber" aria-hidden="true">
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <path d="M12 2c1 4 5 6 5 11a5 5 0 0 1-10 0c0-3 2-6 5-11z" />
              </svg>
            </span>
          </div>
          <div className="nl-kpi-value" data-testid="kpi-avg-kcal">{avgKcal}</div>
          <div className="nl-kpi-footer-muted">
            kcal · Đạm {macro.proteinG}g · Carb {macro.carbG}g · Béo {macro.fatG}g
          </div>
        </div>

        <div className="nl-kpi-card">
          <div className="nl-kpi-top">
            <span className="nl-kpi-label">Độ tin cậy AI YOLOv8</span>
            <span className="nl-kpi-icon-badge nl-kpi-icon-sky" aria-hidden="true">
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <circle cx="12" cy="12" r="9" />
                <path d="M9 12l2 2 4-4" />
              </svg>
            </span>
          </div>
          <div className="nl-kpi-value">{avgAiConfidence}%</div>
          <div className={lowConfidenceCount > 0 ? 'nl-kpi-footer-warn' : 'nl-kpi-footer'}>
            {lowConfidenceCount > 0
              ? `${lowConfidenceCount} món độ tin cậy thấp (<70%)`
              : 'Ổn định — không có cảnh báo thấp'}
          </div>
        </div>

        <button
          type="button"
          onClick={() => onNavigateTab(NAV_TABS.FOODS)}
          className="nl-kpi-card nl-kpi-card-interactive"
        >
          <div className="nl-kpi-top">
            <span className="nl-kpi-label">CSDL &amp; AI Chatbot</span>
            <span className="nl-kpi-icon-badge" aria-hidden="true">
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <ellipse cx="12" cy="5" rx="9" ry="3" />
                <path d="M3 5v14c0 1.66 4 3 9 3s9-1.34 9-3V5" />
                <path d="M3 12c0 1.66 4 3 9 3s9-1.34 9-3" />
              </svg>
            </span>
          </div>
          <div className="nl-kpi-value">{totalFoodsCount} món</div>
          <div className="nl-kpi-footer-muted">
            {totalTipsCount} tips · {chatConversations} phiên chat ({chatMessages} tin)
          </div>
        </button>
      </section>

      {/* Primary Charts Row: Trend + Top Scanned Foods */}
      <section className="nl-analytics-grid">
        <div className="nl-panel-card">
          <div className="nl-panel-header">
            <h2 className="nl-card-title">Xu hướng hoạt động ({statsDays} ngày gần nhất)</h2>
            <div className="nl-chart-legend">
              <span className="nl-legend-item">
                <span className="nl-legend-line-emerald" />
                <span>Lượt quét bữa ăn</span>
              </span>
              <span className="nl-legend-item">
                <span className="nl-legend-line-sky" />
                <span>Người dùng mới</span>
              </span>
            </div>
          </div>
          <ActivityTrendChart points={dailyTrend} />
        </div>

        <div className="nl-panel-card">
          <div className="nl-panel-header">
            <h2 className="nl-card-title">Top món ăn được quét nhiều nhất</h2>
          </div>
          {topFoods.length === 0 ? (
            <div className="nl-chart-empty">Chưa có dữ liệu món ăn được quét.</div>
          ) : (
            <div className="nl-bar-list">
              {topFoods.slice(0, 6).map((item) => {
                const widthPct = Math.max(8, Math.round(((Number(item.scanCount) || 0) / topFoodMax) * 100));
                return (
                  <div key={item.foodCode} className="nl-bar-row">
                    <div className="nl-bar-row-head">
                      <span className="nl-bar-name">{item.foodName}</span>
                      <span className="nl-bar-meta">
                        {item.scanCount} lượt · {Math.round(Number(item.avgKcal) || 0)} kcal
                      </span>
                    </div>
                    <div className="nl-bar-track">
                      <div className="nl-bar-fill-emerald" style={{ width: `${widthPct}%` }} />
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </section>

      {/* Distribution & Clinical Insights Row */}
      <section className="nl-analytics-two-col">
        <div className="nl-panel-card">
          <h2 className="nl-card-title">Phân bổ khung giờ bữa ăn &amp; Tỷ lệ Macro</h2>
          <div className="nl-bar-list">
            {mealDistEntries.map(([mealType, count]) => {
              const pct = Math.round(((Number(count) || 0) / mealDistTotal) * 100);
              return (
                <div key={mealType} className="nl-bar-row">
                  <div className="nl-bar-row-head">
                    <span className="nl-bar-name">{MEAL_TYPE_LABELS[mealType] || mealType}</span>
                    <span className="nl-bar-meta">{count} bữa ({pct}%)</span>
                  </div>
                  <div className="nl-bar-track">
                    <div className="nl-bar-fill-orange" style={{ width: `${pct}%` }} />
                  </div>
                </div>
              );
            })}
          </div>

          <div className="nl-macro-strip" aria-label="Tỷ lệ Macro trung bình">
            <div className="nl-macro-seg-protein" style={{ width: `${proteinPct}%` }} />
            <div className="nl-macro-seg-carb" style={{ width: `${carbPct}%` }} />
            <div className="nl-macro-seg-fat" style={{ width: `${fatPct}%` }} />
          </div>
          <div className="nl-macro-legend">
            <div className="nl-macro-cell">
              <span className="nl-macro-label">Protein ({proteinPct}%)</span>
              <span className="nl-macro-val">{macro.proteinG}g</span>
            </div>
            <div className="nl-macro-cell">
              <span className="nl-macro-label">Carb ({carbPct}%)</span>
              <span className="nl-macro-val">{macro.carbG}g</span>
            </div>
            <div className="nl-macro-cell">
              <span className="nl-macro-label">Fat ({fatPct}%)</span>
              <span className="nl-macro-val">{macro.fatG}g</span>
            </div>
          </div>
        </div>

        <div className="nl-panel-card">
          <h2 className="nl-card-title">Mục tiêu thể hình &amp; Hồ sơ lâm sàng</h2>
          <div className="nl-bar-list">
            {goalDistEntries.length === 0 ? (
              <div className="nl-chart-empty">Đăng nhập Admin để xem phân bổ mục tiêu người dùng.</div>
            ) : (
              goalDistEntries.map(([goal, count]) => {
                const pct = Math.round(((Number(count) || 0) / goalDistTotal) * 100);
                return (
                  <div key={goal} className="nl-bar-row">
                    <div className="nl-bar-row-head">
                      <span className="nl-bar-name">{GOAL_LABELS[goal] || goal}</span>
                      <span className="nl-bar-meta">{count} người ({pct}%)</span>
                    </div>
                    <div className="nl-bar-track">
                      <div className="nl-bar-fill-sky" style={{ width: `${pct}%` }} />
                    </div>
                  </div>
                );
              })
            )}
          </div>

          <div className="nl-insight-columns">
            <div>
              <h3 className="nl-insight-subhead">Bệnh lý nền phổ biến</h3>
              <div className="nl-insight-list">
                {topConditions.length === 0 ? (
                  <span className="nl-kpi-footer-muted">Chưa ghi nhận</span>
                ) : (
                  topConditions.map((item) => (
                    <span key={`hc-${item.label}`} className="nl-insight-pill-condition">
                      {item.label} ({item.count})
                    </span>
                  ))
                )}
              </div>
            </div>
            <div>
              <h3 className="nl-insight-subhead">Dị ứng thực phẩm phổ biến</h3>
              <div className="nl-insight-list">
                {topAllergies.length === 0 ? (
                  <span className="nl-kpi-footer-muted">Chưa ghi nhận</span>
                ) : (
                  topAllergies.map((item) => (
                    <span key={`al-${item.label}`} className="nl-insight-pill-allergy">
                      {item.label} ({item.count})
                    </span>
                  ))
                )}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Microservices Health Telemetry */}
      <section className="nl-panel-card">
        <h2 className="nl-card-title">Trạng thái Microservices &amp; Hạ tầng Backend</h2>
        <div className="nl-services-grid">
          {servicesList.map((svc) => (
            <div key={svc.name} className="nl-service-item">
              <div className="nl-service-info">
                <span className="nl-service-name">{svc.name}</span>
                <span className="nl-service-port">{svc.port}</span>
              </div>
              <span className={getServiceBadgeClass(svc.status)}>{svc.status}</span>
            </div>
          ))}
        </div>
      </section>

      {/* Quick Actions */}
      <section>
        <div className="nl-quick-actions-grid">
          <button
            type="button"
            onClick={() => onNavigateTab(NAV_TABS.USERS)}
            className="nl-action-btn"
          >
            <span className="nl-action-title">Quản lý Người dùng</span>
            <span className="nl-action-desc">Phân quyền, khóa tài khoản &amp; xem BMI</span>
          </button>

          <button
            type="button"
            onClick={() => onNavigateTab(NAV_TABS.FOODS)}
            className="nl-action-btn"
          >
            <span className="nl-action-title">Tra cứu CSDL Món ăn</span>
            <span className="nl-action-desc">Hiệu chỉnh khối lượng riêng ρ, Calo, Macro</span>
          </button>

          <button
            type="button"
            onClick={() => onNavigateTab(NAV_TABS.MEAL_LOGS)}
            className="nl-action-btn"
          >
            <span className="nl-action-title">Nhật ký bữa ăn</span>
            <span className="nl-action-desc">Hậu kiểm bóc tách thể tích &amp; khẩu phần</span>
          </button>

          <button
            type="button"
            onClick={() => onNavigateTab(NAV_TABS.TIPS)}
            className="nl-action-btn"
          >
            <span className="nl-action-title">Lời khuyên Dinh dưỡng</span>
            <span className="nl-action-desc">Biên soạn nội dung tư vấn theo bệnh lý</span>
          </button>
        </div>
      </section>
    </div>
  );
};
