import { useState, useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { authApi, setTokens, setCurrentUser, hasToken } from '../api';

export default function RegisterPage() {
  const navigate = useNavigate();
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [password2, setPassword2] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (hasToken()) navigate('/', { replace: true });
  }, []);

  const handleRegister = async () => {
    if (password.length < 6) { setError('密码至少6位'); return; }
    if (password !== password2) { setError('两次密码不一致'); return; }
    setError('');
    setLoading(true);
    try {
      const res = await authApi.register(phone, password);
      setTokens(res.access_token, res.refresh_token);
      setCurrentUser(res.user);
      navigate('/', { replace: true });
    } catch (e: any) {
      setError(e.message);
    } finally {
      setLoading(false);
    }
  };

  const canSubmit = phone.length === 11 && password.length >= 6 && password === password2 && !loading;

  return (
    <div className="min-h-screen flex items-center justify-center bg-stone-50 px-4">
      <div className="bg-white rounded-2xl p-8 shadow-none border border-stone-200 w-full max-w-sm">
        <h1 className="text-2xl font-bold text-stone-800 mb-1 text-center">瀛怀朝夕</h1>
        <p className="text-xs text-stone-400 mb-8 text-center">创建你的账号</p>

        {error && (
          <div className="mb-4 p-3 bg-red-50 border border-red-200 rounded-lg text-sm text-red-600">
            {error}
          </div>
        )}

        <div className="space-y-4">
          <div>
            <label className="block text-sm text-stone-600 mb-1">手机号</label>
            <input
              type="tel" maxLength={11} value={phone}
              onChange={(e) => setPhone(e.target.value.replace(/\D/g, ''))}
              placeholder="请输入手机号"
              className="w-full px-3 py-2.5 border border-stone-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-amber-500 focus:border-transparent"
            />
          </div>
          <div>
            <label className="block text-sm text-stone-600 mb-1">密码</label>
            <input
              type="password" value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="至少6位密码"
              className="w-full px-3 py-2.5 border border-stone-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-amber-500 focus:border-transparent"
            />
          </div>
          <div>
            <label className="block text-sm text-stone-600 mb-1">确认密码</label>
            <input
              type="password" value={password2}
              onChange={(e) => setPassword2(e.target.value)}
              placeholder="再次输入密码"
              className="w-full px-3 py-2.5 border border-stone-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-amber-500 focus:border-transparent"
              onKeyDown={(e) => { if (e.key === 'Enter' && canSubmit) handleRegister(); }}
            />
          </div>

          <button
            onClick={handleRegister}
            disabled={!canSubmit}
            className="w-full py-2.5 bg-amber-600 text-white rounded-lg text-sm font-medium hover:bg-amber-700 disabled:opacity-50 transition-colors"
          >
            {loading ? '注册中...' : '注册'}
          </button>
        </div>

        <p className="mt-6 text-center text-sm text-stone-400">
          已有账号？
          <Link to="/login" className="text-amber-600 hover:text-amber-700 ml-1">
            去登录
          </Link>
        </p>
      </div>
    </div>
  );
}
