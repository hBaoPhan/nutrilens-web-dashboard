import React, { useState, useEffect, useRef, useCallback } from 'react';
import './NutritionChatbotDrawer.css';
import { chatbotApi } from '../services/api';

const QUICK_PROMPTS = [
  'Hôm nay tôi đã nạp bao nhiêu calo?',
  'Gợi ý bữa tối dưới 400 kcal',
  'Bún bò huế có tốt cho người giảm cân?',
  'Người bệnh gút cần kiêng những món nào?',
  'Bún chả Hà Nội có nhiều chất béo không?'
];

const MAX_CACHED_MESSAGES = 60;
const INITIAL_VISIBLE_MESSAGES = 25;
const LOAD_MORE_STEP = 20;

const createWelcomeMessage = (text) => ({
  role: 'assistant',
  content:
    text ||
    'Xin chào! Tôi là Chuyên gia Dinh dưỡng NutriLens AI. Tôi có thể giúp gì cho mục tiêu thể trạng hoặc thực đơn ăn uống hôm nay của bạn?',
  timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
  modelSource: 'AR-NutriLens Clinical AI'
});

const formatHistoryTime = (isoOrTime) => {
  if (!isoOrTime) {
    return new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  }
  const parsed = new Date(isoOrTime);
  if (!Number.isNaN(parsed.getTime())) {
    return parsed.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  }
  return String(isoOrTime);
};

const getUserStorageKey = (currentUser) => {
  const raw = currentUser?.username ? String(currentUser.username).trim().toLowerCase() : 'guest';
  return raw || 'guest';
};

const getOrCreateConversationId = (userKey) => {
  const storageKey = `nutrilens_conv_id_${userKey}`;
  try {
    const existing = localStorage.getItem(storageKey);
    if (existing) return existing;
    const generated = `web-${userKey}-${Date.now().toString(36)}`;
    localStorage.setItem(storageKey, generated);
    return generated;
  } catch {
    return `web-${userKey}-${Date.now().toString(36)}`;
  }
};

const loadCachedMessages = (userKey) => {
  try {
    const raw = localStorage.getItem(`nutrilens_chat_cache_${userKey}`);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.slice(-MAX_CACHED_MESSAGES) : [];
  } catch {
    return [];
  }
};

const saveCachedMessages = (userKey, list) => {
  try {
    const bounded = Array.isArray(list) ? list.slice(-MAX_CACHED_MESSAGES) : [];
    localStorage.setItem(`nutrilens_chat_cache_${userKey}`, JSON.stringify(bounded));
  } catch {
    // Ignore storage quota errors cleanly
  }
};

