import { useState, useEffect } from 'react';
import { studentsApi, parentsApi, communicationApi } from '../api';
import type { Student, Parent, CommunicationStrategy, KnowledgeBase } from '../types';
import { COMMUNICATION_TYPES } from '../types';

export default function Communication() {
  const [mode, setMode] = useState<'reply' | 'active' | 'knowledge' | 'history'>('reply');
  const [history, setHistory] = useState<any[]>([]);
  const [students, setStudents] = useState<Student[]>([]);
  const [parents, setParents] = useState<Parent[]>([]);

  // Reply mode
  const [incomingMsg, setIncomingMsg] = useState('');
  const [selectedStudentId, setSelectedStudentId] = useState<number | null>(null);
  const [selectedParentId, setSelectedParentId] = useState<number | null>(null);
  const [contextNotes, setContextNotes] = useState('');
  const [strategies, setStrategies] = useState<CommunicationStrategy[]>([]);
  const [generating, setGenerating] = useState(false);

  // Active mode
  const [activeType, setActiveType] = useState('报喜型');
  const [activeTopic, setActiveTopic] = useState('');
  const [activeStudentId, setActiveStudentId] = useState<number | null>(null);
  const [activeResult, setActiveResult] = useState('');

  // Knowledge base
  const [knowledge, setKnowledge] = useState<KnowledgeBase | null>(null);

  useEffect(() => {
    studentsApi.list().then(setStudents);
    communicationApi.knowledgeBase().then(setKnowledge);
  }, []);

  useEffect(() => {
    if (mode === 'history') loadHistory();
  }, [mode]);

  useEffect(() => {
    if (selectedStudentId) {
      parentsApi.list(selectedStudentId).then(setParents);
    }
  }, [selectedStudentId]);

  const loadHistory = () => {
    communicationApi.history().then(setHistory).catch(() => {});
  };

  const handleReply = async () => {
    if (!incomingMsg.trim()) { alert('请粘贴家长消息'); return; }
    setGenerating(true);
    setStrategies([]);
    try {
      const data = await communicationApi.reply({
        incoming_message: incomingMsg,
        student_id: selectedStudentId ?? undefined,
        parent_id: selectedParentId ?? undefined,
        context_notes: contextNotes || undefined,
      });
      setStrategies(data.strategies);
    } catch (err: unknown) {
      alert((err as Error).message || String(err));
    } finally {
      setGenerating(false);
    }
  };

  const handleActive = async () => {
    if (!activeStudentId) { alert('请选择学生'); return; }
    setGenerating(true);
    try {
      const data = await communicationApi.active({
        student_id: activeStudentId,
        message_type: activeType,
        topic: activeTopic,
      });
      setActiveResult(data.message);
    } catch (err: unknown) {
      alert((err as Error).message || String(err));
    } finally {
      setGenerating(false);
    }
  };

  return (
    <div className="max-w-5xl mx-auto">
      <h2 className="text-2xl font-bold text-gray-800 mb-6">家校沟通智囊</h2>

      {/* Mode Tabs */}
      <div className="flex gap-0 mb-6 border-b border-gray-200">
        {[
          { key: 'reply' as const, label: '💬 回复家长消息' },
          { key: 'active' as const, label: '📢 主动沟通' },
          { key: 'knowledge' as const, label: '📚 沟通知识库' },
          { key: 'history' as const, label: '📋 沟通记录' },
        ].map((m) => (
          <button
            key={m.key}
            onClick={() => setMode(m.key)}
            className={`px-4 py-2 text-sm font-medium border-b-2 -mb-px transition-colors ${
              mode === m.key ? 'border-indigo-600 text-indigo-600' : 'border-transparent text-gray-500 hover:text-gray-700'
            }`}
          >
            {m.label}
          </button>
        ))}
      </div>

      {mode === 'reply' && (
        <div className="space-y-6">
          <div className="bg-white rounded-xl p-6 shadow-sm border border-gray-100">
            <h3 className="font-semibold text-gray-800 mb-4">粘贴家长消息</h3>
            <textarea
              value={incomingMsg}
              onChange={(e) => setIncomingMsg(e.target.value)}
              className="w-full px-3 py-2 border border-gray-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
              rows={4}
              placeholder="请将家长的消息粘贴到这里（微信/钉钉/短信等）..."
            />
            <div className="grid grid-cols-3 gap-4 mt-4">
              <div>
                <label className="block text-sm text-gray-600 mb-1">关联学生</label>
                <select value={selectedStudentId ?? ''} onChange={(e) => setSelectedStudentId(e.target.value ? Number(e.target.value) : null)}
                  className="w-full px-3 py-2 border border-gray-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500">
                  <option value="">不关联</option>
                  {students.map((s) => <option key={s.id} value={s.id}>{s.pinyin_initials}</option>)}
                </select>
              </div>
              <div>
                <label className="block text-sm text-gray-600 mb-1">关联家长</label>
                <select value={selectedParentId ?? ''} onChange={(e) => setSelectedParentId(e.target.value ? Number(e.target.value) : null)}
                  className="w-full px-3 py-2 border border-gray-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500">
                  <option value="">不关联</option>
                  {parents.map((p) => <option key={p.id} value={p.id}>{p.relation_type} ({p.education_style})</option>)}
                </select>
              </div>
              <div>
                <label className="block text-sm text-gray-600 mb-1">教师备注</label>
                <input type="text" value={contextNotes} onChange={(e) => setContextNotes(e.target.value)}
                  className="w-full px-3 py-2 border border-gray-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
                  placeholder="附加背景信息..." />
              </div>
            </div>
            <button onClick={handleReply} disabled={generating}
              className="mt-4 px-6 py-2 bg-indigo-600 text-white rounded-lg text-sm font-medium hover:bg-indigo-700 disabled:opacity-50">
              {generating ? 'AI分析中...' : '生成回复策略'}
            </button>
          </div>

          {strategies.length > 0 && (
            <div className="space-y-4">
              <h3 className="font-semibold text-gray-800">AI回复建议</h3>
              {strategies.map((s, i) => (
                <div key={i} className="bg-white rounded-xl p-6 shadow-sm border border-gray-100">
                  <div className="flex items-center justify-between mb-3">
                    <span className="px-2 py-0.5 bg-indigo-50 text-indigo-600 text-xs font-medium rounded-full">
                      {s.strategy}
                    </span>
                    <button onClick={() => navigator.clipboard.writeText(s.reply)}
                      className="text-xs text-gray-400 hover:text-gray-600">复制</button>
                  </div>
                  <p className="text-sm text-gray-700 whitespace-pre-wrap leading-relaxed">{s.reply}</p>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {mode === 'active' && (
        <div className="space-y-6">
          <div className="bg-white rounded-xl p-6 shadow-sm border border-gray-100">
            <h3 className="font-semibold text-gray-800 mb-4">生成主动沟通文案</h3>
            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="block text-sm text-gray-600 mb-1">沟通类型</label>
                <select value={activeType} onChange={(e) => setActiveType(e.target.value)}
                  className="w-full px-3 py-2 border border-gray-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500">
                  {COMMUNICATION_TYPES.map((t) => <option key={t} value={t}>{t}</option>)}
                </select>
              </div>
              <div>
                <label className="block text-sm text-gray-600 mb-1">关联学生</label>
                <select value={activeStudentId ?? ''} onChange={(e) => setActiveStudentId(e.target.value ? Number(e.target.value) : null)}
                  className="w-full px-3 py-2 border border-gray-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500">
                  <option value="">请选择</option>
                  {students.map((s) => <option key={s.id} value={s.id}>{s.pinyin_initials}</option>)}
                </select>
              </div>
            </div>
            <div className="mt-4">
              <label className="block text-sm text-gray-600 mb-1">沟通主题</label>
              <input type="text" value={activeTopic} onChange={(e) => setActiveTopic(e.target.value)}
                className="w-full px-3 py-2 border border-gray-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
                placeholder="如：孩子最近进步明显" />
            </div>
            <button onClick={handleActive} disabled={generating}
              className="mt-4 px-6 py-2 bg-indigo-600 text-white rounded-lg text-sm font-medium hover:bg-indigo-700 disabled:opacity-50">
              {generating ? '生成中...' : '生成文案'}
            </button>
          </div>
          {activeResult && (
            <div className="bg-white rounded-xl p-6 shadow-sm border border-gray-100">
              <div className="flex items-center justify-between mb-3">
                <span className="px-2 py-0.5 bg-green-50 text-green-600 text-xs font-medium rounded-full">{activeType}</span>
                <button onClick={() => navigator.clipboard.writeText(activeResult)}
                  className="text-xs text-gray-400 hover:text-gray-600">复制</button>
              </div>
              <p className="text-sm text-gray-700 whitespace-pre-wrap leading-relaxed">{activeResult}</p>
              <p className="text-xs text-gray-400 mt-3">AI辅助生成，请审阅</p>
            </div>
          )}
        </div>
      )}

      {mode === 'knowledge' && knowledge && (
        <div className="space-y-6">
          <div className="bg-white rounded-xl p-6 shadow-sm border border-gray-100">
            <h3 className="font-semibold text-gray-800 mb-4">家长类型与沟通要点</h3>
            <div className="space-y-4">
              {Object.entries(knowledge.parent_types).map(([type, info]) => (
                <div key={type} className="border-b border-gray-50 last:border-0 pb-4 last:pb-0">
                  <div className="flex items-center gap-3 mb-2">
                    <span className="px-2 py-0.5 bg-blue-50 text-blue-600 text-xs font-medium rounded-full">{type}</span>
                    <span className="text-sm text-gray-500">{info.description}</span>
                  </div>
                  <p className="text-sm text-gray-700 pl-1">{info.tips}</p>
                </div>
              ))}
            </div>
          </div>
          <div className="bg-white rounded-xl p-6 shadow-sm border border-gray-100">
            <h3 className="font-semibold text-gray-800 mb-4">常见场景应对</h3>
            <div className="space-y-4">
              {knowledge.common_scenarios.map((sc, i) => (
                <div key={i} className="border-b border-gray-50 last:border-0 pb-4 last:pb-0">
                  <p className="text-sm font-medium text-gray-800 mb-1">{sc.scenario}</p>
                  <p className="text-sm text-gray-600">{sc.principle}</p>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {mode === 'history' && (
        <div className="bg-white rounded-xl shadow-sm border border-gray-100">
          <div className="p-5 border-b border-gray-100 flex items-center justify-between">
            <h3 className="font-semibold text-gray-800">沟通记录</h3>
            <button onClick={loadHistory} className="text-sm text-indigo-600 hover:underline">刷新</button>
          </div>
          {history.length === 0 ? (
            <div className="p-10 text-center text-gray-400">
              暂无沟通记录
            </div>
          ) : (
            <div className="divide-y divide-gray-50 max-h-96 overflow-y-auto">
              {history.map((h, i) => (
                <div key={i} className="px-5 py-3 hover:bg-gray-50">
                  <div className="flex items-center justify-between mb-1">
                    <span className="text-xs text-gray-400">
                      {new Date(h.created_at).toLocaleString('zh-CN')}
                    </span>
                    <span className="text-xs text-gray-400">{h.message_type || '回复'}</span>
                  </div>
                  <p className="text-sm text-gray-700 line-clamp-2">{h.incoming_message}</p>
                  {h.reply_strategies?.length > 0 && (
                    <div className="mt-1 text-xs text-indigo-500">
                      {h.reply_strategies.length} 条回复策略
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
