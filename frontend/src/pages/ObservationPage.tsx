import { useState, useEffect } from 'react';
import { observationsApi, studentsApi } from '../api';
import type { Student } from '../types';
import { OBSERVATION_TYPES } from '../types';
import { useConfirm } from '../components/ConfirmProvider';
import { useSemester } from '../contexts/SemesterContext';

export default function ObservationPage() {
  const { showAlert } = useConfirm();
  const { semesterId } = useSemester();
  const [tab, setTab] = useState<'analyze' | 'overview'>('overview');
  const [students, setStudents] = useState<Student[]>([]);

  useEffect(() => { studentsApi.list().then(setStudents); }, []);

  return (
    <div className="max-w-5xl mx-auto">
      <h2 className="text-2xl font-bold text-gray-800 mb-2">心理观察与预警辅助</h2>
      <p className="text-sm text-gray-400 mb-6">非诊断性行为观察工具。AI协助识别行为模式，教师始终保持专业判断。</p>

      <div className="flex gap-0 mb-6 border-b border-gray-200">
        <button
          onClick={() => setTab('overview')}
          className={`px-4 py-2 text-sm font-medium border-b-2 -mb-px ${
            tab === 'overview' ? 'border-indigo-600 text-indigo-600' : 'border-transparent text-gray-500'
          }`}
        >
          📊 班级概览
        </button>
        <button
          onClick={() => setTab('analyze')}
          className={`px-4 py-2 text-sm font-medium border-b-2 -mb-px ${
            tab === 'analyze' ? 'border-indigo-600 text-indigo-600' : 'border-transparent text-gray-500'
          }`}
        >
          🔍 个体分析
        </button>
      </div>

      {tab === 'overview' ? (
        <OverviewPanel students={students} semesterId={semesterId} />
      ) : (
        <AnalyzePanel students={students} showAlert={showAlert} />
      )}
    </div>
  );
}

/* ============ Overview Panel ============ */

