import { NavLink, Outlet } from 'react-router-dom';

const navItems = [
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
];

export default function Layout() {
  return (
    <div className="flex h-screen overflow-hidden">
      <aside className="w-56 bg-white border-r border-gray-200 flex flex-col shrink-0">
        <div className="p-4 border-b border-gray-100">
          <h1 className="text-lg font-bold text-indigo-600">班主任AI助手</h1>
          <p className="text-xs text-gray-400 mt-1">有记忆·会成长</p>
        </div>
        <nav className="flex-1 p-3 space-y-1 overflow-y-auto">
          {navItems.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.to === '/'}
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
        <div className="p-3 border-t border-gray-100 text-xs text-gray-400 text-center">
          AI辅助生成，请审阅
        </div>
      </aside>
      <main className="flex-1 overflow-y-auto p-6">
        <Outlet />
      </main>
    </div>
  );
}
