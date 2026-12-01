import React, { useState, useEffect, useCallback } from 'react';
import { AdminLayout, NAV_TABS } from './components/AdminLayout';
import { AdminAccessGate } from './components/AdminAccessGate';
import { OverviewTab } from './components/OverviewTab';
import { UsersManagementTab } from './components/UsersManagementTab';
import { FoodDatabaseTab } from './components/FoodDatabaseTab';
import { MealLogDashboard } from './components/MealLogDashboard';
import { NutritionTipsTab } from './components/NutritionTipsTab';
import { LoginModal } from './components/LoginModal';
import { NutritionChatbotDrawer } from './components/NutritionChatbotDrawer';
import { foodApi, mealLogApi, tipsApi, authApi, adminApi } from './services/api';

export const App = () => {
  const [activeTab, setActiveTab] = useState(NAV_TABS.OVERVIEW);
  const [foods, setFoods] = useState([]);
  const [mealLogs, setMealLogs] = useState([]);
  const [tips, setTips] = useState([]);
  const [systemStats, setSystemStats] = useState(null);
  const [statsDays, setStatsDays] = useState(7);
  const [currentUser, setCurrentUser] = useState(null);
  const [isCheckingAuth, setIsCheckingAuth] = useState(true);
  const [isLoginModalOpen, setIsLoginModalOpen] = useState(false);
  const [isLoading, setIsLoading] = useState(false);

  const isAdmin = currentUser?.role === 'ROLE_ADMIN';

  const loadStats = useCallback(async (daysToLoad = statsDays) => {
    try {
      const fetchedStats = await adminApi.getStats(daysToLoad);
      setSystemStats(fetchedStats || null);
    } catch (err) {
      console.error('Lỗi khi tải thống kê hệ thống:', err);
    }
  }, [statsDays]);

  const loadData = useCallback(async (daysOverride) => {
    setIsLoading(true);
    try {
      const targetDays = daysOverride ?? statsDays;
      const [fetchedFoods, fetchedLogs, fetchedTips, fetchedStats] = await Promise.all([
        foodApi.getFoods(),
        mealLogApi.getMealLogs(),
        tipsApi.getTips(),
        adminApi.getStats(targetDays)
      ]);

      setFoods(Array.isArray(fetchedFoods) ? fetchedFoods : []);
      setMealLogs(Array.isArray(fetchedLogs) ? fetchedLogs : []);
      setTips(Array.isArray(fetchedTips) ? fetchedTips : []);
      setSystemStats(fetchedStats || null);
    } catch (err) {
      console.error('Lỗi khi tải dữ liệu từ máy chủ:', err);
    } finally {
      setIsLoading(false);
    }
  }, [statsDays]);

  // Verify existing session on mount; only load dashboard data if authenticated as Admin
  useEffect(() => {
    let active = true;
    setIsCheckingAuth(true);
    authApi.getCurrentUser()
      .then((user) => {
        if (!active) return;
        setCurrentUser(user);
      })
      .catch(() => {
        if (!active) return;
        setCurrentUser(null);
      })
      .finally(() => {
        if (active) setIsCheckingAuth(false);
      });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (isAdmin) {
      loadData(statsDays);
    }
  }, [isAdmin, loadData, statsDays]);

  const handleStatsDaysChange = async (days) => {
    setStatsDays(days);
    if (isAdmin) {
      await loadStats(days);
    }
  };

  // Auth Handlers
  const handleLogin = async (username, password) => {
    const authData = await authApi.login(username, password);
    setCurrentUser(authData);
    if (authData?.role === 'ROLE_ADMIN') {
      await loadData(statsDays);
    }
  };

  const handleLogout = async () => {
    await authApi.logout();
    setCurrentUser(null);
    setFoods([]);
    setMealLogs([]);
    setTips([]);
    setSystemStats(null);
    setActiveTab(NAV_TABS.OVERVIEW);
  };

  const handleSwitchAccount = async () => {
    await handleLogout();
    setIsLoginModalOpen(true);
  };

  // Food Management Handlers
  const handleAddFood = async (foodData) => {
    try {
      const created = await adminApi.createFood(foodData);
      setFoods((prev) => [created, ...prev]);
    } catch (err) {
      console.error('Không thể tạo món ăn:', err);
      alert(err.message || 'Lỗi khi tạo món ăn');
    }
  };

  const handleUpdateFood = async (id, foodData) => {
    try {
      const updated = await adminApi.updateFood(id, foodData);
      setFoods((prev) => prev.map((f) => (f.id === id ? updated : f)));
    } catch (err) {
      console.error('Không thể cập nhật món ăn:', err);
      alert(err.message || 'Lỗi khi cập nhật món ăn');
    }
  };

  const handleDeleteFood = async (id) => {
    try {
      await adminApi.deleteFood(id);
      setFoods((prev) => prev.filter((f) => f.id !== id));
    } catch (err) {
      console.error('Không thể xóa món ăn:', err);
      alert(err.message || 'Lỗi khi xóa món ăn');
    }
  };

  // Tips Management Handlers
  const handleAddTip = async (newTipData) => {
    try {
      const created = await tipsApi.createTip(newTipData);
      setTips((prev) => [created, ...prev]);
    } catch (err) {
      console.error('Không thể tạo lời khuyên:', err);
      alert(err.message || 'Lỗi khi tạo lời khuyên');
    }
  };

  const handleDeleteTip = async (id) => {
    try {
      await tipsApi.deleteTip(id);
      setTips((prev) => prev.filter((tip) => tip.id !== id));
    } catch (err) {
      console.error('Không thể xóa lời khuyên:', err);
      alert(err.message || 'Lỗi khi xóa lời khuyên');
    }
  };

  return (
    <AdminLayout
      activeTab={activeTab}
      onTabChange={setActiveTab}
      currentUser={currentUser}
      isAdmin={isAdmin}
      onOpenLogin={() => setIsLoginModalOpen(true)}
      onLogout={handleLogout}
    >
      {isCheckingAuth ? (
        <div className="nl-gate-wrapper">
          <div className="nl-gate-card" role="status">
            <p className="nl-gate-description">Đang kiểm tra phiên đăng nhập Quản trị viên...</p>
          </div>
        </div>
      ) : !isAdmin ? (
        <AdminAccessGate
          currentUser={currentUser}
          onOpenLogin={() => setIsLoginModalOpen(true)}
          onSwitchAccount={handleSwitchAccount}
        />
      ) : (
        <>
          {isLoading && (
            <div className="nl-kpi-footer-muted" role="status">
              Đang đồng bộ dữ liệu hệ thống...
            </div>
          )}

          {activeTab === NAV_TABS.OVERVIEW && (
            <OverviewTab
              foods={foods}
              mealLogs={mealLogs}
              tips={tips}
              systemStats={systemStats}
              statsDays={statsDays}
              onStatsDaysChange={handleStatsDaysChange}
              onNavigateTab={setActiveTab}
            />
          )}

          {activeTab === NAV_TABS.USERS && (
            <UsersManagementTab
              currentUser={currentUser}
              onOpenLogin={() => setIsLoginModalOpen(true)}
              onStatsInvalidated={() => loadStats(statsDays)}
            />
          )}

          {activeTab === NAV_TABS.FOODS && (
            <FoodDatabaseTab
              foods={foods}
              onAddFood={handleAddFood}
              onUpdateFood={handleUpdateFood}
              onDeleteFood={handleDeleteFood}
            />
          )}

          {activeTab === NAV_TABS.MEAL_LOGS && (
            <MealLogDashboard initialData={mealLogs} userId={1} />
          )}

          {activeTab === NAV_TABS.TIPS && (
            <NutritionTipsTab
              tips={tips}
              onAddTip={handleAddTip}
              onDeleteTip={handleDeleteTip}
            />
          )}

          {/* Floating Clinical AI Nutritionist Chatbot (Admin only) */}
          <NutritionChatbotDrawer currentUser={currentUser} />
        </>
      )}

      <LoginModal
        isOpen={isLoginModalOpen}
        onClose={() => setIsLoginModalOpen(false)}
        onLoginSuccess={handleLogin}
      />
    </AdminLayout>
  );
};

export default App;
