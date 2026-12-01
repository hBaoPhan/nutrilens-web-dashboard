import React from 'react';
import { describe, it, expect, vi, afterEach } from 'vitest';
import { render, screen, fireEvent, waitFor, within } from '@testing-library/react';
import { OverviewTab } from '../OverviewTab';
import { FoodDatabaseTab } from '../FoodDatabaseTab';
import { NutritionTipsTab } from '../NutritionTipsTab';
import { UsersManagementTab } from '../UsersManagementTab';
import { AdminAccessGate } from '../AdminAccessGate';
import { AuthSecurityPanel } from '../AuthSecurityPanel';
import { adminApi, mealLogApi } from '../../services/api';

const mockFoods = [
  {
    id: 1,
    foodCode: 'VIET_COM_TAM',
    displayName: 'Cơm Tấm Sườn Bì Chả',
    category: 'Lunch',
    densityGPerCm3: 0.85,
    kcalPer100g: 159.0,
    proteinPer100g: 7.8,
    carbPer100g: 22.5,
    fatPer100g: 4.2,
    emoji: '🍛'
  },
  {
    id: 2,
    foodCode: 'VIET_PHO_BO',
    displayName: 'Phở Bò Tái Nạm',
    category: 'Breakfast',
    densityGPerCm3: 0.65,
    kcalPer100g: 89.0,
    proteinPer100g: 5.6,
    carbPer100g: 12.0,
    fatPer100g: 2.1,
    emoji: '🍜'
  }
];

const mockMealLogs = [
  { id: 1, totalKcal: 600.0, mealType: 'LUNCH' },
  { id: 2, totalKcal: 400.0, mealType: 'DINNER' }
];

const mockTips = [
  { id: 1, title: 'Uống nước', content: 'Uống đủ 2L nước', category: 'HYDRATION', targetGoal: 'GENERAL' }
];

const mockSystemStats = {
  totalUsers: 24,
  activeUsersCount: 22,
  lockedUsersCount: 2,
  newUsersLast7Days: 5,
  dauCount: 8,
  wauCount: 18,
  totalFoods: 40,
  totalMealLogs: 120,
  todayMealLogs: 12,
  totalTips: 10,
  averageKcalPerMeal: 500,
  averageAiConfidence: 92.4,
  lowConfidenceItemsCount: 1,
  waterGoalCompletionRate: 75.0,
  totalChatConversations: 14,
  totalChatMessages: 86,
  dailyActivityTrend: [
    { date: '2026-11-30', mealScans: 10, newUsers: 2, avgKcal: 510 },
    { date: '2026-12-01', mealScans: 12, newUsers: 3, avgKcal: 495 }
  ],
  topScannedFoods: [
    { foodCode: 'VIET_PHO_BO', foodName: 'Phở Bò Tái Nạm', scanCount: 25, avgKcal: 485, avgWeightG: 520 }
  ],
  mealTypeDistribution: { BREAKFAST: 30, LUNCH: 50, DINNER: 35, SNACK: 5 },
  fitnessGoalDistribution: { LOSE_WEIGHT: 12, MAINTAIN: 8, GAIN_MUSCLE: 4 },
  macroAverageBreakdown: { proteinG: 30, carbG: 55, fatG: 15 },
  topHealthConditions: [{ label: 'Tiểu đường', count: 4 }],
  topAllergies: [{ label: 'Hải sản', count: 3 }],
  serviceHealth: {
    apiGateway: 'UP',
    authService: 'UP',
    nutritionService: 'UP',
    mealService: 'UP',
    aiService: 'UP',
    database: 'UP'
  }
};

afterEach(() => {
  vi.restoreAllMocks();
});

