import { useState, useEffect } from 'react';
import { activitiesApi } from '../api';
import { ACTIVITY_TYPES } from '../types';

export default function ActivityDesign() {
  const [tab, setTab] = useState<'generate' | 'history'>('generate');
  const [activityType, setActivityType] = useState('班会');
  const [topic, setTopic] = useState('');
  const [customNotes, setCustomNotes] = useState('');
  const [plan, setPlan] = useState('');
  const [generating, setGenerating] = useState(false);

  // History state
  const [history, setHistory] = useState<Array<{ id: number; activity_type: string; topic: string; generated_at: string; plan_preview: string }>>([]);
  const [selectedPlan, setSelectedPlan] = useState<{ id: number; plan: string } | null>(null);

  const loadHistory = () => {
    activitiesApi.history().then(setHistory).catch(() => {});
  };

  useEffect(() => { if (tab === 'history') loadHistory(); }, [tab]);

  const handleGenerate = async () => {
    setGenerating(true);
    setPlan('');
    try {
      const data = await activitiesApi.generate({
        activity_type: activityType,
        topic: topic || undefined,
        custom_notes: customNotes || undefined,
      });
      setPlan(data.plan);
    } catch (err: unknown) {
      alert((err as Error).message || String(err));
    } finally {
      setGenerating(false);
    }
  };

  const handleViewPlan = async (id: number) => {
    try {
      const data = await activitiesApi.getPlan(id);
      setSelectedPlan({ id: data.id, plan: data.plan });
    } catch (err: unknown) {
      alert((err as Error).message || String(err));
    }
  };

  return (
    <div className="max-w-5xl mx-auto">
      <h2 className="text-2xl font-bold text-gray-800 mb-6">活动设计系统</h2>

      <div className="flex gap-0 mb-6 border-b border-gray-200">
        <button onClick={() => setTab('generate')}
          className={`px-4 py-2 text-sm font-medium border-b-2 -mb-px ${tab === 'generate' ? 'border-indigo-600 text-indigo-600' : 'border-transparent text-gray-500'}`}>
          ✨ 设计新活动
        </button>
        <button onClick={() => setTab('history')}
          className={`px-4 py-2 text-sm font-medium border-b-2 -mb-px ${tab === 'history' ? 'border-indigo-600 text-indigo-600' : 'border-transparent text-gray-500'}`}>
          📋 历史方案
        </button>
      </div>

      {tab === 'generate' ? (
        <>
          {/* Input Card */}
          <div className="bg-white rounded-xl p-6 shadow-sm border border-gray-100 mb-6">
            <h3 className="font-semibold text-gray-800 mb-4">设计新活动</h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 mb-4">
              <div>
                <label className="block text-sm text-gray-600 mb-1">活动类型</label>
                <select value={activityType} onChange={(e) => setActivityType(e.target.value)}
                  className="w-full px-3 py-2 border border-gray-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500">
                  {ACTIVITY_TYPES.map((t) => <option key={t} value={t}>{t}</option>)}
                </select>
              </div>
              <div>
                <label className="block text-sm text-gray-600 mb-1">活动主题（可选）</label>
                <input type="text" value={topic} onChange={(e) => setTopic(e.target.value)}
                  className="w-full px-3 py-2 border border-gray-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
                  placeholder="留空则由AI根据班级情况推荐" />
              </div>
            </div>
            <div className="mb-4">
              <label className="block text-sm text-gray-600 mb-1">特别要求（可选）</label>
              <textarea value={customNotes} onChange={(e) => setCustomNotes(e.target.value)}
                className="w-full px-3 py-2 border border-gray-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
                rows={2} placeholder="如：需要加入亲子互动环节、控制在40分钟内..." />
            </div>
            <button onClick={handleGenerate} disabled={generating}
              className="px-6 py-2 bg-indigo-600 text-white rounded-lg text-sm font-medium hover:bg-indigo-700 disabled:opacity-50">
              {generating ? 'AI设计中...' : '生成活动方案'}
            </button>
          </div>

          {generating && (
            <div className="bg-white rounded-xl p-12 shadow-sm border border-gray-100 text-center">
              <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-indigo-600 mx-auto mb-4" />
              <p className="text-gray-500 text-sm">AI正在生成活动方案...</p>
            </div>
          )}

          {plan && !generating && (
            <div className="bg-white rounded-xl p-6 shadow-sm border border-gray-100">
              <div className="flex items-center justify-between mb-4">
                <h3 className="font-semibold text-gray-800">生成结果</h3>
                <button onClick={() => navigator.clipboard.writeText(plan)}
                  className="px-3 py-1.5 text-sm border border-gray-200 rounded-lg text-gray-600 hover:bg-gray-50">复制全文</button>
              </div>
              <div className="prose prose-sm max-w-none text-gray-700 whitespace-pre-wrap leading-relaxed">{plan}</div>
              <p className="text-xs text-gray-400 mt-4 pt-4 border-t border-gray-100">AI辅助生成，请审阅后使用 · 已自动保存</p>
            </div>
          )}
        </>
      ) : (
        <>
          {selectedPlan ? (
            <div className="bg-white rounded-xl p-6 shadow-sm border border-gray-100">
              <button onClick={() => setSelectedPlan(null)}
                className="text-sm text-indigo-600 hover:underline mb-4 inline-block">&larr; 返回列表</button>
              <div className="prose prose-sm max-w-none text-gray-700 whitespace-pre-wrap leading-relaxed">{selectedPlan.plan}</div>
            </div>
          ) : history.length === 0 ? (
            <div className="bg-white rounded-xl p-12 text-center border border-gray-100">
              <p className="text-gray-400">暂无历史方案</p>
              <p className="text-sm text-gray-400 mt-1">生成活动方案后会自动保存在这里</p>
            </div>
          ) : (
            <div className="space-y-3">
              {history.map((item) => (
                <div key={item.id} className="bg-white rounded-xl p-5 shadow-sm border border-gray-100 hover:shadow-md transition-shadow">
                  <div className="flex items-center justify-between mb-2">
                    <span className="px-2 py-0.5 bg-indigo-50 text-indigo-600 text-xs rounded-full">{item.activity_type}</span>
                    <div className="flex items-center gap-2">
                      <button
                        onClick={async (e) => {
                          e.stopPropagation();
                          await activitiesApi.toggleStar(item.id);
                          loadHistory();
                        }}
                        className={`text-sm ${(item as any).starred ? 'text-amber-500' : 'text-gray-300 hover:text-amber-400'}`}
                        title={(item as any).starred ? '取消收藏' : '收藏'}
                      >
                        {(item as any).starred ? '★' : '☆'}
                      </button>
                      <span className="text-xs text-gray-400">{new Date(item.generated_at).toLocaleDateString('zh-CN')}</span>
                    </div>
                  </div>
                  <div onClick={() => handleViewPlan(item.id)} className="cursor-pointer">
                    <h4 className="font-medium text-gray-800">{item.topic}</h4>
                    <p className="text-sm text-gray-500 mt-1 line-clamp-2">{item.plan_preview}</p>
                  </div>
                </div>
              ))}
            </div>
          )}
        </>
      )}
    </div>
  );
}
