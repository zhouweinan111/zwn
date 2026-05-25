import { useState, useEffect, useRef, useCallback } from 'react';
import { treeholeApi } from '../api';
import { TREEHOLE_MODES } from '../types';
import type { TreeHoleSession, TreeHoleMessage } from '../types';

export default function TreeHole() {
  const [sessions, setSessions] = useState<TreeHoleSession[]>([]);
  const [activeSessionId, setActiveSessionId] = useState<string | null>(null);
  const [messages, setMessages] = useState<TreeHoleMessage[]>([]);
  const [currentMode, setCurrentMode] = useState('倾听');
  const [content, setContent] = useState('');
  const [sending, setSending] = useState(false);
  const [hotlineAlert, setHotlineAlert] = useState(false);
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [loadingSessions, setLoadingSessions] = useState(true);
  const [loadingMessages, setLoadingMessages] = useState(false);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);

  const scrollToBottom = useCallback(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, []);

  // Load sessions on mount
  useEffect(() => {
    setLoadingSessions(true);
    treeholeApi.listSessions()
      .then(setSessions)
      .catch(console.error)
      .finally(() => setLoadingSessions(false));
  }, []);

  // Load messages when active session changes
  useEffect(() => {
    if (!activeSessionId) return;
    setLoadingMessages(true);
    treeholeApi.getSession(activeSessionId).then((data) => {
      setMessages(data.messages);
      setCurrentMode(data.session.current_mode);
    }).catch(console.error).finally(() => setLoadingMessages(false));
  }, [activeSessionId]);

  useEffect(() => { scrollToBottom(); }, [messages, scrollToBottom]);

  const handleNewSession = async () => {
    try {
      const s = await treeholeApi.createSession();
      setActiveSessionId(s.id);
      setMessages([]);
      setCurrentMode('倾听');
      setHotlineAlert(false);
      const updated = await treeholeApi.listSessions();
      setSessions(updated);
    } catch (err: unknown) {
      alert((err as Error).message || String(err));
    }
  };

  const handleSelectSession = (id: string) => {
    setActiveSessionId(id);
    setHotlineAlert(false);
  };

  const handleDeleteSession = async (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    if (!confirm('确定删除这个会话吗？')) return;
    try {
      await treeholeApi.deleteSession(id);
      const updated = await treeholeApi.listSessions();
      setSessions(updated);
      if (activeSessionId === id) {
        setActiveSessionId(null);
        setMessages([]);
      }
    } catch (err: unknown) {
      alert((err as Error).message || String(err));
    }
  };

  const handleSend = async () => {
    if (!content.trim() || sending) return;

    // Auto-create session if none active
    let sid = activeSessionId;
    if (!sid) {
      try {
        const s = await treeholeApi.createSession(content.trim());
        sid = s.id;
        setActiveSessionId(sid);
        const updated = await treeholeApi.listSessions();
        setSessions(updated);
      } catch (err: unknown) {
        alert((err as Error).message || String(err));
        return;
      }
    }

    // Optimistic user message
    const optimisticMsg: TreeHoleMessage = {
      id: `temp-${Date.now()}`,
      session_id: sid,
      role: 'user',
      content: content.trim(),
      mode: currentMode,
      created_at: new Date().toISOString(),
    };
    setMessages((prev) => [...prev, optimisticMsg]);
    setContent('');
    setSending(true);

    try {
      const data = await treeholeApi.sendMessage(sid, { mode: currentMode, content: optimisticMsg.content });
      // Replace optimistic temp message with confirmed server-side ID, then append AI reply
      setMessages((prev) => prev.map(m => m.id === optimisticMsg.id
        ? { ...m, id: `sent-${Date.now()}` }
        : m
      ).concat(data.message));
      setHotlineAlert(data.hotline_alert);
      // Refresh session list to update title/timestamp
      const updated = await treeholeApi.listSessions();
      setSessions(updated);
    } catch (err: unknown) {
      alert((err as Error).message || String(err));
      // Remove optimistic message on error
      setMessages((prev) => prev.filter((m) => m.id !== optimisticMsg.id));
    } finally {
      setSending(false);
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSend();
    }
  };

  const formatTime = (ts: string) => {
    const d = new Date(ts);
    return d.toLocaleTimeString('zh-CN', { hour: '2-digit', minute: '2-digit' });
  };

  return (
    <div className="flex h-[calc(100vh-64px)] -m-6">
      {/* Sidebar */}
      <div className={`${sidebarOpen ? 'w-72' : 'w-0'} transition-all overflow-hidden border-r border-[#E8E4DF] bg-[#FAFAF7] flex flex-col flex-shrink-0`}>
        <div className="p-4 border-b border-[#E8E4DF]">
          <button
            onClick={handleNewSession}
            className="w-full py-2 px-4 bg-[#2C3E50] text-white rounded-lg text-sm font-medium hover:bg-[#1A2D3E] transition-colors"
          >
            + 新对话
          </button>
        </div>
        <div className="flex-1 overflow-y-auto">
          {loadingSessions ? (
            <div className="p-4 text-sm text-[#B0A89E] text-center">加载中...</div>
          ) : sessions.length === 0 ? (
            <div className="p-4 text-sm text-[#B0A89E] text-center">暂无对话</div>
          ) : (
            sessions.map((s) => (
              <div
                key={s.id}
                onClick={() => handleSelectSession(s.id)}
                className={`px-4 py-3 cursor-pointer border-l-3 transition-colors ${
                  activeSessionId === s.id
                    ? 'border-l-[#2C3E50] bg-[#F5F4F0]'
                    : 'border-l-transparent hover:bg-[#F5F4F0]'
                }`}
              >
                <div className="flex justify-between items-start">
                  <div className="text-sm font-medium text-[#3D3832] truncate flex-1">
                    {s.title || '新对话'}
                  </div>
                  <button
                    onClick={(e) => handleDeleteSession(s.id, e)}
                    className="text-[#B0A89E] hover:text-[#C0392B] text-xs ml-2 flex-shrink-0"
                    aria-label="删除会话"
                  >
                    ✕
                  </button>
                </div>
                <div className="text-xs text-[#B0A89E] mt-1">
                  {new Date(s.updated_at).toLocaleDateString('zh-CN')} · {s.message_count} 条消息
                </div>
              </div>
            ))
          )}
        </div>
      </div>

      {/* Main chat area */}
      <div className="flex-1 flex flex-col bg-[#FAFAF7] min-w-0">
        {/* Mode bar */}
        <div className="px-4 py-3 border-b border-[#E8E4DF] bg-white flex items-center gap-2">
          <button
            onClick={() => setSidebarOpen(!sidebarOpen)}
            className="text-[#546E7A] hover:text-[#2C3E50] mr-2 text-lg"
            title={sidebarOpen ? '收起侧栏' : '展开侧栏'}
            aria-label={sidebarOpen ? '收起侧栏' : '展开侧栏'}
          >
            {sidebarOpen ? '◁' : '▷'}
          </button>
          {TREEHOLE_MODES.map((m) => (
            <button
              key={m}
              onClick={() => setCurrentMode(m)}
              className={`px-3 py-1 rounded-full text-xs font-medium transition-colors ${
                currentMode === m
                  ? 'bg-[#2C3E50] text-white'
                  : 'bg-white text-[#546E7A] border border-[#E8E4DF] hover:border-[#2C3E50]'
              }`}
            >
              {m}
            </button>
          ))}
          <span className="ml-auto text-xs text-[#B0A89E]">所有数据加密存储于服务器</span>
        </div>

        {/* Messages */}
        <div className="flex-1 overflow-y-auto px-4 py-4 space-y-3">
          {loadingMessages ? (
            <div className="flex items-center justify-center h-full">
              <div className="text-[#B0A89E] text-sm">加载中...</div>
            </div>
          ) : messages.length === 0 ? (
            <div className="flex items-center justify-center h-full">
              <div className="text-center text-[#B0A89E]">
                <div className="text-4xl mb-3">🌳</div>
                <div className="text-lg font-medium text-[#546E7A]">情绪树洞</div>
                <div className="text-sm mt-1">在这里，你可以安全地表达任何感受</div>
              </div>
            </div>
          ) : (
            messages.map((m) => (
              <div
                key={m.id}
                className={`flex ${m.role === 'user' ? 'justify-end' : 'justify-start'}`}
              >
                <div
                  className={`max-w-[75%] px-4 py-2.5 rounded-2xl text-sm leading-relaxed ${
                    m.role === 'user'
                      ? 'bg-[#2C3E50] text-white rounded-br-md'
                      : 'bg-white text-[#3D3832] rounded-bl-md border border-[#E8E4DF]'
                  }`}
                >
                  <div className="whitespace-pre-wrap">{m.content}</div>
                  <div className={`text-xs mt-1 ${m.role === 'user' ? 'text-white/60' : 'text-[#B0A89E]'}`}>
                    {formatTime(m.created_at)}
                    {m.mode && ` · ${m.mode}`}
                  </div>
                </div>
              </div>
            ))
          )}

          {sending && (
            <div className="flex justify-start">
              <div className="bg-white border border-[#E8E4DF] rounded-2xl rounded-bl-md px-4 py-3">
                <div className="flex gap-1.5">
                  <div className="w-2 h-2 bg-[#B0A89E] rounded-full animate-pulse" />
                  <div className="w-2 h-2 bg-[#B0A89E] rounded-full animate-pulse" style={{ animationDelay: '0.2s' }} />
                  <div className="w-2 h-2 bg-[#B0A89E] rounded-full animate-pulse" style={{ animationDelay: '0.4s' }} />
                </div>
              </div>
            </div>
          )}

          {hotlineAlert && (
            <div className="flex justify-center" role="alert">
              <div className="bg-red-50 border border-red-200 rounded-lg px-4 py-3 text-sm text-red-700 max-w-md text-center">
                <div className="font-medium mb-1">如果你正在经历困难时刻，请知道有人可以帮助你：</div>
                <div>全国心理援助热线：400-161-9995</div>
                <div>北京心理危机研究与干预中心：010-82951332</div>
              </div>
            </div>
          )}

          <div ref={messagesEndRef} />
        </div>

        {/* Input area */}
        <div className="p-4 border-t border-[#E8E4DF] bg-white">
          <div className="flex gap-3 items-end max-w-4xl mx-auto">
            <textarea
              ref={inputRef}
              value={content}
              onChange={(e) => setContent(e.target.value)}
              onKeyDown={handleKeyDown}
              placeholder="说说你的感受..."
              rows={2}
              className="flex-1 px-4 py-2.5 border border-[#E8E4DF] rounded-xl text-sm resize-none focus:outline-none focus:ring-2 focus:ring-[#2C3E50]/20 focus:border-[#2C3E50]"
              disabled={sending}
            />
            <button
              onClick={handleSend}
              disabled={sending || !content.trim()}
              className="px-5 py-2.5 bg-[#2C3E50] text-white rounded-xl text-sm font-medium hover:bg-[#1A2D3E] disabled:opacity-50 transition-colors flex-shrink-0"
            >
              {sending ? '...' : '发送'}
            </button>
          </div>
          <div className="text-xs text-[#B0A89E] mt-2 text-center">
            Enter 发送 · Shift+Enter 换行 · AI 生成内容仅供参考
          </div>
        </div>
      </div>
    </div>
  );
}
