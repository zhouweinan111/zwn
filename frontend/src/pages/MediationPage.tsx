import { useState, useEffect } from 'react';
import { mediationApi, studentsApi } from '../api';
import type { Student } from '../types';
import {
  DISPUTE_TYPES, SEVERITY_LEVELS, BEHAVIOR_TYPES,
  FREQUENCY_LABELS, MEDIATION_STEPS,
} from '../types';

export default function MediationPage() {
  const [tab, setTab] = useState<'mediation' | 'discipline' | 'history'>('mediation');

  return (
    <div className="max-w-5xl mx-auto">
      <h2 className="text-2xl font-bold text-gray-800 mb-6">矛盾调解与纪律管理</h2>

      <div className="flex gap-0 mb-6 border-b border-gray-200">
        <button
          onClick={() => setTab('mediation')}
          className={`px-4 py-2 text-sm font-medium border-b-2 -mb-px transition-colors ${
            tab === 'mediation' ? 'border-indigo-600 text-indigo-600' : 'border-transparent text-gray-500'
          }`}
        >
          ⚖️ 矛盾调解
        </button>
        <button
          onClick={() => setTab('discipline')}
          className={`px-4 py-2 text-sm font-medium border-b-2 -mb-px transition-colors ${
            tab === 'discipline' ? 'border-indigo-600 text-indigo-600' : 'border-transparent text-gray-500'
          }`}
        >
          📋 纪律管理
        </button>
        <button
          onClick={() => setTab('history')}
          className={`px-4 py-2 text-sm font-medium border-b-2 -mb-px transition-colors ${
            tab === 'history' ? 'border-indigo-600 text-indigo-600' : 'border-transparent text-gray-500'
          }`}
        >
          📜 记录查询
        </button>
      </div>

      {tab === 'mediation' ? <MediationFlow /> : tab === 'discipline' ? <DisciplinePanel /> : <DisciplineHistory />}
    </div>
  );
}

/* ============ 5-Step Mediation Flow ============ */