function OverviewPanel({ students, semesterId }: { students: Student[]; semesterId: number | null }) {
  const [overview, setOverview] = useState<Array<{
    student_id: number; name: string; concern_count: number;
    character_tags: string[]; behavior_notes: string;
  }>>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    observationsApi.overview(1, semesterId ?? undefined).then((data) => {
      setOverview(data);
      setLoading(false);
    });
  }, [semesterId]);

  if (loading) {
    return <div className="flex justify-center py-12"><div className="animate-spin rounded-full h-6 w-6 border-b-2 border-indigo-600" /></div>;
  }

  return (
    <div>
      {overview.length === 0 ? (
        <div className="bg-white rounded-xl p-12 text-center border border-gray-100">
          <p className="text-gray-400">暂无需要关注的学生</p>
          <p className="text-sm text-gray-400 mt-1">当学生的"需关注"事件达到一定数量后，会在这里显示</p>
        </div>
      ) : (
        <div className="space-y-3">
          {overview.map((item) => (
            <div key={item.student_id} className="bg-white rounded-xl p-5 shadow-sm border border-gray-100 flex items-center gap-4">
              <div className={`w-10 h-10 rounded-full flex items-center justify-center text-lg font-bold shrink-0 ${
                item.concern_count >= 5 ? 'bg-red-100 text-red-600' :
                item.concern_count >= 3 ? 'bg-amber-100 text-amber-600' :
                'bg-blue-100 text-blue-600'
              }`}>
                {item.concern_count}
              </div>
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2 mb-1">
                  <span className="font-medium text-gray-800">{item.name}</span>
                  <span className={`px-2 py-0.5 text-xs rounded-full ${
                    item.concern_count >= 5 ? 'bg-red-50 text-red-600' :
                    item.concern_count >= 3 ? 'bg-amber-50 text-amber-600' :
                    'bg-blue-50 text-blue-600'
                  }`}>
                    {item.concern_count >= 5 ? '重点关注' : item.concern_count >= 3 ? '关注' : '正常'} · {item.concern_count}条事件
                  </span>
                </div>
                {item.behavior_notes && <p className="text-xs text-gray-500 truncate">{item.behavior_notes}</p>}
              </div>
              <div className="flex flex-wrap gap-1 shrink-0">
                {item.character_tags.slice(0, 3).map((t) => (
                  <span key={t} className="px-2 py-0.5 bg-gray-50 text-gray-500 text-xs rounded-full">{t}</span>
                ))}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

/* ============ Analyze Panel ============ */

function AnalyzePanel({ students, showAlert }: { students: Student[]; showAlert: (msg: string) => void }) {
  const [studentId, setStudentId] = useState<number | null>(null);
  const [observationType, setObservationType] = useState('');
  const [description, setDescription] = useState('');
  const [result, setResult] = useState<any>(null);
  const [analyzing, setAnalyzing] = useState(false);

  const handleAnalyze = async () => {
    if (!studentId) { alert('请选择学生'); return; }
    setAnalyzing(true);
    setResult(null);
    try {
      const data = await observationsApi.analyze({
        student_id: studentId,
        observation_type: observationType || undefined,
        description: description || undefined,
      });
      setResult(data);
    } catch (err: unknown) {
      alert((err as Error).message || String(err));
    } finally {
      setAnalyzing(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Input */}
      <div className="bg-white rounded-xl p-6 shadow-sm border border-gray-100 space-y-4">
        <h3 className="font-semibold text-gray-800">学生观察记录与分析</h3>

        <div>
          <label className="block text-sm text-gray-600 mb-2">选择学生</label>
          <div className="flex flex-wrap gap-2">
            {students.map((s) => (
              <button key={s.id} onClick={() => setStudentId(s.id)}
                className={`px-3 py-1.5 text-sm rounded-full border ${
                  studentId === s.id ? 'bg-indigo-600 text-white border-indigo-600' : 'bg-white text-gray-600 border-gray-200'
                }`}>
                {s.name}
              </button>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-sm text-gray-600 mb-1">观察类型（可选）</label>
            <select value={observationType} onChange={(e) => setObservationType(e.target.value)}
              className="w-full px-3 py-2 border border-gray-200 rounded-lg text-sm">
              <option value="">仅分析历史事件</option>
              {OBSERVATION_TYPES.map((t) => <option key={t} value={t}>{t}</option>)}
            </select>
          </div>
        </div>

        <div>
          <label className="block text-sm text-gray-600 mb-1">观察记录（可选）</label>
          <textarea value={description} onChange={(e) => setDescription(e.target.value)}
            className="w-full px-3 py-2 border border-gray-200 rounded-lg text-sm" rows={2}
            placeholder="记录新的观察发现..." />
        </div>

        <button onClick={handleAnalyze} disabled={analyzing}
          className="px-6 py-2 bg-indigo-600 text-white rounded-lg text-sm font-medium hover:bg-indigo-700 disabled:opacity-50">
          {analyzing ? 'AI分析中...' : '分析行为模式'}
        </button>
      </div>

      {/* Results */}
      {analyzing && (
        <div className="flex justify-center py-8">
          <div className="animate-spin rounded-full h-6 w-6 border-b-2 border-indigo-600" />
        </div>
      )}

      {result && !analyzing && (
        <div className="space-y-4">
          {/* Warning level badge */}
          <div className={`rounded-xl p-4 border ${
            result.warning_level === '重点关注' ? 'bg-red-50 border-red-200' :
            result.warning_level === '关注' ? 'bg-amber-50 border-amber-200' :
            'bg-green-50 border-green-200'
          }`}>
            <div className="flex items-center gap-3">
              <span className={`px-3 py-1 rounded-full text-sm font-medium ${
                result.warning_level === '重点关注' ? 'bg-red-100 text-red-700' :
                result.warning_level === '关注' ? 'bg-amber-100 text-amber-700' :
                'bg-green-100 text-green-700'
              }`}>
                {result.warning_level}
              </span>
              <span className="text-sm text-gray-600">
                {result.student_pinyin} · 共 {result.concern_events_count} 条需关注事件
              </span>
            </div>
          </div>

          {/* Pattern analysis */}
          {result.pattern_summary && (
            <div className="bg-white rounded-xl p-6 shadow-sm border border-gray-100">
              <h4 className="font-semibold text-gray-800 mb-3">行为模式分析</h4>
              <div className="text-sm text-gray-700 whitespace-pre-wrap leading-relaxed">
                {result.pattern_summary}
              </div>
            </div>
          )}

          {/* Events list */}
          {result.concern_events?.length > 0 && (
            <div className="bg-white rounded-xl p-6 shadow-sm border border-gray-100">
              <h4 className="font-semibold text-gray-800 mb-3">需关注事件列表</h4>
              <div className="divide-y divide-gray-50">
                {result.concern_events.map((e: { event_nature: string; description: string; created_at: string }, i: number) => (
                  <div key={i} className="py-2 flex items-start gap-3">
                    <span className="text-xs shrink-0 mt-0.5">⚠️ 需关注</span>
                    <span className="text-sm text-gray-700 flex-1">{e.description}</span>
                    <span className="text-xs text-gray-400 shrink-0">
                      {e.created_at?.slice(0, 10)}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}

          <p className="text-xs text-gray-400 text-center">AI辅助分析，非诊断性建议，请教师结合专业判断使用</p>
        </div>
      )}
    </div>
  );
}
