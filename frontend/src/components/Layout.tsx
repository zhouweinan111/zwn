import { useState } from 'react';
import { NavLink, Outlet } from 'react-router-dom';
import { semestersApi, clearTokens, getCurrentUser } from '../api';
import { useSemester } from '../contexts/SemesterContext';

const navItems: { to: string; label: string; icon: string }[] = [
  { to: '/', label: '首页', icon: '🏠' },
  { to: '/students', label: '学生档案', icon: '👦' },
  { to: '/class-info', label: '班级信息', icon: '🏫' },
  { to: '/events', label: '事件记录', icon: '📝' },
  { to: '/comments', label: '智慧评语', icon: '✍️' },
  { to: '/communication', label: '家校沟通', icon: '💬' },
  { to: '/activities', label: '活动设计', icon: '🎯' },
  { to: '/mediation', label: '矛盾调解', icon: '⚖️' },
  { to: '/treehole', label: '情绪树洞', icon: '🌳' },
  { to: '/observations', label: '心理观察', icon: '🔍' },
  { to: '/report', label: '学期报告', icon: '📊' },
];

export default function Layout() {
  const { currentSemester, semesters, activateSemester, refreshSemesters } = useSemester();
  const [showSemesterMenu, setShowSemesterMenu] = useState(false);
  const [showNewForm, setShowNewForm] = useState(false);
  const [newName, setNewName] = useState('');
  const [newStart, setNewStart] = useState('');
  const [newEnd, setNewEnd] = useState('');
  const [sidebarOpen, setSidebarOpen] = useState(false);

  const closeSidebar = () => setSidebarOpen(false);

  const handleActivate = async (id: number) => {
    await activateSemester(id);
    setShowSemesterMenu(false);
  };

  const handleCreate = async () => {
    if (!newName || !newStart || !newEnd) return;
    const created = await semestersApi.create({ name: newName, start_date: newStart, end_date: newEnd });
    await semestersApi.activate(created.id);
    setShowNewForm(false);
    setNewName('');
    setNewStart('');
    setNewEnd('');
    refreshSemesters();
  };

  return (
    <div className="flex h-screen overflow-hidden">
      {/* Mobile backdrop */}
      {sidebarOpen && (
        <div className="fixed inset-0 bg-black/30 z-40 lg:hidden" onClick={closeSidebar} />
      )}

      <aside className={`
        bg-white border-r border-gray-200 flex flex-col shrink-0
        lg:relative lg:w-56 lg:translate-x-0
        fixed inset-y-0 left-0 z-50 w-64 transition-transform
        ${sidebarOpen ? 'translate-x-0' : '-translate-x-full'}
      `}>
        <div className="sidebar-brand p-4">
          <h1 className="text-lg font-bold text-white mb-1">瀛怀朝夕</h1>
          <p className="text-xs text-gray-300/80 leading-relaxed">瀛怀纳山海<br/>朝夕伴师行</p>
        </div>

        {/* Semester Selector */}
        <div className="px-3 py-2 border-b border-gray-100">
          <button
            onClick={() => setShowSemesterMenu(!showSemesterMenu)}
            className="w-full text-left px-3 py-2 rounded-lg text-sm bg-gray-50 hover:bg-gray-100 transition-colors"
          >
            <span className="text-gray-400 text-xs block">当前学期</span>
            <span className="font-medium text-gray-700">
              {currentSemester ? currentSemester.name : '未设置学期'}
            </span>
          </button>

          {showSemesterMenu && (
            <div className="mt-1 bg-white border border-gray-200 rounded-lg shadow-lg py-1 max-h-48 overflow-y-auto">
              {semesters.map((s) => (
                <button
                  key={s.id}
                  onClick={() => handleActivate(s.id)}
                  className={`w-full text-left px-3 py-1.5 text-sm hover:bg-gray-50 flex items-center justify-between ${
                    s.is_active ? 'bg-indigo-50' : ''
                  }`}
                >
                  <span>{s.name}</span>
                  {s.is_active && <span className="text-xs text-indigo-600">✓</span>}
                </button>
              ))}
              <div className="border-t border-gray-100 mt-1 pt-1">
                {showNewForm ? (
                  <div className="px-3 py-2 space-y-1">
                    <input type="text" value={newName} onChange={(e) => setNewName(e.target.value)}
                      className="w-full px-2 py-1 border border-gray-200 rounded text-xs" placeholder="学期名称（如：2026年春）" />
                    <input type="date" value={newStart} onChange={(e) => setNewStart(e.target.value)}
                      className="w-full px-2 py-1 border border-gray-200 rounded text-xs" />
                    <input type="date" value={newEnd} onChange={(e) => setNewEnd(e.target.value)}
                      className="w-full px-2 py-1 border border-gray-200 rounded text-xs" />
                    <div className="flex gap-1">
                      <button onClick={handleCreate} className="px-3 py-1 bg-indigo-600 text-white rounded text-xs">创建</button>
                      <button onClick={() => setShowNewForm(false)} className="px-3 py-1 text-gray-500 text-xs">取消</button>
                    </div>
                  </div>
                ) : (
                  <button onClick={() => setShowNewForm(true)}
                    className="w-full text-left px-3 py-1.5 text-sm text-indigo-600 hover:bg-gray-50">
                    + 新建学期
                  </button>
                )}
              </div>
            </div>
          )}
        </div>

        <nav className="flex-1 p-3 space-y-1 overflow-y-auto">
          {navItems.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.to === '/'}
              onClick={closeSidebar}
              className={({ isActive }) =>
                `flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm transition-colors ${
                  isActive
                    ? 'bg-indigo-50 text-indigo-700 font-medium'
                    : 'text-gray-600 hover:bg-gray-50 hover:text-gray-900'
                }`
              }
            >
              <span>{item.icon}</span>
              <span>{item.label}</span>
            </NavLink>
          ))}
        </nav>
        <div className="p-3 border-t border-gray-100 space-y-2">
          {(() => {
            const user = getCurrentUser();
            return user?.role === 'admin' ? (
              <NavLink
                to="/admin/users"
                className={({ isActive }) =>
                  `flex items-center gap-2 px-3 py-2 rounded-lg text-xs transition-colors ${
                    isActive ? 'bg-amber-50 text-amber-700 font-medium' : 'text-gray-500 hover:bg-gray-50'
                  }`
                }
              >
                <span>⚙️</span>
                <span>管理后台</span>
              </NavLink>
            ) : null;
          })()}

          <div className="flex items-center justify-between px-3 py-1">
            <span className="text-xs text-gray-500 truncate">
              👤 {(() => { const u = getCurrentUser(); return u?.phone || ''; })()}
            </span>
          </div>

          <button
            onClick={() => {
              clearTokens();
              localStorage.removeItem('current_user');
              window.location.href = '/login';
            }}
            className="w-full text-left px-3 py-2 rounded-lg text-xs text-gray-400 hover:bg-gray-50 hover:text-red-500 transition-colors"
          >
            🚪 退出登录
          </button>
        </div>
      </aside>
      <main className="flex-1 overflow-y-auto p-4 md:p-6">
        {/* Hamburger button for mobile */}
        <button
          onClick={() => setSidebarOpen(true)}
          className="lg:hidden fixed top-3 left-3 z-30 p-2 bg-white rounded-lg shadow border border-gray-200 text-gray-600 hover:bg-gray-50"
        >
          <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 6h16M4 12h16M4 18h16" />
          </svg>
        </button>
        <div className="lg:mt-0 mt-10">
          <Outlet />
        </div>
      </main>
    </div>
  );
}
