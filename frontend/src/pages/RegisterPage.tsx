import { useState, useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { authApi, setTokens, setCurrentUser, hasToken } from '../api';

export default function RegisterPage() {
  const navigate = useNavigate();
  const [phone, setPhone] = useState('');
  const [code, setCode] = useState('');
  const [countdown, setCountdown] = useState(0);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (hasToken()) navigate('/', { replace: true });
  }, []);

  useEffect(() => {
    if (countdown > 0) {
      const t = setTimeout(() => setCountdown(countdown - 1), 1000);
      return () => clearTimeout(t);
    }
  }, [countdown]);

  const sendCode = async () => {
    if (phone.length !== 11) { setError('请输入正确的手机号'); return; }
    setError('');
    setLoading(true);
    try {
      await authApi.sendCode(phone);
      setCountdown(60);
    } catch (e: any) {
      setError(e.message);
    } finally {
      setLoading(false);
    }
  };

  const handleRegister = async () => {
    if (phone.length !== 11 || code.length !== 6) return;
    setError('');
    setLoading(true);
    try {
      const res = await authApi.register(phone, code);
      setTokens(res.access_token, res.refresh_token);
      setCurrentUser(res.user);
      navigate('/', { replace: true });
    } catch (e: any) {
      setError(e.message);
    } finally {
      setLoading(false);
    }
  };

  const canSubmit = phone.length === 11 && code.length === 6 && !loading;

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
              type="tel"
              maxLength={11}
              value={phone}
              onChange={(e) => setPhone(e.target.value.replace(/\D/g, ''))}
              placeholder="请输入手机号"
              className="w-full px-3 py-2.5 border border-stone-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-amber-500 focus:border-transparent"
            />
          </div>

          <div>
            <label className="block text-sm text-stone-600 mb-1">验证码</label>
            <div className="flex gap-2">
              <input
                type="text"
                maxLength={6}
                value={code}
                onChange={(e) => setCode(e.target.value.replace(/\D/g, ''))}
                placeholder="6位验证码"
                className="flex-1 px-3 py-2.5 border border-stone-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-amber-500 focus:border-transparent"
                onKeyDown={(e) => { if (e.key === 'Enter' && canSubmit) handleRegister(); }}
              />
              <button
                onClick={sendCode}
                disabled={countdown > 0 || phone.length !== 11 || loading}
                className="px-4 py-2.5 bg-amber-600 text-white rounded-lg text-sm font-medium hover:bg-amber-700 disabled:opacity-50 whitespace-nowrap transition-colors"
              >
                {countdown > 0 ? `${countdown}s` : '获取验证码'}
              </button>
            </div>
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
