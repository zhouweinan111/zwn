import { useState } from 'react';
import { treeholeApi } from '../api';
import { TREEHOLE_MODES } from '../types';

const MODE_DESCRIPTIONS: Record<string, string> = {
  '倾听': '我只是想找人说说话，不需要建议',
  '梳理': '帮我理一理思路，看看问题出在哪里',
  '微支持': '给我一点明天就能用的具体方法',
};

export default function TreeHole() {
  const [mode, setMode] = useState('倾听');
  const [content, setContent] = useState('');
  const [reply, setReply] = useState('');
  const [hotlineAlert, setHotlineAlert] = useState(false);
  const [sending, setSending] = useState(false);

  const handleSend = async () => {
    if (!content.trim()) return;
    setSending(true);
    setReply('');
    try {
      const data = await treeholeApi.post({ mode, content });
      setReply(data.reply);
      setHotlineAlert(data.hotline_alert);
    } catch (err: unknown) {
      alert((err as Error).message || String(err));
    } finally {
      setSending(false);
    }
  };

  return (
    <div className="max-w-2xl mx-auto">
      <h2 className="text-2xl font-bold text-gray-800 mb-2">教师情绪树洞</h2>
      <p className="text-sm text-gray-400 mb-6">一个安全的情绪出口。所有内容默认本地存储，不上传云端。</p>

      {/* Mode selection */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 mb-6">
        {TREEHOLE_MODES.map((m) => (
          <button
            key={m}
            onClick={() => { setMode(m); setReply(''); }}
            className={`p-4 rounded-xl border-2 text-left transition-colors ${
              mode === m
                ? 'border-indigo-500 bg-indigo-50'
                : 'border-gray-200 bg-white hover:border-gray-300'
            }`}
          >
            <div className="font-medium text-sm text-gray-800">{m}</div>
            <div className="text-xs text-gray-400 mt-1">{MODE_DESCRIPTIONS[m]}</div>
          </button>
        ))}
      </div>

      {/* Input */}
      <div className="bg-white rounded-xl p-6 shadow-sm border border-gray-100 mb-6">
        <div className="text-sm text-gray-500 mb-2">
          当前模式：<span className="font-medium text-indigo-600">{mode}</span>
        </div>
        <textarea
          value={content}
          onChange={(e) => setContent(e.target.value)}
          className="w-full px-4 py-3 border border-gray-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
          rows={5}
          placeholder={
            mode === '倾听' ? '今天发生了一件事，让我觉得...' :
            mode === '梳理' ? '最近有几件事困扰着我...' :
            '我希望在___方面得到一些实用的建议...'
          }
        />
        <button
          onClick={handleSend}
          disabled={sending || !content.trim()}
          className="mt-3 px-6 py-2 bg-indigo-600 text-white rounded-lg text-sm font-medium hover:bg-indigo-700 disabled:opacity-50"
        >
          {sending ? '...' : '发送'}
        </button>
      </div>

      {/* Reply */}
      {reply && (
        <div className="bg-white rounded-xl p-6 shadow-sm border border-l-4 border-l-indigo-500 border-gray-100">
          <div className="text-sm text-gray-700 whitespace-pre-wrap leading-relaxed">{reply}</div>

          {hotlineAlert && (
            <div className="mt-4 p-4 bg-red-50 rounded-lg border border-red-200">
              <p className="text-sm text-red-700 font-medium">如果你正在经历困难时刻，请知道有人可以帮助你：</p>
              <p className="text-sm text-red-600 mt-1">全国心理援助热线：400-161-9995</p>
              <p className="text-sm text-red-600">北京心理危机研究与干预中心：010-82951332</p>
            </div>
          )}

          <p className="text-xs text-gray-400 mt-4 pt-4 border-t border-gray-100">
            此回复由AI生成。对话内容仅保存在您的本地浏览器中。
          </p>
        </div>
      )}
    </div>
  );
}
