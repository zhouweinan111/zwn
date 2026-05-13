import { useState, useEffect } from 'react';
import { semestersApi } from '../api';
import type { Semester, SemesterReport } from '../types';
import { EVENT_NATURES } from '../types';

export default function SemesterReportPage() {
  const [semesters, setSemesters] = useState<Semester[]>([]);
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [report, setReport] = useState<SemesterReport | null>(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    semestersApi.list().then((list) => {
      setSemesters(list);
      const active = list.find((s) => s.is_active);
      if (active) {
        setSelectedId(active.id);
        loadReport(active.id);
      }
    });
  }, []);

  const loadReport = async (id: number) => {
    setLoading(true);
    setReport(null);
    try {
      const data = await semestersApi.getReport(id);
      setReport(data);
    } catch (err: unknown) {
      alert((err as Error).message || String(err));
    } finally {
      setLoading(false);
    }
  };

  const handleSelect = (id: number) => {
    setSelectedId(id);
    loadReport(id);
  };

  return (
    <div className="max-w-5xl mx-auto">
      <h2 className="text-2xl font-bold text-gray-800 mb-2">学期发展报告</h2>
      <p className="text-sm text-gray-400 mb-6">基于学期内全部事件、评语、沟通和活动记录的自动汇总</p>

      {/* Semester selector */}
      <div className="flex gap-2 mb-6 flex-wrap">
        {semesters.map((s) => (
          <button key={s.id} onClick={() => handleSelect(s.id)}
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
          {/* Semester info */}
          <div className="bg-white rounded-xl p-6 shadow-sm border border-gray-100">
            <h3 className="font-semibold text-gray-800 mb-3">{report.semester.name}</h3>
            <div className="flex gap-6 text-sm text-gray-500">
              <span>📅 {report.semester.start_date} ~ {report.semester.end_date}</span>
              <span>👨‍🎓 {report.statistics.student_count} 名学生</span>
            </div>
          </div>

          {/* Statistics */}
          <div className="grid grid-cols-5 gap-3">
            <div className="bg-white rounded-xl p-4 shadow-sm border border-gray-100 text-center">
              <div className="text-2xl font-bold text-indigo-600">{report.statistics.total_events}</div>
              <div className="text-xs text-gray-400 mt-1">事件记录</div>
            </div>
            <div className="bg-white rounded-xl p-4 shadow-sm border border-gray-100 text-center">
              <div className="text-2xl font-bold text-green-600">{report.statistics.total_comments}</div>
              <div className="text-xs text-gray-400 mt-1">生成评语</div>
            </div>
            <div className="bg-white rounded-xl p-4 shadow-sm border border-gray-100 text-center">
              <div className="text-2xl font-bold text-blue-600">{report.statistics.total_communications}</div>
              <div className="text-xs text-gray-400 mt-1">家校沟通</div>
            </div>
            <div className="bg-white rounded-xl p-4 shadow-sm border border-gray-100 text-center">
              <div className="text-2xl font-bold text-amber-600">{report.statistics.total_activities}</div>
              <div className="text-xs text-gray-400 mt-1">活动方案</div>
            </div>
            <div className="bg-white rounded-xl p-4 shadow-sm border border-gray-100 text-center">
              <div className="text-2xl font-bold text-purple-600">{Object.keys(report.statistics.event_nature_counts).length}</div>
              <div className="text-xs text-gray-400 mt-1">事件类型</div>
            </div>
          </div>

          {/* Event nature distribution */}
          {Object.keys(report.statistics.event_nature_counts).length > 0 && (
            <div className="bg-white rounded-xl p-6 shadow-sm border border-gray-100">
              <h3 className="font-semibold text-gray-800 mb-3">事件分布</h3>
              <div className="flex gap-3 flex-wrap">
                {Object.entries(report.statistics.event_nature_counts).map(([nature, count]) => (
                  <div key={nature} className="px-4 py-2 bg-gray-50 rounded-lg">
                    <span className="text-sm">{EVENT_NATURES[nature] || nature}</span>
                    <span className="ml-2 font-bold text-gray-700">{count as number}</span>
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
              <div className="divide-y divide-gray-50 max-h-96 overflow-y-auto">
                {report.timeline.map((item, i) => (
                  <div key={i} className="px-5 py-3 flex items-start gap-3 hover:bg-gray-50">
                    <span className="shrink-0 mt-0.5">
                      {item.type === 'event' && (EVENT_NATURES[item.nature as string] || '📝')}
                      {item.type === 'comment' && '✍️'}
                      {item.type === 'communication' && '💬'}
                      {item.type === 'activity' && '🎯'}
                    </span>
                    <div className="flex-1 min-w-0">
                      <span className="text-xs text-gray-400">{item.type === 'event' ? '事件' : item.type === 'comment' ? '评语' : item.type === 'communication' ? '沟通' : '活动'}</span>
                      {item.type === 'event' && <p className="text-sm text-gray-700">{item.description as string}</p>}
                      {item.type === 'activity' && <p className="text-sm text-gray-700">{(item.topic as string) || (item.activity_type as string)}</p>}
                    </div>
                    <span className="text-xs text-gray-400 shrink-0">{new Date(item.date as string).toLocaleDateString('zh-CN')}</span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