describe('Admin Portal Components', () => {
  it('renders OverviewTab with KPIs, trend chart, top foods, and clinical insights', () => {
    const onDaysChange = vi.fn();
    render(
      <OverviewTab
        foods={mockFoods}
        mealLogs={mockMealLogs}
        tips={mockTips}
        systemStats={mockSystemStats}
        statsDays={7}
        onStatsDaysChange={onDaysChange}
        onNavigateTab={() => {}}
      />
    );

    expect(screen.getByTestId('kpi-total-users').textContent).toBe('24');
    expect(screen.getByTestId('kpi-avg-kcal').textContent).toBe('500');
    expect(screen.getByText('92.4%')).toBeDefined();
    expect(screen.getByText('Phở Bò Tái Nạm')).toBeDefined();
    expect(screen.getByText('Tiểu đường (4)')).toBeDefined();
    expect(screen.getByText('Hải sản (3)')).toBeDefined();
    expect(screen.getByText('API Gateway (Spring Cloud)')).toBeDefined();
    expect(screen.getByText('FastAPI YOLOv8-seg & RAG AI')).toBeDefined();

    fireEvent.click(screen.getByRole('button', { name: '30 ngày' }));
    expect(onDaysChange).toHaveBeenCalledWith(30);
  });

  it('guards UsersManagementTab behind Admin login without technical RBAC/ROLE_ADMIN copy', () => {
    const onOpenLogin = vi.fn();
    const { container } = render(<UsersManagementTab currentUser={null} onOpenLogin={onOpenLogin} />);

    expect(screen.getByText('Yêu cầu quyền Quản trị viên')).toBeDefined();
    expect(container.textContent).not.toContain('ROLE_ADMIN');
    expect(container.textContent).not.toContain('RBAC');
    fireEvent.click(screen.getByRole('button', { name: /Đăng nhập Quản trị viên/i }));
    expect(onOpenLogin).toHaveBeenCalledTimes(1);
  });

  it('renders AdminAccessGate cleanly when unauthenticated or non-admin without RBAC/ROLE_ADMIN text', () => {
    const onOpenLogin = vi.fn();
    const { container } = render(<AdminAccessGate currentUser={null} onOpenLogin={onOpenLogin} />);

    expect(screen.getByText('Yêu cầu quyền Quản trị viên')).toBeDefined();
    expect(container.textContent).not.toContain('ROLE_ADMIN');
    expect(container.textContent).not.toContain('RBAC');

    fireEvent.click(screen.getByRole('button', { name: 'Đăng nhập Quản trị viên' }));
    expect(onOpenLogin).toHaveBeenCalledTimes(1);
  });

  it('loads users for admin and opens detail drawer with clinical profile and self-guard', async () => {
    vi.spyOn(adminApi, 'getUsers').mockResolvedValue({
      content: [
        {
          id: 1,
          username: 'admin',
          email: 'admin@nutrilens.vn',
          fullName: 'Quản Trị Hệ Thống',
          role: 'ROLE_ADMIN',
          isActive: true,
          bmi: 22.1,
          heightCm: 172,
          weightKg: 65,
          dailyCalorieGoal: 2100,
          fitnessGoal: 'MAINTAIN',
          activityLevel: 'MODERATE',
          healthConditions: 'Cao huyết áp',
          allergies: 'Đậu phộng'
        }
      ],
      page: 0,
      size: 15,
      totalElements: 1,
      totalPages: 1
    });
    vi.spyOn(mealLogApi, 'getMealLogsByUsername').mockResolvedValue([
      { id: 10, foodName: 'Cơm Tấm', mealType: 'LUNCH', totalKcal: 620 }
    ]);
    vi.spyOn(adminApi, 'getActiveSessions').mockResolvedValue([
      {
        sessionId: 77,
        userId: 1,
        username: 'admin',
        ipAddress: '127.0.0.1',
        deviceName: 'Chrome on Windows',
        platform: 'WEB',
        createdAt: '2026-12-01T18:00:00',
        expiresAt: '2026-12-08T18:00:00'
      }
    ]);

    render(
      <UsersManagementTab
        currentUser={{ username: 'admin', role: 'ROLE_ADMIN' }}
        onOpenLogin={() => {}}
      />
    );

    await waitFor(() => {
      expect(screen.getAllByText('Quản Trị Hệ Thống').length).toBeGreaterThan(0);
    });

    const detailBtn = screen.getAllByRole('button', { name: /Chi tiết/i })[0];
    fireEvent.click(detailBtn);

    await waitFor(() => {
      const dialog = screen.getByRole('dialog');
      expect(within(dialog).getByText(/Bệnh lý: Cao huyết áp/i)).toBeDefined();
      expect(within(dialog).getByText(/Dị ứng: Đậu phộng/i)).toBeDefined();
      expect(within(dialog).getByText('Cơm Tấm')).toBeDefined();
    });

    const lockBtn = screen.getByRole('button', { name: /Khóa tài khoản/i });
    expect(lockBtn.disabled).toBe(true);
  });

  it('filters food database when searching food name in FoodDatabaseTab', () => {
    render(<FoodDatabaseTab foods={mockFoods} />);

    expect(screen.getAllByText('Cơm Tấm Sườn Bì Chả').length).toBeGreaterThan(0);
    expect(screen.getAllByText('Phở Bò Tái Nạm').length).toBeGreaterThan(0);

    const searchInput = screen.getByPlaceholderText('Tìm theo tên món ăn hoặc mã món...');
    fireEvent.change(searchInput, { target: { value: 'Phở' } });

    expect(screen.getAllByText('Phở Bò Tái Nạm').length).toBeGreaterThan(0);
    expect(screen.queryByText('Cơm Tấm Sườn Bì Chả')).toBeNull();
  });

  it('opens add food modal when clicking + Thêm Món Ăn Mới in FoodDatabaseTab', () => {
    render(
      <FoodDatabaseTab
        foods={mockFoods}
        onAddFood={() => {}}
        onUpdateFood={() => {}}
        onDeleteFood={() => {}}
      />
    );

    const addBtn = screen.getByRole('button', { name: /\+ Thêm Món Ăn Mới/i });
    fireEvent.click(addBtn);

    expect(screen.getByText('Thêm Món Ăn Mới Vào CSDL')).toBeDefined();
    expect(screen.getByLabelText(/Mật độ thể tích/i)).toBeDefined();
  });

  it('renders active sessions and revokes a session upon confirmation in AuthSecurityPanel', async () => {
    vi.spyOn(adminApi, 'getActiveSessions').mockResolvedValue([
      {
        sessionId: 42,
        userId: 2,
        username: 'baophan',
        ipAddress: '192.168.1.10',
        deviceName: 'Pixel 8 Android',
        platform: 'ANDROID',
        createdAt: '2026-12-01T18:10:00',
        expiresAt: '2026-12-08T18:10:00'
      }
    ]);
    const revokeSpy = vi.spyOn(adminApi, 'revokeSession').mockResolvedValue({ success: true, sessionId: 42 });

    render(<AuthSecurityPanel mode="SESSIONS" />);

    await waitFor(() => {
      expect(screen.getAllByText('Pixel 8 Android').length).toBeGreaterThan(0);
    });

    fireEvent.click(screen.getAllByRole('button', { name: /Thu hồi phiên/i })[0]);
    fireEvent.click(screen.getAllByRole('button', { name: /Xác nhận/i })[0]);

    await waitFor(() => {
      expect(revokeSpy).toHaveBeenCalledWith(42);
      expect(screen.getByText(/Đã thu hồi phiên #42 thành công/i)).toBeDefined();
    });
  });

  it('renders paginated login history and filters by event type in AuthSecurityPanel', async () => {
    const historySpy = vi.spyOn(adminApi, 'getLoginHistory').mockResolvedValue({
      content: [
        {
          id: 101,
          userId: 2,
          username: 'baophan',
          eventType: 'LOGIN_FAILED',
          ipAddress: '10.0.0.5',
          deviceName: 'Safari on iOS',
          platform: 'IOS',
          failureReason: 'Invalid password credentials',
          loggedAt: '2026-12-01T18:45:00'
        }
      ],
      number: 0,
      size: 20,
      totalElements: 1,
      totalPages: 1
    });

    render(<AuthSecurityPanel mode="LOGIN_HISTORY" />);

    await waitFor(() => {
      expect(screen.getAllByText('Đăng nhập thất bại').length).toBeGreaterThan(0);
      expect(screen.getAllByText(/Invalid password credentials/i).length).toBeGreaterThan(0);
    });

    fireEvent.click(screen.getByRole('button', { name: 'Thất bại' }));

    await waitFor(() => {
      expect(historySpy).toHaveBeenCalledWith(expect.objectContaining({ eventType: 'LOGIN_FAILED' }));
    });
  });

  it('renders NutritionTipsTab and toggles add tip form', () => {
    render(<NutritionTipsTab tips={mockTips} onAddTip={() => {}} onDeleteTip={() => {}} />);

    expect(screen.getByText('Uống nước')).toBeDefined();
    expect(screen.getByText('Uống đủ 2L nước')).toBeDefined();

    const toggleBtn = screen.getByRole('button', { name: /\+ Tạo Lời Khuyên Mới/i });
    fireEvent.click(toggleBtn);

    expect(screen.getByText('Tạo lời khuyên dinh dưỡng mới')).toBeDefined();
  });
});
