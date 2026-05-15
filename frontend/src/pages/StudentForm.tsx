import { useState, useEffect } from 'react';
import { useParams, useNavigate, Link } from 'react-router-dom';
import { studentsApi, parentsApi, importApi } from '../api';
import type { Parent } from '../types';
import { CHARACTER_TAGS, INTEREST_OPTIONS, EDUCATION_STYLES } from '../types';

const AVAILABILITY_OPTIONS = ['工作日有空', '周末有空', '线上', '线下', '可担任家长志愿者'];
const SOCIAL_TAG_OPTIONS = ['朋友多', '偏独处', '容易冲突', '受欢迎', '被边缘化倾向'];

interface ParentDraft {
  id?: number;
  name: string;
  relation_type: string;
  education_style: string;
  communication_notes: string;
  availability: string[];
  _deleted?: boolean;
}

function emptyParent(): ParentDraft {
  return {
    name: '',
    relation_type: '',
    education_style: '',
    communication_notes: '',
    availability: [],
  };
}

export default function StudentForm() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const isEdit = Boolean(id);

  const [form, setForm] = useState({
    name: '',
    gender: '',
    role: '',
    character_tags: [] as string[],
    interests: [] as string[],
    learning_profile: {} as Record<string, string>,
    social_tags: [] as string[],
    behavior_notes: '',
    special_needs: '',
  });

  const [parents, setParents] = useState<ParentDraft[]>([]);
  const [showParentForm, setShowParentForm] = useState(false);

  // Custom input states for "其他"
  const [customTag, setCustomTag] = useState('');
  const [customInterest, setCustomInterest] = useState('');
  const [customSocial, setCustomSocial] = useState('');
  const [customAvailability, setCustomAvailability] = useState<Record<number, string>>({});

  const [learningKey, setLearningKey] = useState('');
  const [learningValue, setLearningValue] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (id) {
      Promise.all([
        studentsApi.get(Number(id)),
        parentsApi.list(Number(id)),
      ]).then(([s, parentList]) => {
        setForm({
          name: s.name,
          gender: s.gender,
          role: s.role,
          character_tags: s.character_tags || [],
          interests: s.interests || [],
          learning_profile: s.learning_profile || {},
          social_tags: s.social_tags || [],
          behavior_notes: s.behavior_notes,
          special_needs: s.special_needs,
        });
        setParents(parentList.map((p: Parent) => ({
          id: p.id,
          name: p.name,
          relation_type: p.relation_type,
          education_style: p.education_style,
          communication_notes: p.communication_notes,
          availability: p.availability || [],
        })));
      });
    }
  }, [id]);

  const toggleTag = (field: string, tag: string) => {
    setForm((prev) => {
      const list = prev[field as keyof typeof prev] as string[];
      return {
        ...prev,
        [field]: list.includes(tag) ? list.filter((t) => t !== tag) : [...list, tag],
      };
    });
  };

  const addCustomTag = (field: string, value: string, setter: (v: string) => void) => {
    const trimmed = value.trim();
    if (!trimmed) return;
    setForm((prev) => {
      const list = prev[field as keyof typeof prev] as string[];
      if (list.includes(trimmed)) return prev;
      return { ...prev, [field]: [...list, trimmed] };
    });
    setter('');
  };

  const toggleParentTag = (index: number, tag: string) => {
    setParents((prev) =>
      prev.map((p, i) =>
        i === index
          ? { ...p, availability: p.availability.includes(tag) ? p.availability.filter((t) => t !== tag) : [...p.availability, tag] }
          : p
      )
    );
  };

  const addCustomAvailability = (index: number) => {
    const val = (customAvailability[index] || '').trim();
    if (!val) return;
    toggleParentTag(index, val);
    setCustomAvailability((prev) => ({ ...prev, [index]: '' }));
  };

  const addParent = () => {
    setParents([...parents, emptyParent()]);
    setShowParentForm(true);
  };

  const removeParent = (index: number) => {
    setParents((prev) =>
      prev.map((p, i) =>
        i === index ? { ...p, _deleted: true } : p
      )
    );
  };

  const updateParent = (index: number, field: keyof ParentDraft, value: string) => {
    setParents((prev) =>
      prev.map((p, i) => (i === index ? { ...p, [field]: value } : p))
    );
  };

  const addLearningItem = () => {
    if (!learningKey.trim()) return;
    setForm((prev) => ({
      ...prev,
      learning_profile: { ...prev.learning_profile, [learningKey]: learningValue },
    }));
    setLearningKey('');
    setLearningValue('');
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      let studentId: number;

      if (isEdit) {
        const { name, ...update } = form;
        await studentsApi.update(Number(id), update);
        studentId = Number(id);
      } else {
        const created = await studentsApi.create(form);
        studentId = created.id;
      }

      // Sync parents
      for (const p of parents) {
        if (p._deleted && p.id) {
          await parentsApi.delete(p.id);
        } else if (!p.id && !p._deleted) {
          await parentsApi.create({
            student_id: studentId,
            name: p.name,
            relation_type: p.relation_type,
            education_style: p.education_style,
            communication_notes: p.communication_notes,
            availability: p.availability,
          });
        } else if (p.id && !p._deleted) {
          await parentsApi.update(p.id, {
            name: p.name,
            relation_type: p.relation_type,
            education_style: p.education_style,
            communication_notes: p.communication_notes,
            availability: p.availability,
          });
        }
      }

      navigate('/students');
    } catch (err: unknown) {
      alert((err as Error).message || String(err));
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="max-w-3xl mx-auto">
      <div className="flex items-center justify-between mb-6">
        <h2 className="text-2xl font-bold text-gray-800">
          {isEdit ? '编辑学生档案' : '添加学生'}
        </h2>
        {!isEdit && (
          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => importApi.downloadStudentTemplate()}
              className="px-4 py-2 border border-green-300 text-green-700 rounded-lg text-sm hover:bg-green-50"
            >
              📥 下载Excel模板
            </button>
            <Link
              to="/students"
              className="px-4 py-2 border border-gray-200 rounded-lg text-sm text-gray-600 hover:bg-gray-50"
            >
              返回批量导入
            </Link>
          </div>
        )}
      </div>
      {!isEdit && (
        <div className="bg-blue-50 border border-blue-200 rounded-lg p-3 mb-6 text-sm text-blue-700">
          如需一次性导入多个学生，建议使用「
          <Link to="/students" className="underline font-medium">批量导入</Link>
          」功能。先下载Excel模板 → 填写 → 上传即可。
        </div>
      )}
      <form onSubmit={handleSubmit} className="space-y-6">
        {/* Basic Info */}
        <div className="bg-white rounded-xl p-6 shadow-sm border border-gray-100">
          <h3 className="font-semibold text-gray-800 mb-4">基本信息</h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            <div>
              <label className="block text-sm text-gray-600 mb-1">姓名 *</label>
              <input
                type="text"
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
                className="w-full px-3 py-2 border border-gray-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
                placeholder="如: 张三"
                required
                disabled={isEdit}
              />
            </div>
            <div>
              <label className="block text-sm text-gray-600 mb-1">性别</label>
              <select
                value={form.gender}
                onChange={(e) => setForm({ ...form, gender: e.target.value })}
                className="w-full px-3 py-2 border border-gray-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
              >
                <option value="">不设置</option>
                <option value="男">男</option>
                <option value="女">女</option>
              </select>
            </div>
            <div>
              <label className="block text-sm text-gray-600 mb-1">班级角色</label>
              <input
                type="text"
                value={form.role}
                onChange={(e) => setForm({ ...form, role: e.target.value })}
                className="w-full px-3 py-2 border border-gray-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
                placeholder="如: 班长、小组长"
              />
            </div>
          </div>
        </div>

        {/* Character Tags */}
        <div className="bg-white rounded-xl p-6 shadow-sm border border-gray-100">
          <h3 className="font-semibold text-gray-800 mb-3">性格标签（多选）</h3>
          <div className="flex flex-wrap gap-2 mb-3">
            {CHARACTER_TAGS.map((tag) => (
              <button
                key={tag}
                type="button"
                onClick={() => toggleTag('character_tags', tag)}
                className={`px-3 py-1.5 text-sm rounded-full border transition-colors ${
                  form.character_tags.includes(tag)
                    ? 'bg-indigo-600 text-white border-indigo-600'
                    : 'bg-white text-gray-600 border-gray-200 hover:border-indigo-300'
                }`}
              >
                {tag}
              </button>
            ))}
          </div>
          <div className="flex gap-2">
            <input
              type="text" value={customTag}
              onChange={(e) => setCustomTag(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && (e.preventDefault(), addCustomTag('character_tags', customTag, setCustomTag))}
              className="flex-1 px-3 py-1.5 border border-dashed border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
              placeholder="其他（自定义，回车添加）"
            />
            <button type="button" onClick={() => addCustomTag('character_tags', customTag, setCustomTag)}
              className="px-3 py-1.5 text-sm bg-gray-100 text-gray-600 rounded-lg hover:bg-gray-200">添加</button>
          </div>
        </div>

        {/* Interests */}
        <div className="bg-white rounded-xl p-6 shadow-sm border border-gray-100">
          <h3 className="font-semibold text-gray-800 mb-3">兴趣爱好（多选）</h3>
          <div className="flex flex-wrap gap-2 mb-3">
            {INTEREST_OPTIONS.map((tag) => (
              <button
                key={tag}
                type="button"
                onClick={() => toggleTag('interests', tag)}
                className={`px-3 py-1.5 text-sm rounded-full border transition-colors ${
                  form.interests.includes(tag)
                    ? 'bg-green-600 text-white border-green-600'
                    : 'bg-white text-gray-600 border-gray-200 hover:border-green-300'
                }`}
              >
                {tag}
              </button>
            ))}
          </div>
          <div className="flex gap-2">
            <input
              type="text" value={customInterest}
              onChange={(e) => setCustomInterest(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && (e.preventDefault(), addCustomTag('interests', customInterest, setCustomInterest))}
              className="flex-1 px-3 py-1.5 border border-dashed border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
              placeholder="其他（自定义，回车添加）"
            />
            <button type="button" onClick={() => addCustomTag('interests', customInterest, setCustomInterest)}
              className="px-3 py-1.5 text-sm bg-gray-100 text-gray-600 rounded-lg hover:bg-gray-200">添加</button>
          </div>
        </div>

        {/* Social Tags */}
        <div className="bg-white rounded-xl p-6 shadow-sm border border-gray-100">
          <h3 className="font-semibold text-gray-800 mb-3">社交特点（多选）</h3>
          <div className="flex flex-wrap gap-2 mb-3">
            {SOCIAL_TAG_OPTIONS.map((tag) => (
              <button
                key={tag}
                type="button"
                onClick={() => toggleTag('social_tags', tag)}
                className={`px-3 py-1.5 text-sm rounded-full border transition-colors ${
                  form.social_tags.includes(tag)
                    ? 'bg-amber-600 text-white border-amber-600'
                    : 'bg-white text-gray-600 border-gray-200 hover:border-amber-300'
                }`}
              >
                {tag}
              </button>
            ))}
          </div>
          <div className="flex gap-2">
            <input
              type="text" value={customSocial}
              onChange={(e) => setCustomSocial(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && (e.preventDefault(), addCustomTag('social_tags', customSocial, setCustomSocial))}
              className="flex-1 px-3 py-1.5 border border-dashed border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
              placeholder="其他（自定义，回车添加）"
            />
            <button type="button" onClick={() => addCustomTag('social_tags', customSocial, setCustomSocial)}
              className="px-3 py-1.5 text-sm bg-gray-100 text-gray-600 rounded-lg hover:bg-gray-200">添加</button>
          </div>
        </div>

        {/* Learning Profile */}
        <div className="bg-white rounded-xl p-6 shadow-sm border border-gray-100">
          <h3 className="font-semibold text-gray-800 mb-3">学习特点</h3>
          <div className="flex gap-2 mb-3">
            <input
              type="text"
              value={learningKey}
              onChange={(e) => setLearningKey(e.target.value)}
              className="flex-1 px-3 py-2 border border-gray-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
              placeholder="项目（如：整体水平）"
            />
            <input
              type="text"
              value={learningValue}
              onChange={(e) => setLearningValue(e.target.value)}
              className="flex-1 px-3 py-2 border border-gray-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
              placeholder="描述（如：中等偏上）"
            />
            <button
              type="button"
              onClick={addLearningItem}
              className="px-4 py-2 bg-gray-100 text-gray-600 rounded-lg text-sm hover:bg-gray-200"
            >
              添加
            </button>
          </div>
          {Object.keys(form.learning_profile).length > 0 && (
            <div className="space-y-2">
              {Object.entries(form.learning_profile).map(([k, v]) => (
                <div key={k} className="flex items-center gap-2 text-sm">
                  <span className="text-gray-400 w-24">{k}：</span>
                  <span className="text-gray-700 flex-1">{v}</span>
                  <button
                    type="button"
                    onClick={() => {
                      const copy = { ...form.learning_profile };
                      delete copy[k];
                      setForm({ ...form, learning_profile: copy });
                    }}
                    className="text-red-400 hover:text-red-600 text-xs"
                  >
                    删除
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Notes */}
        <div className="bg-white rounded-xl p-6 shadow-sm border border-gray-100">
          <h3 className="font-semibold text-gray-800 mb-3">行为关注点</h3>
          <textarea
            value={form.behavior_notes}
            onChange={(e) => setForm({ ...form, behavior_notes: e.target.value })}
            className="w-full px-3 py-2 border border-gray-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
            rows={3}
            placeholder="如：注意力问题、情绪管理需关注..."
          />
        </div>

        <div className="bg-white rounded-xl p-6 shadow-sm border border-gray-100">
          <h3 className="font-semibold text-gray-800 mb-3">特殊需求</h3>
          <textarea
            value={form.special_needs}
            onChange={(e) => setForm({ ...form, special_needs: e.target.value })}
            className="w-full px-3 py-2 border border-gray-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
            rows={2}
            placeholder="如：过敏情况、需定时服药、避免剧烈运动..."
          />
        </div>

        {/* Parent Dimension */}
        <div className="bg-white rounded-xl p-6 shadow-sm border border-gray-100">
          <div className="flex items-center justify-between mb-4">
            <h3 className="font-semibold text-gray-800">家长信息</h3>
            <button
              type="button"
              onClick={addParent}
              className="px-3 py-1.5 text-sm border border-indigo-300 text-indigo-600 rounded-lg hover:bg-indigo-50"
            >
              + 添加家长
            </button>
          </div>

          {parents.filter((p) => !p._deleted).length === 0 ? (
            <p className="text-sm text-gray-400 text-center py-4">
              暂未添加家长信息，点击上方按钮添加
            </p>
          ) : (
            <div className="space-y-4">
              {parents.map((p, i) => {
                if (p._deleted) return null;
                return (
                  <div key={i} className="border border-gray-200 rounded-lg p-4">
                    <div className="flex items-center justify-between mb-3">
                      <span className="text-sm font-medium text-gray-700">
                        家长 #{i + 1}
                      </span>
                      <button
                        type="button"
                        onClick={() => removeParent(i)}
                        className="text-xs text-red-400 hover:text-red-600"
                      >
                        删除
                      </button>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 mb-3">
                      <div>
                        <label className="block text-xs text-gray-500 mb-1">
                          家长标识（姓名+关系）
                        </label>
                        <input
                          type="text"
                          value={p.name}
                          onChange={(e) => updateParent(i, 'name', e.target.value)}
                          className="w-full px-3 py-2 border border-gray-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
                          placeholder="如: 张三妈妈"
                        />
                      </div>
                      <div>
                        <label className="block text-xs text-gray-500 mb-1">关系类型</label>
                        <select
                          value={p.relation_type}
                          onChange={(e) => updateParent(i, 'relation_type', e.target.value)}
                          className="w-full px-3 py-2 border border-gray-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
                        >
                          <option value="">请选择</option>
                          <option value="母亲">母亲</option>
                          <option value="父亲">父亲</option>
                          <option value="爷爷">爷爷</option>
                          <option value="奶奶">奶奶</option>
                          <option value="外公">外公</option>
                          <option value="外婆">外婆</option>
                          <option value="其他亲属">其他亲属</option>
                        </select>
                      </div>
                    </div>

                    <div className="mb-3">
                      <label className="block text-xs text-gray-500 mb-1">教育风格倾向</label>
                      <select
                        value={p.education_style}
                        onChange={(e) => updateParent(i, 'education_style', e.target.value)}
                        className="w-full px-3 py-2 border border-gray-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
                      >
                        <option value="">不设置</option>
                        {EDUCATION_STYLES.map((es) => (
                          <option key={es.value} value={es.value}>{es.label}</option>
                        ))}
                        <option value="其他">其他</option>
                      </select>
                      {p.education_style === '其他' && (
                        <input type="text" placeholder="请输入教育风格..."
                          className="mt-2 w-full px-3 py-1.5 border border-gray-200 rounded-lg text-sm"
                          value={p.education_style === '其他' ? '' : p.education_style}
                          onChange={(e) => updateParent(i, 'education_style', e.target.value)}
                        />
                      )}
                    </div>

                    <div className="mb-3">
                      <label className="block text-xs text-gray-500 mb-1">沟通注意点</label>
                      <input
                        type="text"
                        value={p.communication_notes}
                        onChange={(e) => updateParent(i, 'communication_notes', e.target.value)}
                        className="w-full px-3 py-2 border border-gray-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
                        placeholder="如：对成绩敏感，沟通时注意措辞"
                      />
                    </div>

                    <div>
                      <label className="block text-xs text-gray-500 mb-1.5">可参与活动情况</label>
                      <div className="flex flex-wrap gap-2 mb-2">
                        {AVAILABILITY_OPTIONS.map((tag) => (
                          <button
                            key={tag}
                            type="button"
                            onClick={() => toggleParentTag(i, tag)}
                            className={`px-3 py-1 text-xs rounded-full border transition-colors ${
                              p.availability.includes(tag)
                                ? 'bg-blue-600 text-white border-blue-600'
                                : 'bg-white text-gray-500 border-gray-200 hover:border-blue-300'
                            }`}
                          >
                            {tag}
                          </button>
                        ))}
                      </div>
                      <div className="flex gap-2">
                        <input
                          type="text"
                          value={customAvailability[i] || ''}
                          onChange={(e) => setCustomAvailability((prev) => ({ ...prev, [i]: e.target.value }))}
                          onKeyDown={(e) => e.key === 'Enter' && (e.preventDefault(), addCustomAvailability(i))}
                          className="flex-1 px-3 py-1.5 border border-dashed border-gray-300 rounded-lg text-xs focus:outline-none focus:ring-2 focus:ring-indigo-500"
                          placeholder="其他（自定义，回车添加）"
                        />
                        <button type="button" onClick={() => addCustomAvailability(i)}
                          className="px-3 py-1.5 text-xs bg-gray-100 text-gray-600 rounded-lg hover:bg-gray-200">添加</button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        <div className="flex gap-3">
          <button
            type="submit"
            disabled={saving}
            className="px-6 py-2 bg-indigo-600 text-white rounded-lg text-sm font-medium hover:bg-indigo-700 disabled:opacity-50"
          >
            {saving ? '保存中...' : '保存'}
          </button>
          <button
            type="button"
            onClick={() => navigate('/students')}
            className="px-6 py-2 border border-gray-200 rounded-lg text-sm text-gray-600 hover:bg-gray-50"
          >
            取消
          </button>
        </div>
      </form>
    </div>
  );
}
