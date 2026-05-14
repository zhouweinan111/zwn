import { useState, useEffect } from 'react';
import { classApi } from '../api';
import type { ClassInfo } from '../types';

const PRESET_KEYWORDS = ['团结', '活泼', '好学', '创新', '自律', '互助', '进取', '包容', '勤奋', '乐观'];

export default function ClassInfoPage() {
  const [info, setInfo] = useState<ClassInfo | null>(null);
  const [editing, setEditing] = useState(false);
  const [form, setForm] = useState({
    grade: 1,
    student_count: 0,
    class_name: '',
    class_style_keywords: [] as string[],
    development_goals: '',
    resources: '',
  });
  const [kwInput, setKwInput] = useState('');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    classApi.get().then((data) => {
      if (data) {
        setInfo(data);
        setForm(data);
      } else {
        setEditing(true);
      }
      setLoading(false);
    }).catch(() => {
      setLoading(false);
      setEditing(true);
    });
  }, []);

  const addKeyword = (kw: string) => {
    const trimmed = kw.trim();
    if (!trimmed || form.class_style_keywords.includes(trimmed)) return;
    setForm({ ...form, class_style_keywords: [...form.class_style_keywords, trimmed] });
  };

  const handleSave = async () => {
    try {
      if (info) {
        const updated = await classApi.update(info.id, form);
        setInfo(updated);
      } else {
        const created = await classApi.create(form);
        setInfo(created);
      }
      setEditing(false);
    } catch (err: unknown) {
      alert((err as Error).message || String(err));
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center h-full">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-indigo-600" />
      </div>
    );
  }

  if (editing) {
    return (
      <div className="max-w-2xl mx-auto">
        <h2 className="text-2xl font-bold text-gray-800 mb-6">{info ? '编辑班级信息' : '设置班级信息'}</h2>
        <div className="bg-white rounded-xl p-6 shadow-sm border border-gray-100 space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-sm text-gray-600 mb-1">年级</label>
              <input type="number" value={form.grade} onChange={(e) => setForm({ ...form, grade: Number(e.target.value) })}
                className="w-full px-3 py-2 border border-gray-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500" />
            </div>
            <div>
              <label className="block text-sm text-gray-600 mb-1">班级人数</label>
              <input type="number" value={form.student_count} onChange={(e) => setForm({ ...form, student_count: Number(e.target.value) })}
                className="w-full px-3 py-2 border border-gray-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500" />
            </div>
            <div className="col-span-2">
              <label className="block text-sm text-gray-600 mb-1">班级名称</label>
              <input type="text" value={form.class_name} onChange={(e) => setForm({ ...form, class_name: e.target.value })}
                className="w-full px-3 py-2 border border-gray-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500" placeholder="如：三年级2班" />
            </div>
          </div>

          <div>
            <label className="block text-sm text-gray-600 mb-1">班风关键词</label>
            <div className="flex flex-wrap gap-2 mb-2">
              {PRESET_KEYWORDS.map((kw) => (
                <button key={kw} type="button"
                  onClick={() => addKeyword(kw)}
                  className={`px-3 py-1.5 text-sm rounded-full border transition-colors ${
                    form.class_style_keywords.includes(kw)
                      ? 'bg-indigo-600 text-white border-indigo-600'
                      : 'bg-white text-gray-600 border-gray-200 hover:border-indigo-300'
                  }`}>
                  {kw}
                </button>
              ))}
            </div>
            <div className="flex gap-2">
              <input type="text" value={kwInput} onChange={(e) => setKwInput(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && (e.preventDefault(), addKeyword(kwInput), setKwInput(''))}
                className="flex-1 px-3 py-2 border border-dashed border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
                placeholder="其他（自定义，回车添加）" />
              <button type="button" onClick={() => { addKeyword(kwInput); setKwInput(''); }}
                className="px-4 py-2 bg-gray-100 rounded-lg text-sm">添加</button>
            </div>
            {form.class_style_keywords.length > 0 && (
              <div className="flex flex-wrap gap-2 mt-2">
                {form.class_style_keywords.map((kw) => (
                  <span key={kw} className="px-3 py-1 bg-indigo-50 text-indigo-600 rounded-full text-sm flex items-center gap-1">
                    {kw}
                    <button onClick={() => setForm({ ...form, class_style_keywords: form.class_style_keywords.filter(k => k !== kw) })} className="text-indigo-400 hover:text-red-500">&times;</button>
                  </span>
                ))}
              </div>
            )}
          </div>

          <div>
            <label className="block text-sm text-gray-600 mb-1">发展目标</label>
            <textarea value={form.development_goals} onChange={(e) => setForm({ ...form, development_goals: e.target.value })}
              className="w-full px-3 py-2 border border-gray-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500" rows={3}
              placeholder="如：培养自主学习习惯、增强班级凝聚力..." />
          </div>
          <div>
            <label className="block text-sm text-gray-600 mb-1">可用资源</label>
            <textarea value={form.resources} onChange={(e) => setForm({ ...form, resources: e.target.value })}
              className="w-full px-3 py-2 border border-gray-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500" rows={2}
              placeholder="如：家委会活跃、教室有投影设备" />
          </div>

          <div className="flex gap-3">
            <button onClick={handleSave} className="px-6 py-2 bg-indigo-600 text-white rounded-lg text-sm font-medium hover:bg-indigo-700">保存</button>
            {info && <button onClick={() => setEditing(false)} className="px-6 py-2 border border-gray-200 rounded-lg text-sm text-gray-600 hover:bg-gray-50">取消</button>}
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-2xl mx-auto">
      <div className="flex items-center justify-between mb-6">
        <h2 className="text-2xl font-bold text-gray-800">班级信息</h2>
        <button onClick={() => setEditing(true)} className="px-4 py-2 border border-gray-200 rounded-lg text-sm hover:bg-gray-50">编辑</button>
      </div>
      {info && (
        <div className="space-y-4">
          <div className="bg-white rounded-xl p-6 shadow-sm border border-gray-100 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            <div><span className="text-gray-400 text-sm">年级</span><p className="text-lg font-semibold">{info.grade}年级</p></div>
            <div><span className="text-gray-400 text-sm">班级人数</span><p className="text-lg font-semibold">{info.student_count}人</p></div>
            <div><span className="text-gray-400 text-sm">班级名称</span><p className="text-lg font-semibold">{info.class_name || '-'}</p></div>
          </div>
          {info.class_style_keywords?.length > 0 && (
            <div className="bg-white rounded-xl p-6 shadow-sm border border-gray-100">
              <span className="text-gray-400 text-sm">班风关键词</span>
              <div className="flex flex-wrap gap-2 mt-2">
                {info.class_style_keywords.map((k) => (
                  <span key={k} className="px-3 py-1 bg-indigo-50 text-indigo-600 rounded-full text-sm">{k}</span>
                ))}
              </div>
            </div>
          )}
          {info.development_goals && (
            <div className="bg-white rounded-xl p-6 shadow-sm border border-gray-100">
              <span className="text-gray-400 text-sm">发展目标</span>
              <p className="text-gray-700 mt-1 whitespace-pre-wrap">{info.development_goals}</p>
            </div>
          )}
          {info.resources && (
            <div className="bg-white rounded-xl p-6 shadow-sm border border-gray-100">
              <span className="text-gray-400 text-sm">可用资源</span>
              <p className="text-gray-700 mt-1 whitespace-pre-wrap">{info.resources}</p>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
