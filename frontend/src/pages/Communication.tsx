import { useState, useEffect } from 'react';
import { studentsApi, parentsApi, communicationApi } from '../api';
import type { Student, Parent, CommunicationStrategy, KnowledgeBase } from '../types';
import { COMMUNICATION_TYPES } from '../types';
import { useConfirm } from '../components/ConfirmProvider';
import { useSemester } from '../contexts/SemesterContext';
import ParentContacts from './ParentContacts';

export default function Communication() {
  const { showAlert } = useConfirm();
  const { semesterId } = useSemester();
  const [mode, setMode] = useState<'reply' | 'active' | 'knowledge' | 'history' | 'contacts'>('reply');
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
  const [expandedId, setExpandedId] = useState<number | null>(null);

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
  }, [mode, semesterId]);

  useEffect(() => {
    if (selectedStudentId) {
      parentsApi.list(selectedStudentId).then(setParents);
    }
  }, [selectedStudentId]);

  const loadHistory = () => {
    communicationApi.history({ semester_id: semesterId ?? undefined }).then(setHistory).catch(() => {});
  };

  const handleReply = async () => {
    if (!incomingMsg.trim()) { showAlert('请粘贴家长消息'); return; }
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
    if (!activeStudentId) { showAlert('请选择学生'); return; }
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
          { key: 'contacts' as const, label: '📋 家长通讯录' },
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
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 mt-4">
              <div>
                <label className="block text-sm text-gray-600 mb-1">关联学生</label>
                <select value={selectedStudentId ?? ''} onChange={(e) => setSelectedStudentId(e.target.value ? Number(e.target.value) : null)}
                  className="w-full px-3 py-2 border border-gray-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500">
                  <option value="">不关联</option>
                  {students.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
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
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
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
                  {students.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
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
        <KnowledgePanel
          knowledge={knowledge}
          onRefresh={() => communicationApi.knowledgeBase().then(setKnowledge)}
        />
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
              {history.map((h, i) => {
                const isExpanded = expandedId === h.id;
                return (
                <div key={i} className="px-5 py-3 hover:bg-gray-50 cursor-pointer"
                  onClick={() => setExpandedId(isExpanded ? null : h.id)}>
                  <div className="flex items-center justify-between mb-1">
                    <span className="text-xs text-gray-400">
                      {new Date(h.created_at).toLocaleString('zh-CN')}
                    </span>
                    <div className="flex items-center gap-2">
                      <button
                        onClick={async (e) => {
                          e.stopPropagation();
                          await communicationApi.toggleStar(h.id);
                          loadHistory();
                        }}
                        className={`text-sm ${h.starred ? 'text-amber-500' : 'text-gray-300 hover:text-amber-400'}`}
                        title={h.starred ? '取消收藏' : '收藏'}
                      >
                        {h.starred ? '★' : '☆'}
                      </button>
                      <span className="text-xs text-gray-400">{h.message_type || '回复'}</span>
                    </div>
                  </div>
                  <p className="text-sm text-gray-700 line-clamp-2">{h.incoming_message}</p>
                  {h.reply_strategies?.length > 0 && (
                    <div className="mt-1 text-xs text-indigo-500">
                      {isExpanded ? '▲ ' : '▼ '}{h.reply_strategies.length} 条回复策略
                    </div>
                  )}
                  {isExpanded && h.reply_strategies?.length > 0 && (
                    <div className="mt-3 space-y-3 pl-2 border-l-2 border-indigo-100">
                      {h.reply_strategies.map((rs: any, j: number) => (
                        <div key={j} className="bg-gray-50 rounded-lg p-3">
                          <div className="flex items-center justify-between mb-2">
                            <span className="px-2 py-0.5 bg-indigo-50 text-indigo-600 text-xs font-medium rounded-full">
                              {rs.strategy || `策略 ${j + 1}`}
                            </span>
                            <button
                              onClick={(e) => {
                                e.stopPropagation();
                                navigator.clipboard.writeText(rs.reply);
                              }}
                              className="text-xs text-gray-400 hover:text-gray-600"
                            >
                              复制
                            </button>
                          </div>
                          <p className="text-sm text-gray-700 whitespace-pre-wrap leading-relaxed">{rs.reply}</p>
                        </div>
                      ))}
                      {h.selected_reply && (
                        <div className="text-xs text-gray-400 mt-1">
                          已选回复：{h.selected_reply.slice(0, 100)}...
                        </div>
                      )}
                    </div>
                  )}
                </div>
              )})}
            </div>
          )}
        </div>
      )}

      {mode === 'contacts' && <ParentContacts embedded />}
    </div>
  );
}

