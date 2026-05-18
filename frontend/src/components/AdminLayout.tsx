import { Outlet, NavLink } from 'react-router-dom';

export default function AdminLayout() {
  return (
    <div>
      <div className="mb-6">
        <h2 className="text-lg font-bold text-stone-800">管理后台</h2>
        <div className="flex gap-4 mt-3 border-b border-stone-200">
          <NavLink
            to="/admin/users"
            end
            className={({ isActive }) =>
              `px-3 py-2 text-sm border-b-2 transition-colors ${
                isActive ? 'border-amber-600 text-amber-700 font-medium' : 'border-transparent text-stone-500 hover:text-stone-700'
              }`
            }
          >
            用户管理
          </NavLink>
          <NavLink
            to="/admin/stats"
            end
            className={({ isActive }) =>
              `px-3 py-2 text-sm border-b-2 transition-colors ${
                isActive ? 'border-amber-600 text-amber-700 font-medium' : 'border-transparent text-stone-500 hover:text-stone-700'
              }`
            }
          >
            数据统计
          </NavLink>
        </div>
      </div>
      <Outlet />
    </div>
  );
}
