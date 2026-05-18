import { useState, useEffect, useCallback } from 'react';
import { adminApi } from '../../api';
import { useConfirm } from '../../components/ConfirmProvider';
import type { AdminUser } from '../../types';

export default function UserManagement() {
  const [users, setUsers] = useState<AdminUser[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(false);
  const { showConfirm } = useConfirm();

  const fetchUsers = useCallback(async () => {
    setLoading(true);
    try {
      const res = await adminApi.listUsers(search, page, 20);
      setUsers(res.items);
      setTotal(res.total);
    } catch (e: any) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  }, [search, page]);

  useEffect(() => { fetchUsers(); }, [fetchUsers]);

  const toggleRole = async (user: AdminUser) => {
    const newRole = user.role === 'admin' ? 'teacher' : 'admin';
    try {
      await adminApi.updateUser(user.id, { role: newRole });
      fetchUsers();
    } catch (e: any) {
      alert(e.message);
    }
  };

  const toggleActive = async (user: AdminUser) => {
    try {
      await adminApi.updateUser(user.id, { is_active: !user.is_active });
      fetchUsers();
    } catch (e: any) {
      alert(e.message);
    }
  };

  const handleDelete = async (user: AdminUser) => {
    const ok = await showConfirm(`确定要删除用户 ${user.phone} 吗？该用户的所有数据将被清除。`);
    if (!ok) return;
    try {
      await adminApi.deleteUser(user.id);
      fetchUsers();
    } catch (e: any) {
      alert(e.message);
    }
  };

  const totalPages = Math.ceil(total / 20);

  return (
    <div>
      <div className="mb-4">
        <input
          type="text"
          value={search}
          onChange={(e) => { setSearch(e.target.value); setPage(1); }}
          placeholder="搜索手机号..."
          className="w-full max-w-xs px-3 py-2 border border-stone-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-amber-500"
        />
      </div>

      <div className="bg-white rounded-xl border border-stone-200 overflow-hidden">
        <table className="w-full text-sm">
          <thead className="bg-stone-50 border-b border-stone-200">
            <tr>
              <th className="text-left px-4 py-3 text-stone-600 font-medium">手机号</th>
              <th className="text-left px-4 py-3 text-stone-600 font-medium">角色</th>
              <th className="text-left px-4 py-3 text-stone-600 font-medium">状态</th>
              <th className="text-left px-4 py-3 text-stone-600 font-medium">注册时间</th>
              <th className="text-left px-4 py-3 text-stone-600 font-medium">最后登录</th>
              <th className="text-right px-4 py-3 text-stone-600 font-medium">操作</th>
            </tr>
          </thead>
          <tbody>
            {loading ? (
              <tr><td colSpan={6} className="text-center py-8 text-stone-400">加载中...</td></tr>
            ) : users.length === 0 ? (
              <tr><td colSpan={6} className="text-center py-8 text-stone-400">暂无用户</td></tr>
            ) : (
              users.map((u) => (
                <tr key={u.id} className="border-t border-stone-100 hover:bg-stone-50">
                  <td className="px-4 py-3 font-medium">{u.phone}</td>
                  <td className="px-4 py-3">
                    <button
                      onClick={() => toggleRole(u)}
                      className={`px-2 py-0.5 rounded text-xs font-medium cursor-pointer ${
                        u.role === 'admin' ? 'bg-amber-100 text-amber-700' : 'bg-stone-100 text-stone-600'
                      }`}
                    >
                      {u.role === 'admin' ? '管理员' : '教师'}
                    </button>
                  </td>
                  <td className="px-4 py-3">
                    <button
                      onClick={() => toggleActive(u)}
                      className={`px-2 py-0.5 rounded text-xs font-medium cursor-pointer ${
                        u.is_active ? 'bg-green-100 text-green-700' : 'bg-red-100 text-red-700'
                      }`}
                    >
                      {u.is_active ? '启用' : '禁用'}
                    </button>
                  </td>
                  <td className="px-4 py-3 text-stone-500">{u.created_at ? new Date(u.created_at).toLocaleDateString('zh-CN') : '-'}</td>
                  <td className="px-4 py-3 text-stone-500">{u.last_login_at ? new Date(u.last_login_at).toLocaleString('zh-CN') : '从未登录'}</td>
                  <td className="px-4 py-3 text-right">
                    <button
                      onClick={() => handleDelete(u)}
                      className="text-red-500 hover:text-red-700 text-xs font-medium cursor-pointer"
                    >
                      删除
                    </button>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {totalPages > 1 && (
        <div className="flex items-center justify-between mt-4 text-sm">
          <span className="text-stone-500">共 {total} 个用户</span>
          <div className="flex gap-2">
            <button
              onClick={() => setPage(p => Math.max(1, p - 1))}
              disabled={page === 1}
              className="px-3 py-1 border border-stone-200 rounded-lg disabled:opacity-50 hover:bg-stone-50"
            >
              上一页
            </button>
            <span className="px-3 py-1 text-stone-600">第 {page} / {totalPages} 页</span>
            <button
              onClick={() => setPage(p => Math.min(totalPages, p + 1))}
              disabled={page === totalPages}
              className="px-3 py-1 border border-stone-200 rounded-lg disabled:opacity-50 hover:bg-stone-50"
            >
              下一页
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
