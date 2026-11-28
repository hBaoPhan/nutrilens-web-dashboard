/**
 * AR NutriLens Web Portal - Secure API Client
 * Stateless JWT authentication & defensive REST service integration
 */

const API_BASE_URL = '/api/v1';

export const getStoredToken = () => {
  return localStorage.getItem('nutrilens_jwt_token');
};

export const setStoredToken = (token) => {
  if (token) {
    localStorage.setItem('nutrilens_jwt_token', token);
  } else {
    localStorage.removeItem('nutrilens_jwt_token');
  }
};

const getAuthHeaders = () => {
  const token = getStoredToken();
  return {
    'Content-Type': 'application/json',
    ...(token ? { Authorization: `Bearer ${token}` } : {})
  };
};

export const authApi = {
  login: async (username, password) => {
    const response = await fetch(`${API_BASE_URL}/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username, password })
    });
    if (!response.ok) {
      throw new Error(`Đăng nhập thất bại (Mã lỗi ${response.status})`);
    }
    const data = await response.json();
    const token = data.token || (data.data && data.data.token);
    if (token) {
      setStoredToken(token);
    }
    return data.data || data;
  },

  getCurrentUser: async () => {
    const response = await fetch(`${API_BASE_URL}/auth/me`, {
      headers: getAuthHeaders()
    });
    if (!response.ok) {
      throw new Error('Chưa đăng nhập hoặc phiên làm việc đã hết hạn');
    }
    const data = await response.json();
    return data.data || data;
  }
};

export const foodApi = {
  getFoods: async (category) => {
    try {
      const url = category && category !== 'ALL'
        ? `${API_BASE_URL}/nutrition/foods?category=${encodeURIComponent(category)}`
        : `${API_BASE_URL}/nutrition/foods`;
      const response = await fetch(url, { headers: getAuthHeaders() });
      if (!response.ok) throw new Error('Không thể tải danh sách thực phẩm');
      const data = await response.json();
      return Array.isArray(data) ? data : (data.data || []);
    } catch {
      return [];
    }
  }
};

export const mealLogApi = {
  getMealLogs: async (userId) => {
    try {
      const url = userId
        ? `${API_BASE_URL}/nutrition/meal-logs?userId=${userId}`
        : `${API_BASE_URL}/nutrition/meal-logs`;
      const response = await fetch(url, { headers: getAuthHeaders() });
      if (!response.ok) throw new Error('Không thể tải nhật ký bữa ăn');
      const data = await response.json();
      return Array.isArray(data) ? data : (data.data || []);
    } catch {
      return [];
    }
  },

  updateMealLog: async (id, payload) => {
    const response = await fetch(`${API_BASE_URL}/nutrition/meal-logs/${id}`, {
      method: 'PUT',
      headers: getAuthHeaders(),
      body: JSON.stringify(payload)
    });
    if (!response.ok) {
      const err = await response.json().catch(() => ({}));
      throw new Error(err.message || 'Cập nhật nhật ký bữa ăn thất bại');
    }
    return response.json();
  },

  deleteMealLog: async (id) => {
    const response = await fetch(`${API_BASE_URL}/nutrition/meal-logs/${id}`, {
      method: 'DELETE',
      headers: getAuthHeaders()
    });
    if (!response.ok) {
      const err = await response.json().catch(() => ({}));
      throw new Error(err.message || 'Xóa nhật ký bữa ăn thất bại');
    }
    return true;
  }
};

export const tipsApi = {
  getTips: async (targetGoal) => {
    try {
      const url = targetGoal
        ? `${API_BASE_URL}/tips?targetGoal=${encodeURIComponent(targetGoal)}`
        : `${API_BASE_URL}/tips`;
      const response = await fetch(url, { headers: getAuthHeaders() });
      if (!response.ok) throw new Error('Không thể tải danh sách lời khuyên');
      const data = await response.json();
      return Array.isArray(data) ? data : (data.data || []);
    } catch {
      return [];
    }
  },

  createTip: async (data) => {
    const response = await fetch(`${API_BASE_URL}/tips`, {
      method: 'POST',
      headers: getAuthHeaders(),
      body: JSON.stringify(data)
    });
    if (!response.ok) throw new Error('Tạo lời khuyên thất bại');
    return response.json();
  },

  deleteTip: async (id) => {
    const response = await fetch(`${API_BASE_URL}/tips/${id}`, {
      method: 'DELETE',
      headers: getAuthHeaders()
    });
    if (!response.ok) throw new Error('Xóa lời khuyên thất bại');
    return true;
  }
};

export const adminApi = {
  getStats: async () => {
    try {
      const response = await fetch(`${API_BASE_URL}/admin/stats`, {
        headers: getAuthHeaders()
      });
      if (!response.ok) throw new Error('Không thể tải dữ liệu thống kê');
      const data = await response.json();
      return data.data || data;
    } catch {
      return {
        totalFoods: 0,
        totalMealLogs: 0,
        totalUsers: 0,
        totalTips: 0,
        averageKcalPerMeal: 0,
        springBootStatus: 'OFFLINE',
        aiServiceStatus: 'OFFLINE',
        databaseStatus: 'OFFLINE'
      };
    }
  },

  createFood: async (foodData) => {
    const response = await fetch(`${API_BASE_URL}/admin/foods`, {
      method: 'POST',
      headers: getAuthHeaders(),
      body: JSON.stringify(foodData)
    });
    if (!response.ok) {
      const err = await response.json().catch(() => ({}));
      throw new Error(err.message || 'Tạo món ăn thất bại');
    }
    const data = await response.json();
    return data.data || data;
  },

  updateFood: async (id, foodData) => {
    const response = await fetch(`${API_BASE_URL}/admin/foods/${id}`, {
      method: 'PUT',
      headers: getAuthHeaders(),
      body: JSON.stringify(foodData)
    });
    if (!response.ok) {
      const err = await response.json().catch(() => ({}));
      throw new Error(err.message || 'Cập nhật món ăn thất bại');
    }
    const data = await response.json();
    return data.data || data;
  },

  deleteFood: async (id) => {
    const response = await fetch(`${API_BASE_URL}/admin/foods/${id}`, {
      method: 'DELETE',
      headers: getAuthHeaders()
    });
    if (!response.ok) throw new Error('Xóa món ăn thất bại');
    return true;
  }
};

export const chatbotApi = {
  sendMessage: async (message, conversationId) => {
    const response = await fetch(`${API_BASE_URL}/chatbot/chat`, {
      method: 'POST',
      headers: getAuthHeaders(),
      body: JSON.stringify({ message, conversationId })
    });
    if (!response.ok) {
      const err = await response.json().catch(() => ({}));
      throw new Error(err.message || err.detail || `Lỗi phản hồi chatbot (${response.status})`);
    }
    return response.json();
  },

  getHistory: async (conversationId, limit = 60) => {
    try {
      const safeLimit = Math.min(60, Math.max(1, Number(limit) || 60));
      const response = await fetch(
        `${API_BASE_URL}/chatbot/history?conversationId=${encodeURIComponent(conversationId)}&limit=${safeLimit}`,
        {
          headers: getAuthHeaders()
        }
      );
      if (!response.ok) return { messages: [], totalMessages: 0, hasSummary: false };
      return response.json();
    } catch {
      return { messages: [], totalMessages: 0, hasSummary: false };
    }
  },

  clearHistory: async (conversationId) => {
    try {
      const response = await fetch(`${API_BASE_URL}/chatbot/history?conversationId=${encodeURIComponent(conversationId)}`, {
        method: 'DELETE',
        headers: getAuthHeaders()
      });
      return response.ok;
    } catch {
      return false;
    }
  }
};

