import { useState, useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { authApi, setTokens, setCurrentUser, hasToken } from '../api';

export default function LoginPage() {
  const navigate = useNavigate();
  const [mode, setMode] = useState<'sms' | 'password'>('password');
  const [phone, setPhone] = useState('');
  const [code, setCode] = useState('');
  const [password, setPassword] = useState('');
  const [countdown, setCountdown] = useState(0);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [devCode, setDevCode] = useState('');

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
    setDevCode('');
    setLoading(true);
    try {
      const res = await authApi.sendCode(phone);
      setCountdown(60);
      if (res.code) setDevCode(res.code);
    } catch (e: any) {
      setError(e.message);
    } finally {
      setLoading(false);
    }
  };

  const handleLogin = async () => {
    if (phone.length !== 11) return;
    if (mode === 'sms' && code.length !== 6) return;
    if (mode === 'password' && password.length < 6) return;
    setError('');
    setLoading(true);
    try {
      const res = mode === 'sms'
        ? await authApi.loginSms(phone, code)
        : await authApi.loginPassword(phone, password);
      setTokens(res.access_token, res.refresh_token);
      setCurrentUser(res.user);
      navigate('/', { replace: true });
    } catch (e: any) {
      setError(e.message);
    } finally {
      setLoading(false);
    }
  };

  const canSubmit = phone.length === 11 && !loading && (
    mode === 'sms' ? code.length === 6 : password.length >= 6
  );

  return (
    <div className="min-h-screen flex items-center justify-center bg-stone-50 px-4">
      <div className="bg-white rounded-2xl p-8 shadow-none border border-stone-200 w-full max-w-sm">
        <h1 className="text-2xl font-bold text-stone-800 mb-1 text-center">瀛怀朝夕</h1>
        <p className="text-xs text-stone-400 mb-6 text-center">瀛怀纳山海，朝夕伴师行</p>

        {/* Tab switcher */}
        <div className="flex border-b border-stone-200 mb-6">
          <button
            onClick={() => setMode('password')}
            className={`flex-1 pb-2 text-sm font-medium border-b-2 transition-colors ${
              mode === 'password' ? 'border-amber-600 text-amber-700' : 'border-transparent text-stone-400 hover:text-stone-600'
            }`}
          >
            密码登录
          </button>
          <button
            onClick={() => setMode('sms')}
            className={`flex-1 pb-2 text-sm font-medium border-b-2 transition-colors ${
              mode === 'sms' ? 'border-amber-600 text-amber-700' : 'border-transparent text-stone-400 hover:text-stone-600'
            }`}
          >
            验证码登录
          </button>
        </div>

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

          {mode === 'sms' ? (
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
                  onKeyDown={(e) => { if (e.key === 'Enter' && canSubmit) handleLogin(); }}
                />
                <button
                  onClick={sendCode}
                  disabled={countdown > 0 || phone.length !== 11 || loading}
                  className="px-4 py-2.5 bg-amber-600 text-white rounded-lg text-sm font-medium hover:bg-amber-700 disabled:opacity-50 whitespace-nowrap transition-colors"
                >
                  {countdown > 0 ? `${countdown}s` : '获取验证码'}
                </button>
              </div>
              {devCode && (
                <div className="mt-2 p-2 bg-amber-50 border border-amber-200 rounded text-xs text-amber-700 text-center font-mono">
                  DEV: {devCode}
                </div>
              )}
            </div>
          ) : (
            <div>
              <label className="block text-sm text-stone-600 mb-1">密码</label>
              <input
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="请输入密码"
                className="w-full px-3 py-2.5 border border-stone-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-amber-500 focus:border-transparent"
                onKeyDown={(e) => { if (e.key === 'Enter' && canSubmit) handleLogin(); }}
              />
            </div>
          )}

          <button
            onClick={handleLogin}
            disabled={!canSubmit}
            className="w-full py-2.5 bg-amber-600 text-white rounded-lg text-sm font-medium hover:bg-amber-700 disabled:opacity-50 transition-colors"
          >
            {loading ? '登录中...' : '登录'}
          </button>
        </div>

        <p className="mt-6 text-center text-sm text-stone-400">
          还没有账号？
          <Link to="/register" className="text-amber-600 hover:text-amber-700 ml-1">
            立即注册
          </Link>
        </p>
      </div>
    </div>
  );
}