function MediationFlow() {
  const [students, setStudents] = useState<Student[]>([]);
  const [currentStep, setCurrentStep] = useState(1);
  const [involvedIds, setInvolvedIds] = useState<number[]>([]);
  const [witnessIds, setWitnessIds] = useState<number[]>([]);
  const [disputeType, setDisputeType] = useState('');
  const [severity, setSeverity] = useState('');
  const [description, setDescription] = useState('');
  const [isFirstTime, setIsFirstTime] = useState(true);
  const [occurredDuring, setOccurredDuring] = useState('');
  const [guidance, setGuidance] = useState('');
  const [generating, setGenerating] = useState(false);
  const [stepData, setStepData] = useState<Record<number, Record<string, unknown>>>({});

  useEffect(() => { studentsApi.list().then(setStudents); }, []);

  const toggleId = (id: number, list: number[], setter: (v: number[]) => void) => {
    setter(list.includes(id) ? list.filter((x) => x !== id) : [...list, id]);
  };

  const handleGenerate = async (step: number) => {
    setGenerating(true);
    setGuidance('');
    try {
      const data = await mediationApi.guidance({
        step,
        involved_student_ids: involvedIds,
        dispute_type: disputeType,
        severity,
        description,
        witness_student_ids: witnessIds,
        is_first_time: isFirstTime,
        occurred_during: occurredDuring,
        previous_step_data: step > 1 ? stepData[step - 1] : undefined,
      });
      setGuidance(data.guidance);
      setStepData((prev) => ({ ...prev, [step]: data }));
      if (step < 5) setCurrentStep(step);
    } catch (err: unknown) {
      alert((err as Error).message || String(err));
    } finally {
      setGenerating(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Step selector */}
      <div className="flex gap-2 flex-wrap">
        {MEDIATION_STEPS.map((s) => (
          <button
            key={s.step}
            onClick={() => setCurrentStep(s.step)}
            className={`px-4 py-2 rounded-lg text-sm font-medium transition-colors ${
              currentStep === s.step
                ? 'bg-indigo-600 text-white'
                : 'bg-white border border-gray-200 text-gray-600 hover:border-indigo-300'
            }`}
          >
            {s.icon} 第{s.step}步：{s.name}
          </button>
        ))}
      </div>

      {/* Step-specific inputs */}
      {currentStep === 1 && (
        <div className="bg-white rounded-xl p-6 shadow-sm border border-gray-100 space-y-4">
          <h3 className="font-semibold text-gray-800">第一步：事件快速录入</h3>

          <div>
            <label className="block text-sm text-gray-600 mb-2">涉及学生（可多选）</label>
            <div className="flex flex-wrap gap-2">
              {students.map((s) => (
                <button key={s.id} onClick={() => toggleId(s.id, involvedIds, setInvolvedIds)}
                  className={`px-3 py-1.5 text-sm rounded-full border ${
                    involvedIds.includes(s.id) ? 'bg-indigo-600 text-white border-indigo-600' : 'bg-white text-gray-600 border-gray-200'
                  }`}>
                  {s.name}
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-sm text-gray-600 mb-1">纠纷类型</label>
              <select value={disputeType} onChange={(e) => setDisputeType(e.target.value)}
                className="w-full px-3 py-2 border border-gray-200 rounded-lg text-sm">
                <option value="">请选择</option>
                {DISPUTE_TYPES.map((t) => <option key={t} value={t}>{t}</option>)}
              </select>
            </div>
            <div>
              <label className="block text-sm text-gray-600 mb-1">严重程度</label>
              <select value={severity} onChange={(e) => setSeverity(e.target.value)}
                className="w-full px-3 py-2 border border-gray-200 rounded-lg text-sm">
                <option value="">请选择</option>
                {SEVERITY_LEVELS.map((l) => <option key={l} value={l}>{l}</option>)}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-sm text-gray-600 mb-1">发生场景</label>
              <select value={occurredDuring} onChange={(e) => setOccurredDuring(e.target.value)}
                className="w-full px-3 py-2 border border-gray-200 rounded-lg text-sm">
                <option value="">请选择</option>
                <option value="课堂">课堂</option>
                <option value="课间">课间</option>
              </select>
            </div>
            <div>
              <label className="block text-sm text-gray-600 mb-1">是否首次冲突</label>
              <select value={isFirstTime ? 'yes' : 'no'} onChange={(e) => setIsFirstTime(e.target.value === 'yes')}
                className="w-full px-3 py-2 border border-gray-200 rounded-lg text-sm">
                <option value="yes">首次发生</option>
                <option value="no">非首次</option>
              </select>
            </div>
          </div>

          <div>
            <label className="block text-sm text-gray-600 mb-1">事件描述</label>
            <textarea value={description} onChange={(e) => setDescription(e.target.value)}
              className="w-full px-3 py-2 border border-gray-200 rounded-lg text-sm" rows={3}
              placeholder="简要描述事件经过..." />
          </div>

          <div>
            <label className="block text-sm text-gray-600 mb-2">目击学生（可选）</label>
            <div className="flex flex-wrap gap-2">
              {students.map((s) => (
                <button key={s.id} onClick={() => toggleId(s.id, witnessIds, setWitnessIds)}
                  className={`px-3 py-1.5 text-sm rounded-full border ${
                    witnessIds.includes(s.id) ? 'bg-amber-600 text-white border-amber-600' : 'bg-white text-gray-600 border-gray-200'
                  }`}>
                  {s.name}
                </button>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Steps 2-5: show previous context + generate button */}
      {currentStep > 1 && (
        <div className="bg-white rounded-xl p-6 shadow-sm border border-gray-100">
          <h3 className="font-semibold text-gray-800 mb-2">
            {MEDIATION_STEPS[currentStep - 1].icon} 第{currentStep}步：{MEDIATION_STEPS[currentStep - 1].name}
          </h3>
          <p className="text-sm text-gray-500 mb-4">
            {currentStep === 2 && '让学生的情绪脑"降温"，恢复理性思考能力'}
            {currentStep === 3 && '结构化谈话引导，还原事实经过'}
            {currentStep === 4 && '引导换位思考，达成和解方案'}
            {currentStep === 5 && '生成跟进材料，让调解产生持久教育效果'}
          </p>
        </div>
      )}

      {/* Generate button */}
      <button
        onClick={() => handleGenerate(currentStep)}
        disabled={generating || involvedIds.length === 0}
        className="px-6 py-2 bg-indigo-600 text-white rounded-lg text-sm font-medium hover:bg-indigo-700 disabled:opacity-50"
      >
        {generating ? 'AI分析中...' : `生成第${currentStep}步引导`}
      </button>

      {/* Guidance result */}
      {guidance && !generating && (
        <div className="bg-white rounded-xl p-6 shadow-sm border border-l-4 border-l-indigo-500 border-gray-100">
          <div className="flex items-center justify-between mb-3">
            <span className="px-2 py-0.5 bg-indigo-50 text-indigo-600 text-xs font-medium rounded-full">
              第{currentStep}步：{MEDIATION_STEPS[currentStep - 1].name}
            </span>
            <button onClick={() => navigator.clipboard.writeText(guidance)}
              className="text-xs text-gray-400 hover:text-gray-600">复制</button>
          </div>
          <div className="text-sm text-gray-700 whitespace-pre-wrap leading-relaxed">{guidance}</div>
          <p className="text-xs text-gray-400 mt-4 pt-4 border-t border-gray-100">AI辅助生成，请审阅后使用</p>
        </div>
      )}
    </div>
  );
}

/* ============ Discipline Panel ============ */

function DisciplinePanel() {
  const [students, setStudents] = useState<Student[]>([]);
  const [studentId, setStudentId] = useState<number | null>(null);
  const [behaviorType, setBehaviorType] = useState('');
  const [description, setDescription] = useState('');
  const [frequency, setFrequency] = useState('首次');
  const [severity, setSeverity] = useState('');
  const [result, setResult] = useState<any>(null);
  const [generating, setGenerating] = useState(false);

  useEffect(() => { studentsApi.list().then(setStudents); }, []);

  const handleGenerate = async () => {
    if (!studentId) { alert('请选择学生'); return; }
    setGenerating(true);
    setResult(null);
    try {
      const data = await mediationApi.discipline({
        student_id: studentId,
        behavior_type: behaviorType,
        description,
        frequency,
        severity,
      });
      setResult(data);
    } catch (err: unknown) {
      alert((err as Error).message || String(err));
    } finally {
      setGenerating(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Input */}
      <div className="bg-white rounded-xl p-6 shadow-sm border border-gray-100 space-y-4">
        <h3 className="font-semibold text-gray-800">行为记录与合规建议</h3>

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

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          <div>
            <label className="block text-sm text-gray-600 mb-1">行为类型</label>
            <select value={behaviorType} onChange={(e) => setBehaviorType(e.target.value)}
              className="w-full px-3 py-2 border border-gray-200 rounded-lg text-sm">
              <option value="">请选择</option>
              {BEHAVIOR_TYPES.map((t) => <option key={t} value={t}>{t}</option>)}
            </select>
          </div>
          <div>
            <label className="block text-sm text-gray-600 mb-1">频率</label>
            <select value={frequency} onChange={(e) => setFrequency(e.target.value)}
              className="w-full px-3 py-2 border border-gray-200 rounded-lg text-sm">
              {FREQUENCY_LABELS.map((f) => <option key={f} value={f}>{f}</option>)}
            </select>
          </div>
          <div>
            <label className="block text-sm text-gray-600 mb-1">严重程度</label>
            <select value={severity} onChange={(e) => setSeverity(e.target.value)}
              className="w-full px-3 py-2 border border-gray-200 rounded-lg text-sm">
              <option value="">请选择</option>
              {SEVERITY_LEVELS.map((l) => <option key={l} value={l}>{l}</option>)}
            </select>
          </div>
        </div>

        <div>
          <label className="block text-sm text-gray-600 mb-1">行为描述</label>
          <textarea value={description} onChange={(e) => setDescription(e.target.value)}
            className="w-full px-3 py-2 border border-gray-200 rounded-lg text-sm" rows={2}
            placeholder="具体描述行为经过..." />
        </div>

        <button onClick={handleGenerate} disabled={generating}
          className="px-6 py-2 bg-indigo-600 text-white rounded-lg text-sm font-medium hover:bg-indigo-700 disabled:opacity-50">
          {generating ? 'AI分析中...' : '生成合规建议'}
        </button>
      </div>

      {/* Results */}
      {result && !generating && (
        <div className="space-y-4">
          {/* Compliance guardrails */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="bg-green-50 rounded-xl p-5 border border-green-100">
              <h4 className="font-semibold text-green-700 mb-2">✅ 可为清单</h4>
              {result.allowed_measures?.length > 0 ? (
                <ul className="list-disc list-inside text-sm text-green-600 space-y-1">
                  {result.allowed_measures.map((m: string, i: number) => <li key={i}>{m}</li>)}
                </ul>
              ) : (
                <p className="text-sm text-green-600">见下方行为改进计划</p>
              )}
            </div>
            <div className="bg-red-50 rounded-xl p-5 border border-red-100">
              <h4 className="font-semibold text-red-700 mb-2">🚫 不可为红线</h4>
              <ul className="list-disc list-inside text-sm text-red-600 space-y-1">
                {result.forbidden_measures?.map((m: string, i: number) => <li key={i}>{m}</li>)}
              </ul>
            </div>
          </div>

          {/* Behavior plan */}
          {result.behavior_plan && (
            <div className="bg-white rounded-xl p-6 shadow-sm border border-l-4 border-l-indigo-500 border-gray-100">
              <div className="flex items-center justify-between mb-3">
                <h4 className="font-semibold text-gray-800">行为改进计划</h4>
                <button onClick={() => navigator.clipboard.writeText(result.behavior_plan)}
                  className="text-xs text-gray-400 hover:text-gray-600">复制</button>
              </div>
              <div className="text-sm text-gray-700 whitespace-pre-wrap leading-relaxed">{result.behavior_plan}</div>
            </div>
          )}

          {result.parent_notification && (
            <div className="bg-amber-50 rounded-xl p-5 border border-amber-100">
              <h4 className="font-semibold text-amber-700 mb-2">📞 家校通报文本</h4>
              <p className="text-sm text-amber-600 whitespace-pre-wrap">{result.parent_notification}</p>
            </div>
          )}

          <p className="text-xs text-gray-400 text-center">AI辅助生成，请教师结合实际情况和学校规定执行</p>
        </div>
      )}
    </div>
  );
}

/* ============ Discipline History ============ */

function DisciplineHistory() {
  const [students, setStudents] = useState<Student[]>([]);
  const [studentId, setStudentId] = useState<number | null>(null);
  const [records, setRecords] = useState<Array<{ id: number; description: string; severity: string; created_at: string }>>([]);
  const [loading, setLoading] = useState(false);

  useEffect(() => { studentsApi.list().then(setStudents); }, []);

  const loadHistory = async (sid: number) => {
    setLoading(true);
    try {
      const data = await mediationApi.disciplineHistory(sid);
      setRecords(data);
    } catch (err: unknown) {
      alert((err as Error).message || String(err));
    } finally {
      setLoading(false);
    }
  };

  const handleSelect = (sid: number) => {
    setStudentId(sid);
    loadHistory(sid);
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap gap-2">
        {students.map((s) => (
          <button key={s.id} onClick={() => handleSelect(s.id)}
            className={`px-3 py-1.5 text-sm rounded-full border ${
              studentId === s.id ? 'bg-indigo-600 text-white border-indigo-600' : 'bg-white text-gray-600 border-gray-200'
            }`}>
            {s.name}
          </button>
        ))}
      </div>

      {loading && <div className="flex justify-center py-8"><div className="animate-spin rounded-full h-5 w-5 border-b-2 border-indigo-600" /></div>}

      {!loading && records.length === 0 && studentId && (
        <div className="text-center py-8 text-gray-400">该学生暂无纪律记录</div>
      )}

      {records.length > 0 && (
        <div className="bg-white rounded-xl shadow-sm border border-gray-100 divide-y divide-gray-50">
          {records.map((r) => (
            <div key={r.id} className="px-5 py-3 flex items-start gap-3 hover:bg-gray-50">
              <span className="shrink-0 mt-0.5">📋 纪律管理</span>
              <div className="flex-1 min-w-0">
                <p className="text-sm text-gray-700">{r.description}</p>
                {r.severity && <span className="text-xs text-gray-400">严重程度：{r.severity}</span>}
              </div>
              <span className="text-xs text-gray-400 shrink-0">
                {new Date(r.created_at).toLocaleDateString('zh-CN')}
              </span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
