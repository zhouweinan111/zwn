import { useState, useEffect } from 'react';
import { studentsApi, commentsApi } from '../api';
import type { Student } from '../types';
import { COMMENT_STYLES } from '../types';

type Mode = 'generate' | 'history';

export default function CommentFactory() {
  const [mode, setMode] = useState<Mode>('generate');
  const [students, setStudents] = useState<Student[]>([]);
  const [selectedIds, setSelectedIds] = useState<number[]>([]);
  const [style, setStyle] = useState('温暖鼓励型');
  const [results, setResults] = useState<Array<{ student_id: number; comment: string; style: string }>>([]);
  const [generating, setGenerating] = useState(false);
  const [customInstruction, setCustomInstruction] = useState('');
  const [editingId, setEditingId] = useState<number | null>(null);

  // History
  const [historyStudentId, setHistoryStudentId] = useState<number | null>(null);
  const [commentHistory, setCommentHistory] = useState<any[]>([]);
  const [expandedId, setExpandedId] = useState<number | null>(null);

  useEffect(() => {
    studentsApi.list().then(setStudents);
  }, []);

  const fetchHistory = () => {
    if (historyStudentId) {
      commentsApi.history(historyStudentId).then(setCommentHistory).catch(() => setCommentHistory([]));
    } else {
      commentsApi.historyAll().then(setCommentHistory).catch(() => setCommentHistory([]));
    }
  };

  useEffect(() => {
    if (mode === 'history') fetchHistory();
  }, [mode, historyStudentId]);

  const toggleSelectAll = () => {
    if (selectedIds.length === students.length) {
      setSelectedIds([]);
    } else {
      setSelectedIds(students.map((s) => s.id));
    }
  };

  const toggleStudent = (id: number) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((i) => i !== id) : [...prev, id]
    );
  };

  const handleGenerate = async () => {
    if (selectedIds.length === 0) {
      alert('请选择至少一名学生');
      return;
    }
    setGenerating(true);
    setResults([]);
    try {
      const data = await commentsApi.generateBatch({
        student_ids: selectedIds,
        style,
      });
      setResults(data);
    } catch (err: unknown) {
      alert((err as Error).message || String(err));
    } finally {
      setGenerating(false);
    }
  };

  const handleGenerateSingle = async (studentId: number) => {
    setGenerating(true);
    try {
      const data = await commentsApi.generate({
        student_id: studentId,
        style,
        custom_instruction: customInstruction || undefined,
      });
      setResults((prev) => {
        const existing = prev.findIndex((r) => r.student_id === studentId);
        if (existing >= 0) {
          const copy = [...prev];
          copy[existing] = data;
          return copy;
        }
        return [...prev, data];
      });
    } catch (err: unknown) {
      alert((err as Error).message || String(err));
    } finally {
      setGenerating(false);
    }
  };

  const getStudentName = (id: number) =>
    students.find((s) => s.id === id)?.name || '';

  const copyAll = () => {
    const text = results
      .map((r) => `[${getStudentName(r.student_id)}]\n${r.comment}`)
      .join('\n\n---\n\n');
    navigator.clipboard.writeText(text);
    alert('已复制全部评语到剪贴板');
  };

  return (
    <div className="max-w-5xl mx-auto">
      <div className="flex items-center justify-between mb-6">
        <h2 className="text-2xl font-bold text-gray-800">智慧评语工厂</h2>
        <div className="flex gap-2 border-b border-gray-200">
          <button
            onClick={() => setMode('generate')}
            className={`px-4 py-2 text-sm font-medium -mb-px transition-colors ${
              mode === 'generate' ? 'border-b-2 border-indigo-600 text-indigo-600' : 'text-gray-500 hover:text-gray-700'
            }`}
          >
            生成评语
          </button>
          <button
            onClick={() => setMode('history')}
            className={`px-4 py-2 text-sm font-medium -mb-px transition-colors ${
              mode === 'history' ? 'border-b-2 border-indigo-600 text-indigo-600' : 'text-gray-500 hover:text-gray-700'
            }`}
          >
            生成记录
          </button>
        </div>
      </div>

      {mode === 'generate' && (<>
      {/* Controls */}
      <div className="bg-white rounded-xl p-6 shadow-sm border border-gray-100 mb-6">
        <div className="flex items-center gap-4 flex-wrap">
          <div>
            <label className="block text-sm text-gray-600 mb-1">评语风格</label>
            <select
              value={style}
              onChange={(e) => setStyle(e.target.value)}
              className="px-3 py-2 border border-gray-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
            >
              {COMMENT_STYLES.map((s) => (
                <option key={s} value={s}>{s}</option>
              ))}
            </select>
          </div>
          <div className="flex-1 min-w-60">
            <label className="block text-sm text-gray-600 mb-1">自定义指令（可选）</label>
            <input
              type="text"
              value={customInstruction}
              onChange={(e) => setCustomInstruction(e.target.value)}
              className="w-full px-3 py-2 border border-gray-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
              placeholder="如：重点表扬课堂表现，800字左右"
            />
          </div>
          <div className="self-end">
            <button
              onClick={handleGenerate}
              disabled={generating}
              className="px-4 py-2 bg-indigo-600 text-white rounded-lg text-sm font-medium hover:bg-indigo-700 disabled:opacity-50"
            >
              {generating ? '生成中...' : `批量生成 (${selectedIds.length})`}
            </button>
          </div>
        </div>
      </div>

      {/* Student Selection */}
      <div className="bg-white rounded-xl shadow-sm border border-gray-100 mb-6">
        <div className="flex items-center justify-between p-4 border-b border-gray-100">
          <h3 className="font-semibold text-gray-800">选择学生</h3>
          <button onClick={toggleSelectAll} className="text-sm text-indigo-600 hover:underline">
            {selectedIds.length === students.length ? '取消全选' : '全选'}
          </button>
        </div>
        <div className="p-4 flex flex-wrap gap-2">
          {students.map((s) => (
            <button
              key={s.id}
              onClick={() => toggleStudent(s.id)}
              className={`px-3 py-1.5 text-sm rounded-full border transition-colors ${
                selectedIds.includes(s.id)
                  ? 'bg-indigo-600 text-white border-indigo-600'
                  : 'bg-white text-gray-600 border-gray-200 hover:border-indigo-300'
              }`}
            >
              {s.name}
            </button>
          ))}
        </div>
      </div>

      {/* Results */}
      {results.length > 0 && (
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="font-semibold text-gray-800">生成结果</h3>
            <button onClick={copyAll} className="px-4 py-1.5 text-sm border border-gray-200 rounded-lg hover:bg-gray-50">
              复制全部
            </button>
          </div>
          {results.map((r) => (
            <div key={r.student_id} className="bg-white rounded-xl p-6 shadow-sm border border-gray-100">
              <div className="flex items-center justify-between mb-3">
                <h4 className="font-semibold text-gray-800">[{getStudentName(r.student_id)}]</h4>
                <div className="flex gap-2">
                  <button
                    onClick={() => setEditingId(editingId === r.student_id ? null : r.student_id)}
                    className="text-xs text-gray-400 hover:text-gray-600"
                  >
                    {editingId === r.student_id ? '完成编辑' : '编辑'}
                  </button>
                  <button
                    onClick={() => navigator.clipboard.writeText(r.comment)}
                    className="text-xs text-gray-400 hover:text-gray-600"
                  >
                    复制
                  </button>
                  <button
                    onClick={() => handleGenerateSingle(r.student_id)}
                    className="text-xs text-indigo-500 hover:text-indigo-700"
                  >
                    重新生成
                  </button>
                </div>
              </div>
              {editingId === r.student_id ? (
                <textarea
                  value={r.comment}
                  onChange={(e) => {
                    setResults((prev) =>
                      prev.map((item) =>
                        item.student_id === r.student_id
                          ? { ...item, comment: e.target.value }
                          : item
                      )
                    );
                  }}
                  className="w-full px-3 py-2 border border-gray-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
                  rows={6}
                />
              ) : (
                <p className="text-sm text-gray-700 whitespace-pre-wrap leading-relaxed">{r.comment}</p>
              )}
              <p className="text-xs text-gray-400 mt-3">AI辅助生成，请审阅</p>
            </div>
          ))}
        </div>
      )}
      </>)}
      {mode === 'history' && (
        <div className="space-y-6">
          {/* Student filter */}
          <div className="bg-white rounded-xl p-6 shadow-sm border border-gray-100">
            <h3 className="font-semibold text-gray-800 mb-4">
              筛选学生（不选则显示全部）
            </h3>
            <div className="flex flex-wrap gap-2">
              {historyStudentId && (
                <button
                  onClick={() => { setHistoryStudentId(null); setExpandedId(null); }}
                  className="px-3 py-1.5 text-sm rounded-full border bg-red-50 text-red-600 border-red-200 hover:bg-red-100"
                >
                  清除筛选
                </button>
              )}
              {students.map((s) => (
                <button
                  key={s.id}
                  onClick={() => {
                    setHistoryStudentId(s.id);
                    setExpandedId(null);
                  }}
                  className={`px-3 py-1.5 text-sm rounded-full border transition-colors ${
                    historyStudentId === s.id
                      ? 'bg-indigo-600 text-white border-indigo-600'
                      : 'bg-white text-gray-600 border-gray-200 hover:border-indigo-300'
                  }`}
                >
                  {s.name}
                </button>
              ))}
            </div>
          </div>

          {/* History list */}
          <div className="bg-white rounded-xl shadow-sm border border-gray-100">
            <div className="p-5 border-b border-gray-100">
              <h3 className="font-semibold text-gray-800">
                生成记录{historyStudentId ? ` — ${students.find((s) => s.id === historyStudentId)?.name || ''}` : '（全部）'}
              </h3>
            </div>
            {commentHistory.length === 0 ? (
              <div className="p-10 text-center text-gray-400">
                暂无评语生成记录
              </div>
            ) : (
              <div className="divide-y divide-gray-50 max-h-96 overflow-y-auto">
                {commentHistory.map((h: any) => {
                  const isExpanded = expandedId === h.id;
                  return (
                    <div
                      key={h.id}
                      onClick={() => setExpandedId(isExpanded ? null : h.id)}
                      className="px-5 py-3 hover:bg-gray-50 cursor-pointer"
                    >
                      <div className="flex items-center justify-between mb-1">
                        <div className="flex items-center gap-2">
                          <span className="text-xs text-gray-400">
                            {new Date(h.generated_at).toLocaleString('zh-CN')}
                          </span>
                          {!historyStudentId && (
                            <span className="text-xs font-medium text-indigo-600">
                              {getStudentName(h.student_id)}
                            </span>
                          )}
                        </div>
                        <div className="flex items-center gap-2">
                          <button
                            onClick={async (e) => {
                              e.stopPropagation();
                              await commentsApi.toggleStar(h.id);
                              fetchHistory();
                            }}
                            className={`text-sm ${h.starred ? 'text-amber-500' : 'text-gray-300 hover:text-amber-400'}`}
                            title={h.starred ? '取消收藏' : '收藏'}
                          >
                            {h.starred ? '★' : '☆'}
                          </button>
                          <span className="px-2 py-0.5 bg-indigo-50 text-indigo-600 text-xs rounded-full">
                            {h.style || '评语'}
                          </span>
                        </div>
                      </div>
                      <p className="text-sm text-gray-700 line-clamp-2">
                        {h.content?.slice(0, 120) || '(无内容)'}
                      </p>
                      <div className="mt-1 text-xs text-indigo-500">
                        {isExpanded ? '▲ 收起' : '▼ 展开完整内容'}
                      </div>
                      {isExpanded && (
                        <div className="mt-3 bg-gray-50 rounded-lg p-4">
                          <p className="text-sm text-gray-700 whitespace-pre-wrap leading-relaxed">
                            {h.content}
                          </p>
                          <div className="flex gap-2 mt-3">
                            <button
                              onClick={(e) => {
                                e.stopPropagation();
                                navigator.clipboard.writeText(h.content);
                              }}
                              className="px-3 py-1 text-xs border border-gray-200 rounded hover:bg-gray-100"
                            >
                              复制
                            </button>
                            <button
                              onClick={async (e) => {
                                e.stopPropagation();
                                if (!confirm('确定删除这条记录？')) return;
                                try {
                                  await commentsApi.deleteHistory(h.id);
                                  fetchHistory();
                                } catch (err: any) {
                                  alert(err.message);
                                }
                              }}
                              className="px-3 py-1 text-xs border border-red-200 text-red-500 rounded hover:bg-red-50"
                            >
                              删除
                            </button>
                          </div>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