export const NutritionChatbotDrawer = ({ currentUser }) => {
  const userKey = getUserStorageKey(currentUser);
  const [isOpen, setIsOpen] = useState(false);
  const [conversationId, setConversationId] = useState(() => getOrCreateConversationId(userKey));
  const [messages, setMessages] = useState(() => {
    const cached = loadCachedMessages(userKey);
    return cached.length > 0 ? cached : [createWelcomeMessage()];
  });
  const [hasSummary, setHasSummary] = useState(false);
  const [visibleCount, setVisibleCount] = useState(INITIAL_VISIBLE_MESSAGES);
  const [inputValue, setInputValue] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [isSyncingHistory, setIsSyncingHistory] = useState(false);
  const [personalContext, setPersonalContext] = useState(null);

  const messagesEndRef = useRef(null);
  const inputRef = useRef(null);
  const shouldScrollToBottomRef = useRef(true);
  const syncedConvIdRef = useRef('');

  // Reload per-user conversationId and local cache when account changes
  useEffect(() => {
    const nextConvId = getOrCreateConversationId(userKey);
    setConversationId(nextConvId);
    const cached = loadCachedMessages(userKey);
    setMessages(cached.length > 0 ? cached : [createWelcomeMessage()]);
    setHasSummary(false);
    setVisibleCount(INITIAL_VISIBLE_MESSAGES);
    setPersonalContext(null);
    syncedConvIdRef.current = '';
    shouldScrollToBottomRef.current = true;
  }, [userKey]);

  // Persist conversationId per user in localStorage
  useEffect(() => {
    try {
      localStorage.setItem(`nutrilens_conv_id_${userKey}`, conversationId);
    } catch {
      // Ignore storage errors
    }
  }, [userKey, conversationId]);

  // Sync persisted history from Redis when opening drawer or switching user
  useEffect(() => {
    if (!isOpen || !currentUser || !conversationId) return;
    if (syncedConvIdRef.current === conversationId) return;

    let cancelled = false;
    const syncHistory = async () => {
      setIsSyncingHistory(true);
      const data = await chatbotApi.getHistory(conversationId, MAX_CACHED_MESSAGES);
      if (cancelled) return;

      syncedConvIdRef.current = conversationId;
      setHasSummary(Boolean(data?.hasSummary));

      if (Array.isArray(data?.messages) && data.messages.length > 0) {
        const hydrated = data.messages.map((m) => ({
          role: m.role,
          content: m.content,
          timestamp: formatHistoryTime(m.timestamp),
          modelSource: m.role === 'assistant' ? 'AR-NutriLens Clinical AI' : undefined
        }));
        shouldScrollToBottomRef.current = true;
        setMessages(hydrated);
        saveCachedMessages(userKey, hydrated);
      }
      setIsSyncingHistory(false);
    };

    syncHistory();
    return () => {
      cancelled = true;
    };
  }, [isOpen, currentUser, conversationId, userKey]);

  // Scroll to bottom when messages update (skipped when loading older messages)
  useEffect(() => {
    if (isOpen && shouldScrollToBottomRef.current) {
      messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    }
    shouldScrollToBottomRef.current = true;
  }, [messages, isOpen, isLoading]);

  // Focus input when drawer opens
  useEffect(() => {
    if (isOpen) {
      inputRef.current?.focus();
    }
  }, [isOpen]);

  const handleSendMessage = useCallback(async (textToSend) => {
    const text = (textToSend || inputValue).trim();
    if (!text || isLoading) return;

    const userMsg = {
      role: 'user',
      content: text,
      timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
    };

    shouldScrollToBottomRef.current = true;
    setMessages((prev) => {
      const updated = [...prev, userMsg].slice(-MAX_CACHED_MESSAGES);
      if (prev.length + 1 > MAX_CACHED_MESSAGES) {
        setHasSummary(true);
      }
      saveCachedMessages(userKey, updated);
      return updated;
    });
    setInputValue('');
    setIsLoading(true);

    try {
      const response = await chatbotApi.sendMessage(text, conversationId);
      if (response && response.personalContext) {
        setPersonalContext(response.personalContext);
      }

      const assistantMsg = {
        role: 'assistant',
        content: response.reply,
        timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        modelSource: response.modelSource || 'NutriLens AI',
        retrievedChunks: response.retrievedChunks || []
      };

      shouldScrollToBottomRef.current = true;
      setMessages((prev) => {
        const updated = [...prev, assistantMsg].slice(-MAX_CACHED_MESSAGES);
        if (prev.length + 1 > MAX_CACHED_MESSAGES) {
          setHasSummary(true);
        }
        saveCachedMessages(userKey, updated);
        return updated;
      });
    } catch (err) {
      const errorMsg = {
        role: 'assistant',
        content: `Rất tiếc, đã có lỗi kết nối (${err.message || 'Hệ thống AI đang bận'}). Vui lòng thử lại sau giây lát!`,
        timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        modelSource: 'System Notification'
      };
      shouldScrollToBottomRef.current = true;
      setMessages((prev) => {
        const updated = [...prev, errorMsg].slice(-MAX_CACHED_MESSAGES);
        saveCachedMessages(userKey, updated);
        return updated;
      });
    } finally {
      setIsLoading(false);
    }
  }, [inputValue, isLoading, conversationId, userKey]);

  const handleClearHistory = async () => {
    if (window.confirm('Bạn có chắc muốn xóa lịch sử cuộc trò chuyện này không?')) {
      await chatbotApi.clearHistory(conversationId);
      const newId = `web-${userKey}-${Date.now().toString(36)}`;
      syncedConvIdRef.current = newId;
      setConversationId(newId);
      setHasSummary(false);
      setVisibleCount(INITIAL_VISIBLE_MESSAGES);
      const freshMessages = [
        createWelcomeMessage(
          'Lịch sử cuộc trò chuyện đã được làm mới. Hãy đặt câu hỏi bất kỳ về chế độ dinh dưỡng của bạn!'
        )
      ];
      shouldScrollToBottomRef.current = true;
      setMessages(freshMessages);
      saveCachedMessages(userKey, freshMessages);
    }
  };

  const handleLoadOlderMessages = () => {
    shouldScrollToBottomRef.current = false;
    setVisibleCount((prev) => prev + LOAD_MORE_STEP);
  };

  const startIndex = Math.max(0, messages.length - visibleCount);
  const visibleMessages = messages.slice(startIndex);
  const hiddenCount = startIndex;

  // Safe formatting helper to render bold, headers, and bullet points without dangerouslySetInnerHTML
  const renderFormattedContent = (content) => {
    if (!content) return null;
    const lines = content.split('\n');

    return (
      <div className="nl-chat-text">
        {lines.map((line, idx) => {
          const trimmed = line.trim();
          if (!trimmed) return <div key={idx} className="nl-chat-spacer" />;

          // Header line: ### ...
          if (trimmed.startsWith('###') || trimmed.startsWith('##')) {
            const heading = trimmed.replace(/^#+\s*/, '');
            return <h3 key={idx}>{heading}</h3>;
          }

          // Bullet point: - ... or * ...
          if (trimmed.startsWith('- ') || trimmed.startsWith('* ')) {
            const itemText = trimmed.substring(2);
            return (
              <ul key={idx}>
                <li>{parseBoldSegments(itemText)}</li>
              </ul>
            );
          }

          // Normal paragraph
          return <p key={idx}>{parseBoldSegments(trimmed)}</p>;
        })}
      </div>
    );
  };

  // Helper to safely render **bold** and *italic* segments using JSX auto-escaping (no dangerouslySetInnerHTML)
  const parseBoldSegments = (text) => {
    const parts = text.split(/(\*\*[^*]+\*\*|\*[^*\s][^*]*\*)/g);
    return parts.map((part, index) => {
      if (part.startsWith('**') && part.endsWith('**') && part.length > 4) {
        return <strong key={index}>{part.slice(2, -2)}</strong>;
      }
      if (part.startsWith('*') && part.endsWith('*') && part.length > 2) {
        return <em key={index}>{part.slice(1, -1)}</em>;
      }
      return part;
    });
  };

  return (
    <>
      {/* Floating Trigger Button */}
      <button
        type="button"
        className="nl-chat-trigger-btn"
        onClick={() => setIsOpen(true)}
        aria-label="Mở Trợ lý Dinh dưỡng AI"
        title="Trợ lý Dinh dưỡng Lâm sàng AI"
      >
        <span className="nl-chat-trigger-badge" />
        <span>🤖</span>
        <span>Hỏi Chuyên Gia AI</span>
      </button>

      {/* Slide-out Drawer Overlay */}
      {isOpen && (
        <div className="nl-chat-drawer-overlay" onClick={() => setIsOpen(false)}>
          <div className="nl-chat-drawer-panel" onClick={(e) => e.stopPropagation()}>
            {/* Header */}
            <div className="nl-chat-header">
              <div className="nl-chat-header-info">
                <div className="nl-chat-avatar">🥗</div>
                <div className="nl-chat-header-text">
                  <h3>NutriLens AI Assistant</h3>
                  <div className="nl-chat-status">
                    <span className="nl-chat-trigger-badge" />
                    <span>Chuyên gia Dinh dưỡng Lâm sàng</span>
                  </div>
                </div>
              </div>
              <div className="nl-chat-header-actions">
                <button
                  type="button"
                  className="nl-chat-icon-btn"
                  onClick={handleClearHistory}
                  title="Xóa lịch sử hội thoại"
                >
                  🔄
                </button>
                <button
                  type="button"
                  className="nl-chat-icon-btn"
                  onClick={() => setIsOpen(false)}
                  title="Đóng cửa sổ"
                >
                  ✕
                </button>
              </div>
            </div>

            {/* Real-time Personal Context Banner */}
            <div className="nl-chat-user-bar">
              <div>
                <span>Người dùng: </span>
                <strong>{currentUser?.username || personalContext?.username || 'Khách'}</strong>
              </div>
              <div>
                <span>Calo còn lại: </span>
                <span className="nl-chat-user-pill">
                  {personalContext ? `${personalContext.remainingKcalToday?.toFixed(0)} kcal` : 'Chưa đồng bộ'}
                </span>
              </div>
            </div>

            {/* Quick Prompt Suggestions */}
            <div className="nl-chat-quick-prompts">
              {QUICK_PROMPTS.map((prompt, idx) => (
                <button
                  key={idx}
                  type="button"
                  className="nl-chat-quick-btn"
                  onClick={() => handleSendMessage(prompt)}
                  disabled={isLoading}
                >
                  {prompt}
                </button>
              ))}
            </div>

            {/* Scrollable Messages Container */}
            <div className="nl-chat-messages">
              {isSyncingHistory && (
                <div className="nl-chat-sync-notice">
                  Đang đồng bộ lịch sử cuộc trò chuyện...
                </div>
              )}

              {hasSummary && (
                <div className="nl-chat-summary-notice">
                  Tin nhắn cũ hơn đã được AI tự động tóm tắt để giữ tốc độ phản hồi nhanh và mượt.
                </div>
              )}

              {hiddenCount > 0 && (
                <div className="nl-chat-load-more-wrap">
                  <button
                    type="button"
                    className="nl-chat-load-more-btn"
                    onClick={handleLoadOlderMessages}
                  >
                    ⬆ Xem thêm tin nhắn cũ (+{hiddenCount})
                  </button>
                </div>
              )}

              {visibleMessages.map((msg, index) => {
                const isUser = msg.role === 'user';
                return (
                  <div
                    key={startIndex + index}
                    className={`nl-chat-msg-row ${isUser ? 'nl-chat-msg-row-user' : 'nl-chat-msg-row-assistant'}`}
                  >
                    {!isUser && msg.modelSource && (
                      <span className="nl-chat-source-badge">
                        ✨ {msg.modelSource}
                      </span>
                    )}

                    <div className={`nl-chat-bubble ${isUser ? 'nl-chat-bubble-user' : 'nl-chat-bubble-assistant'}`}>
                      {renderFormattedContent(msg.content)}

                      {/* Display Grounded Knowledge Chips if available */}
                      {!isUser && msg.retrievedChunks && msg.retrievedChunks.length > 0 && (
                        <div className="nl-chat-grounded-chips">
                          {msg.retrievedChunks.map((c, cIdx) => (
                            <span key={cIdx} className="nl-chat-grounded-chip" title={c.category}>
                              📚 {c.title}
                            </span>
                          ))}
                        </div>
                      )}
                    </div>

                    <span className="nl-chat-time">{msg.timestamp}</span>
                  </div>
                );
              })}

              {isLoading && (
                <div className="nl-chat-msg-row nl-chat-msg-row-assistant">
                  <div className="nl-chat-typing">
                    <span className="nl-chat-dot" />
                    <span className="nl-chat-dot" />
                    <span className="nl-chat-dot" />
                  </div>
                </div>
              )}

              <div ref={messagesEndRef} />
            </div>

            {/* Input Bar */}
            <div className="nl-chat-input-area">
              <form
                className="nl-chat-input-form"
                onSubmit={(e) => {
                  e.preventDefault();
                  handleSendMessage();
                }}
              >
                <input
                  ref={inputRef}
                  type="text"
                  className="nl-chat-input"
                  placeholder="Hỏi về calo, thực đơn, lời khuyên bệnh lý..."
                  value={inputValue}
                  onChange={(e) => setInputValue(e.target.value)}
                  disabled={isLoading}
                />
                <button
                  type="submit"
                  className="nl-chat-send-btn"
                  disabled={isLoading || !inputValue.trim()}
                  title="Gửi tin nhắn"
                >
                  ➤
                </button>
              </form>
            </div>
          </div>
        </div>
      )}
    </>
  );
};
