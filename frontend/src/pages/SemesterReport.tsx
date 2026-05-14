import { useState, useEffect } from 'react';
import { semestersApi } from '../api';
import type { Semester, SemesterReport } from '../types';
import { EVENT_NATURES } from '../types';
import { useConfirm } from '../components/ConfirmProvider';

const NATURE_COLORS: Record<string, string> = {
  '亮点': '#22c55e', '需关注': '#f59e0b', '日常': '#3b82f6',
  '家长沟通': '#8b5cf6', '纠纷调解': '#ef4444', '纪律管理': '#ec4899',
};

export default function SemesterReportPage() {
  const { showAlert } = useConfirm();
  const [semesters, setSemesters] = useState<Semester[]>([]);
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [report, setReport] = useState<SemesterReport | null>(null);
  const [loading, setLoading] = useState(false);
  const [aiLoading, setAiLoading] = useState(false);

  useEffect(() => {
    semestersApi.list().then((list) => {
      setSemesters(list);
      const active = list.find((s) => s.is_active);
      if (active) { setSelectedId(active.id); loadReport(active.id); }
    });
  }, []);

  const loadReport = async (id: number) => {
    setLoading(true); setReport(null);
    try { setReport(await semestersApi.getReport(id)); }
    catch (err: unknown) { showAlert((err as Error).message || String(err)); }
    finally { setLoading(false); }
  };

  const generateAI = async () => {
    if (!selectedId) return;
    setAiLoading(true);
    try { setReport(await semestersApi.getReport(selectedId, true)); }
    catch (err: unknown) { showAlert((err as Error).message || String(err)); }
    finally { setAiLoading(false); }
  };

  const maxCount = report ? Math.max(1, ...Object.values(report.statistics.event_nature_counts)) : 1;

  const statColors: Record<string, string> = {
    indigo: 'text-indigo-600', green: 'text-green-600', blue: 'text-blue-600',
    amber: 'text-amber-600', purple: 'text-purple-600',
  };

  return (
    <div className="max-w-5xl mx-auto">
      <div className="flex items-center justify-between mb-6">
        <div>
          <h2 className="text-2xl font-bold text-gray-800">学期发展报告</h2>
          <p className="text-sm text-gray-400 mt-1">基于学期内全部数据的自动汇总与分析</p>
        </div>
        {report && (
          <button onClick={() => selectedId && semestersApi.exportWord(selectedId)}
            className="px-4 py-2 bg-indigo-600 text-white rounded-lg text-sm font-medium hover:bg-indigo-700">
            📥 导出Word
          </button>
        )}
      </div>

      {/* Semester selector */}
      <div className="flex gap-2 mb-6 flex-wrap">
        {semesters.map((s) => (
          <button key={s.id} onClick={() => { setSelectedId(s.id); loadReport(s.id); }}
            className={`px-4 py-2 rounded-lg text-sm font-medium transition-colors ${
              selectedId === s.id ? 'bg-indigo-600 text-white' : 'bg-white border border-gray-200 text-gray-600 hover:border-indigo-300'
            }`}>
            {s.name}
          </button>
        ))}
      </div>

      {loading && (
        <div className="flex justify-center py-12">
          <div className="animate-spin rounded-full h-6 w-6 border-b-2 border-indigo-600" />
        </div>
      )}

      {report && !loading && (
        <div className="space-y-6">
          {/* Header */}
          <div className="bg-white rounded-xl p-6 shadow-sm border border-gray-100">
            <h3 className="font-semibold text-gray-800 mb-2">{report.semester.name}</h3>
            <div className="flex gap-6 text-sm text-gray-500">
              <span>📅 {report.semester.start_date} ~ {report.semester.end_date}</span>
              <span>👨‍🎓 {report.statistics.student_count} 名学生</span>
            </div>
          </div>

          {/* Statistics cards */}
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-5 gap-3">
            {[
              { label: '事件记录', value: report.statistics.total_events, color: 'indigo' },
              { label: '生成评语', value: report.statistics.total_comments, color: 'green' },
              { label: '家校沟通', value: report.statistics.total_communications, color: 'blue' },
              { label: '活动方案', value: report.statistics.total_activities, color: 'amber' },
              { label: '事件类型', value: Object.keys(report.statistics.event_nature_counts).length, color: 'purple' },
            ].map((c) => (
              <div key={c.label} className="bg-white rounded-xl p-4 shadow-sm border border-gray-100 text-center">
                <div className={`text-2xl font-bold ${statColors[c.color] || 'text-gray-600'}`}>{c.value}</div>
                <div className="text-xs text-gray-400 mt-1">{c.label}</div>
              </div>
            ))}
          </div>

          {/* Event distribution chart */}
          {Object.keys(report.statistics.event_nature_counts).length > 0 && (
            <div className="bg-white rounded-xl p-6 shadow-sm border border-gray-100">
              <h3 className="font-semibold text-gray-800 mb-4">事件分布</h3>
              <div className="space-y-3">
                {Object.entries(report.statistics.event_nature_counts).map(([nature, count]) => (
                  <div key={nature} className="flex items-center gap-3">
                    <span className="text-sm w-20 shrink-0">{EVENT_NATURES[nature] || nature}</span>
                    <div className="flex-1 bg-gray-100 rounded-full h-6 overflow-hidden">
                      <div
                        className="h-full rounded-full transition-all flex items-center justify-end pr-2"
                        style={{
                          width: `${Math.max(5, ((count as number) / maxCount) * 100)}%`,
                          backgroundColor: NATURE_COLORS[nature] || '#6b7280',
                        }}
                      >
                        <span className="text-xs text-white font-medium">{count as number}</span>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Timeline */}
          <div className="bg-white rounded-xl shadow-sm border border-gray-100">
            <div className="p-5 border-b border-gray-100">
              <h3 className="font-semibold text-gray-800">学期时间线</h3>
            </div>
            {report.timeline.length === 0 ? (
              <div className="p-10 text-center text-gray-400">本学期暂无记录</div>
            ) : (
              <div className="divide-y divide-gray-50 max-h-72 overflow-y-auto">
                {report.timeline.slice(-50).reverse().map((item, i) => (
                  <div key={i} className="px-5 py-3 flex items-start gap-3 hover:bg-gray-50">
                    <span className="shrink-0 mt-0.5">
                      {item.type === 'event' && (EVENT_NATURES[item.nature as string] || '📝')}
                      {item.type === 'comment' && '✍️'}
                      {item.type === 'communication' && '💬'}
                      {item.type === 'activity' && '🎯'}
                    </span>
                    <div className="flex-1 min-w-0">
                      {item.type === 'event' && <p className="text-sm text-gray-700">{item.description as string}</p>}
                      {item.type === 'activity' && <p className="text-sm text-gray-700">{(item.topic as string) || (item.activity_type as string)}</p>}
                      {item.type === 'comment' && <p className="text-sm text-gray-500">评语记录</p>}
                      {item.type === 'communication' && <p className="text-sm text-gray-500">家校沟通</p>}
                    </div>
                    <span className="text-xs text-gray-400 shrink-0">{new Date(item.date as string).toLocaleDateString('zh-CN')}</span>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* AI Analysis */}
          <div className="bg-white rounded-xl shadow-sm border border-gray-100">
            <div className="p-5 border-b border-gray-100 flex items-center justify-between">
              <h3 className="font-semibold text-gray-800">🤖 AI 学期分析</h3>
              {!report.ai_analysis && (
                <button onClick={generateAI} disabled={aiLoading}
                  className="px-4 py-1.5 bg-indigo-600 text-white rounded-lg text-sm hover:bg-indigo-700 disabled:opacity-50">
                  {aiLoading ? 'AI 分析中...' : '生成 AI 分析'}
                </button>
              )}
            </div>
            {aiLoading && (
              <div className="flex justify-center py-8">
                <div className="animate-spin rounded-full h-5 w-5 border-b-2 border-indigo-600" />
              </div>
            )}
            {report.ai_analysis && (
              <div className="p-6">
                <div className="prose prose-sm max-w-none text-gray-700 whitespace-pre-wrap leading-relaxed">
                  {report.ai_analysis}
                </div>
                <p className="text-xs text-gray-400 mt-4 pt-4 border-t border-gray-100">
                  AI辅助生成，请审阅后使用
                </p>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