/* ============ Knowledge Panel ============ */

function KnowledgePanel({ knowledge, onRefresh }: { knowledge: KnowledgeBase; onRefresh: () => void }) {
  const [editing, setEditing] = useState(false);
  const [showAdd, setShowAdd] = useState<'parent_type' | 'common_scenario' | null>(null);
  const [newKey, setNewKey] = useState('');
  const [newField1, setNewField1] = useState('');
  const [newField2, setNewField2] = useState('');
  const [editId, setEditId] = useState<number | null>(null);
  const [editKey, setEditKey] = useState('');
  const [editF1, setEditF1] = useState('');
  const [editF2, setEditF2] = useState('');

  const handleDelete = async (id: number) => {
    if (!confirm('确定删除该条目？')) return;
    await communicationApi.deleteKnowledge(id);
    onRefresh();
  };

  const startEdit = (entry: { id: number; entry_key: string; field_1: string; field_2: string }) => {
    setEditId(entry.id);
    setEditKey(entry.entry_key);
    setEditF1(entry.field_1);
    setEditF2(entry.field_2);
  };

  const saveEdit = async () => {
    if (editId == null) return;
    await communicationApi.updateKnowledge(editId, { entry_key: editKey, field_1: editF1, field_2: editF2 });
    setEditId(null);
    onRefresh();
  };

  const handleAdd = async () => {
    if (!showAdd || !newKey.trim() || !newField1.trim() || !newField2.trim()) return;
    await communicationApi.createKnowledge({
      category: showAdd,
      entry_key: newKey.trim(),
      field_1: newField1.trim(),
      field_2: newField2.trim(),
    });
    setShowAdd(null);
    setNewKey('');
    setNewField1('');
    setNewField2('');
    onRefresh();
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h3 className="font-semibold text-gray-800">沟通知识库</h3>
        <button
          onClick={() => { setEditing(!editing); setEditId(null); setShowAdd(null); }}
          className={`text-sm ${editing ? 'text-indigo-600 font-medium' : 'text-gray-400 hover:text-gray-600'}`}
        >
          {editing ? '完成编辑' : '编辑'}
        </button>
      </div>

      {/* Parent Types */}
      <div className="bg-white rounded-xl p-6 shadow-sm border border-gray-100">
        <div className="flex items-center justify-between mb-4">
          <h4 className="font-medium text-gray-700">家长类型与沟通要点</h4>
          {editing && (
            <button onClick={() => setShowAdd(showAdd === 'parent_type' ? null : 'parent_type')}
              className="text-xs text-indigo-600 hover:underline">
              + 添加类型
            </button>
          )}
        </div>
        <div className="space-y-4">
          {Object.entries(knowledge.parent_types).map(([type, info]) => (
            <div key={type} className="border-b border-gray-50 last:border-0 pb-4 last:pb-0">
              {editing && editId === info.id ? (
                <div className="space-y-2">
                  <input value={editKey} onChange={(e) => setEditKey(e.target.value)}
                    className="w-full px-2 py-1 border border-gray-200 rounded text-sm" placeholder="类型名称" />
                  <input value={editF1} onChange={(e) => setEditF1(e.target.value)}
                    className="w-full px-2 py-1 border border-gray-200 rounded text-sm" placeholder="描述" />
                  <textarea value={editF2} onChange={(e) => setEditF2(e.target.value)}
                    className="w-full px-2 py-1 border border-gray-200 rounded text-sm" rows={2} placeholder="沟通要点" />
                  <div className="flex gap-2">
                    <button onClick={saveEdit} className="px-3 py-1 bg-indigo-600 text-white rounded text-xs">保存</button>
                    <button onClick={() => setEditId(null)} className="px-3 py-1 border border-gray-200 rounded text-xs">取消</button>
                  </div>
                </div>
              ) : (
                <div>
                  <div className="flex items-center gap-3 mb-2">
                    <span className="px-2 py-0.5 bg-blue-50 text-blue-600 text-xs font-medium rounded-full">{type}</span>
                    <span className="text-sm text-gray-500">{info.description}</span>
                    {editing && (
                      <div className="flex gap-1 ml-auto">
                        <button onClick={() => startEdit({ id: info.id, entry_key: type, field_1: info.description, field_2: info.tips })}
                          className="text-xs text-gray-400 hover:text-indigo-600">编辑</button>
                        <button onClick={() => handleDelete(info.id)}
                          className="text-xs text-red-400 hover:text-red-600">删除</button>
                      </div>
                    )}
                  </div>
                  <p className="text-sm text-gray-700 pl-1">{info.tips}</p>
                </div>
              )}
            </div>
          ))}
        </div>

        {/* Add new parent type form */}
        {editing && showAdd === 'parent_type' && (
          <div className="mt-4 p-4 border border-dashed border-indigo-300 rounded-lg space-y-2">
            <input value={newKey} onChange={(e) => setNewKey(e.target.value)}
              className="w-full px-2 py-1 border border-gray-200 rounded text-sm" placeholder="类型名称（如：宠溺型）" />
            <input value={newField1} onChange={(e) => setNewField1(e.target.value)}
              className="w-full px-2 py-1 border border-gray-200 rounded text-sm" placeholder="描述" />
            <textarea value={newField2} onChange={(e) => setNewField2(e.target.value)}
              className="w-full px-2 py-1 border border-gray-200 rounded text-sm" rows={2} placeholder="沟通要点" />
            <div className="flex gap-2">
              <button onClick={handleAdd} className="px-3 py-1 bg-green-600 text-white rounded text-xs">添加</button>
              <button onClick={() => setShowAdd(null)} className="px-3 py-1 border border-gray-200 rounded text-xs">取消</button>
            </div>
          </div>
        )}
      </div>

      {/* Common Scenarios */}
      <div className="bg-white rounded-xl p-6 shadow-sm border border-gray-100">
        <div className="flex items-center justify-between mb-4">
          <h4 className="font-medium text-gray-700">常见场景应对</h4>
          {editing && (
            <button onClick={() => setShowAdd(showAdd === 'common_scenario' ? null : 'common_scenario')}
              className="text-xs text-indigo-600 hover:underline">
              + 添加场景
            </button>
          )}
        </div>
        <div className="space-y-4">
          {knowledge.common_scenarios.map((sc, i) => (
            <div key={i} className="border-b border-gray-50 last:border-0 pb-4 last:pb-0">
              {editing && editId === sc.id ? (
                <div className="space-y-2">
                  <input value={editF1} onChange={(e) => setEditF1(e.target.value)}
                    className="w-full px-2 py-1 border border-gray-200 rounded text-sm" placeholder="场景描述" />
                  <textarea value={editF2} onChange={(e) => setEditF2(e.target.value)}
                    className="w-full px-2 py-1 border border-gray-200 rounded text-sm" rows={2} placeholder="应对原则" />
                  <div className="flex gap-2">
                    <button onClick={saveEdit} className="px-3 py-1 bg-indigo-600 text-white rounded text-xs">保存</button>
                    <button onClick={() => setEditId(null)} className="px-3 py-1 border border-gray-200 rounded text-xs">取消</button>
                  </div>
                </div>
              ) : (
                <div>
                  <div className="flex items-center justify-between mb-1">
                    <p className="text-sm font-medium text-gray-800">{sc.scenario}</p>
                    {editing && (
                      <div className="flex gap-1">
                        <button onClick={() => startEdit({ id: sc.id, entry_key: '', field_1: sc.scenario, field_2: sc.principle })}
                          className="text-xs text-gray-400 hover:text-indigo-600">编辑</button>
                        <button onClick={() => handleDelete(sc.id)}
                          className="text-xs text-red-400 hover:text-red-600">删除</button>
                      </div>
                    )}
                  </div>
                  <p className="text-sm text-gray-600">{sc.principle}</p>
                </div>
              )}
            </div>
          ))}
        </div>

        {/* Add new scenario form */}
        {editing && showAdd === 'common_scenario' && (
          <div className="mt-4 p-4 border border-dashed border-indigo-300 rounded-lg space-y-2">
            <input value={newField1} onChange={(e) => setNewField1(e.target.value)}
              className="w-full px-2 py-1 border border-gray-200 rounded text-sm" placeholder="场景描述（如：家长质疑作业量）" />
            <textarea value={newField2} onChange={(e) => setNewField2(e.target.value)}
              className="w-full px-2 py-1 border border-gray-200 rounded text-sm" rows={2} placeholder="应对原则" />
            <div className="flex gap-2">
              <button onClick={handleAdd} className="px-3 py-1 bg-green-600 text-white rounded text-xs">添加</button>
              <button onClick={() => setShowAdd(null)} className="px-3 py-1 border border-gray-200 rounded text-xs">取消</button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
