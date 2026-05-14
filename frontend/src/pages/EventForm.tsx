import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { eventsApi, studentsApi } from '../api';
import type { Student } from '../types';
import { EVENT_NATURES, EVENT_TYPES } from '../types';

export default function EventForm() {
  const navigate = useNavigate();
  const [students, setStudents] = useState<Student[]>([]);
  const [form, setForm] = useState({
    student_id: null as number | null,
    parent_id: null as number | null,
    event_type: '个体',
    event_nature: '日常',
    description: '',
    severity: '',
    related_student_ids: [] as number[],
  });
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    studentsApi.list().then(setStudents);
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.description.trim()) {
      alert('请输入事件描述');
      return;
    }
    setSaving(true);
    try {
      await eventsApi.create(form);
      navigate('/events');
    } catch (err: unknown) {
      alert((err as Error).message || String(err));
      setSaving(false);
    }
  };

  const toggleRelated = (id: number) => {
    setForm((prev) => ({
      ...prev,
      related_student_ids: prev.related_student_ids.includes(id)
        ? prev.related_student_ids.filter((i) => i !== id)
        : [...prev.related_student_ids, id],
    }));
  };

  return (
    <div className="max-w-2xl mx-auto">
      <h2 className="text-2xl font-bold text-gray-800 mb-6">随手记 📝</h2>
      <p className="text-sm text-gray-400 mb-6">
        使用拼音缩写，避免输入真实姓名。系统会智能提醒可能的隐私信息。
      </p>
      <form onSubmit={handleSubmit} className="space-y-6">
        {/* Step 1: Select Student */}
        <div className="bg-white rounded-xl p-6 shadow-sm border border-gray-100">
          <h3 className="font-semibold text-gray-800 mb-3">第一步：选择关联对象</h3>
          <div className="mb-3">
            <label className="block text-sm text-gray-600 mb-2">关联学生（可选）</label>
            <select
              value={form.student_id ?? ''}
              onChange={(e) => setForm({ ...form, student_id: e.target.value ? Number(e.target.value) : null })}
              className="w-full px-3 py-2 border border-gray-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
            >
              <option value="">不关联特定学生</option>
              {students.map((s) => (
                <option key={s.id} value={s.id}>{s.name}</option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-sm text-gray-600 mb-2">关联其他学生（如多人事件）</label>
            <div className="flex flex-wrap gap-2">
              {students.filter(s => s.id !== form.student_id).map((s) => (
                <button
                  key={s.id}
                  type="button"
                  onClick={() => toggleRelated(s.id)}
                  className={`px-3 py-1 text-sm rounded-full border transition-colors ${
                    form.related_student_ids.includes(s.id)
                      ? 'bg-indigo-600 text-white border-indigo-600'
                      : 'bg-white text-gray-600 border-gray-200 hover:border-indigo-300'
                  }`}
                >
                  {s.name}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Step 2: Event Nature */}
        <div className="bg-white rounded-xl p-6 shadow-sm border border-gray-100">
          <h3 className="font-semibold text-gray-800 mb-3">第二步：选择事件性质</h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
            {Object.entries(EVENT_NATURES).map(([key, label]) => (
              <button
                key={key}
                type="button"
                onClick={() => setForm({ ...form, event_nature: key })}
                className={`px-3 py-2.5 text-sm rounded-lg border transition-colors text-left ${
                  form.event_nature === key
                    ? 'bg-indigo-600 text-white border-indigo-600'
                    : 'bg-white text-gray-600 border-gray-200 hover:border-indigo-300'
                }`}
              >
                {label}
              </button>
            ))}
          </div>
          <div className="mt-3">
            <label className="block text-sm text-gray-600 mb-2">事件类型</label>
            <select
              value={form.event_type}
              onChange={(e) => setForm({ ...form, event_type: e.target.value })}
              className="w-full px-3 py-2 border border-gray-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
            >
              {Object.entries(EVENT_TYPES).map(([key, label]) => (
                <option key={key} value={key}>{label}</option>
              ))}
            </select>
          </div>
        </div>

        {/* Step 3: Description */}
        <div className="bg-white rounded-xl p-6 shadow-sm border border-gray-100">
          <h3 className="font-semibold text-gray-800 mb-3">第三步：描述事件</h3>
          <textarea
            value={form.description}
            onChange={(e) => setForm({ ...form, description: e.target.value })}
            className="w-full px-3 py-2 border border-gray-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
            rows={5}
            placeholder="请简要描述事件经过（使用拼音缩写代替真实姓名）..."
            required
          />
          <p className="text-xs text-gray-400 mt-1">
            支持语音转文字（将在后续版本实现）
          </p>
        </div>

        <div className="flex gap-3">
          <button
            type="submit"
            disabled={saving}
            className="px-6 py-2 bg-indigo-600 text-white rounded-lg text-sm font-medium hover:bg-indigo-700 disabled:opacity-50"
          >
            {saving ? '保存中...' : '保存事件'}
          </button>
          <button
            type="button"
            onClick={() => navigate('/events')}
            className="px-6 py-2 border border-gray-200 rounded-lg text-sm text-gray-600 hover:bg-gray-50"
          >
            取消
          </button>
        </div>
      </form>
    </div>
  );
}
