import { useState, useEffect } from 'react';
import { useParams, useNavigate, Link } from 'react-router-dom';
import { archiveApi } from '../api';
import type { StudentProfile, TimelineItem } from '../types';

export default function StudentDetail() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const [profile, setProfile] = useState<StudentProfile | null>(null);
  const [timeline, setTimeline] = useState<TimelineItem[]>([]);
  const [tab, setTab] = useState<'profile' | 'timeline'>('profile');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!id) return;
    Promise.all([
      archiveApi.studentProfile(Number(id)),
      archiveApi.studentTimeline(Number(id)),
    ]).then(([p, t]) => {
      setProfile(p);
      setTimeline(t);
      setLoading(false);
    }).catch(() => {
      alert('学生不存在');
      navigate('/students');
    });
  }, [id]);

  if (loading) {
    return (
      <div className="flex items-center justify-center h-full">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-indigo-600" />
      </div>
    );
  }

  if (!profile) return null;

  return (
    <div className="max-w-4xl mx-auto">
      <div className="flex items-center gap-4 mb-6">
        <Link to="/students" className="text-gray-400 hover:text-gray-600">&larr; 返回</Link>
        <h2 className="text-2xl font-bold text-gray-800">{profile.name}</h2>
        <Link
          to={`/students/${id}/edit`}
          className="px-3 py-1 text-sm border border-gray-200 rounded-md hover:bg-gray-50"
        >
          编辑
        </Link>
      </div>

      {/* Tabs */}
      <div className="flex gap-0 mb-6 border-b border-gray-200">
        <button
          onClick={() => setTab('profile')}
          className={`px-4 py-2 text-sm font-medium border-b-2 -mb-px transition-colors ${
            tab === 'profile' ? 'border-indigo-600 text-indigo-600' : 'border-transparent text-gray-500 hover:text-gray-700'
          }`}
        >
          个人画像
        </button>
        <button
          onClick={() => setTab('timeline')}
          className={`px-4 py-2 text-sm font-medium border-b-2 -mb-px transition-colors ${
            tab === 'timeline' ? 'border-indigo-600 text-indigo-600' : 'border-transparent text-gray-500 hover:text-gray-700'
          }`}
        >
          成长时间线
        </button>
      </div>

      {tab === 'profile' ? (
        <div className="space-y-6">
          {/* Basic Info */}
          <div className="bg-white rounded-xl p-6 shadow-sm border border-gray-100">
            <h3 className="font-semibold text-gray-800 mb-4">基本信息</h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 text-sm">
              <div><span className="text-gray-400">性别：</span>{profile.gender || '-'}</div>
              <div><span className="text-gray-400">角色：</span>{profile.role || '-'}</div>
              <div><span className="text-gray-400">年级：</span>待补充</div>
            </div>
          </div>

          {/* Tags */}
          <div className="bg-white rounded-xl p-6 shadow-sm border border-gray-100">
            <h3 className="font-semibold text-gray-800 mb-3">性格标签</h3>
            <div className="flex flex-wrap gap-2">
              {profile.character_tags?.map((t: string) => (
                <span key={t} className="px-3 py-1 bg-indigo-50 text-indigo-600 rounded-full text-sm">{t}</span>
              )) || <span className="text-gray-400 text-sm">暂无标签</span>}
            </div>
          </div>

          <div className="bg-white rounded-xl p-6 shadow-sm border border-gray-100">
            <h3 className="font-semibold text-gray-800 mb-3">兴趣爱好</h3>
            <div className="flex flex-wrap gap-2">
              {profile.interests?.map((t: string) => (
                <span key={t} className="px-3 py-1 bg-green-50 text-green-600 rounded-full text-sm">{t}</span>
              )) || <span className="text-gray-400 text-sm">暂无</span>}
            </div>
          </div>

          <div className="bg-white rounded-xl p-6 shadow-sm border border-gray-100">
            <h3 className="font-semibold text-gray-800 mb-3">学习特点</h3>
            {profile.learning_profile && Object.keys(profile.learning_profile).length > 0 ? (
              <dl className="space-y-2">
                {Object.entries(profile.learning_profile).map(([k, v]) => (
                  <div key={k} className="flex gap-2 text-sm">
                    <dt className="text-gray-400 w-20 shrink-0">{k}：</dt>
                    <dd className="text-gray-700">{v}</dd>
                  </div>
                ))}
              </dl>
            ) : <p className="text-gray-400 text-sm">暂无记录</p>}
          </div>

          <div className="bg-white rounded-xl p-6 shadow-sm border border-gray-100">
            <h3 className="font-semibold text-gray-800 mb-3">社交特点</h3>
            <div className="flex flex-wrap gap-2">
              {profile.social_tags?.map((t: string) => (
                <span key={t} className="px-3 py-1 bg-amber-50 text-amber-600 rounded-full text-sm">{t}</span>
              )) || <span className="text-gray-400 text-sm">暂无标签</span>}
            </div>
          </div>

          {(profile.behavior_notes || profile.special_needs) && (
            <div className="bg-white rounded-xl p-6 shadow-sm border border-gray-100">
              <h3 className="font-semibold text-gray-800 mb-3">特别关注</h3>
              {profile.behavior_notes && <p className="text-sm text-gray-700 mb-2">{profile.behavior_notes}</p>}
              {profile.special_needs && <p className="text-sm text-amber-600">{profile.special_needs}</p>}
            </div>
          )}

          {/* Parents */}
          {profile.parents && profile.parents.length > 0 && (
            <div className="bg-white rounded-xl p-6 shadow-sm border border-gray-100">
              <h3 className="font-semibold text-gray-800 mb-3">家长信息</h3>
              {profile.parents.map((p: import("../types").Parent) => (
                <div key={p.id} className="border-b border-gray-50 last:border-0 py-3">
                  <div className="flex items-center gap-3 flex-wrap">
                    <span className="font-medium text-gray-800">{p.name || p.relation_type}</span>
                    <span className="text-sm text-gray-500">{p.relation_type}</span>
                    <span className="px-2 py-0.5 bg-blue-50 text-blue-600 text-xs rounded-full">{p.education_style || '未设置'}</span>
                  </div>
                  {(p.availability?.length > 0) && (
                    <div className="flex flex-wrap gap-1 mt-1.5">
                      {p.availability.map((a: string) => (
                        <span key={a} className="px-2 py-0.5 bg-green-50 text-green-600 text-xs rounded-full">{a}</span>
                      ))}
                    </div>
                  )}
                  {p.communication_notes && <p className="text-sm text-gray-500 mt-1.5">💬 {p.communication_notes}</p>}
                </div>
              ))}
            </div>
          )}
        </div>
      ) : (
        <div className="bg-white rounded-xl shadow-sm border border-gray-100">
          {timeline.length === 0 ? (
            <div className="p-10 text-center text-gray-400">暂无事件记录</div>
          ) : (
            <div className="divide-y divide-gray-50">
              {timeline.map((item, i) => (
                <div key={i} className="px-6 py-4 flex items-start gap-4 hover:bg-gray-50">
                  <div className="shrink-0 mt-0.5">
                    {item.type === 'event' ? (
                      <span className="text-sm">{item.event_nature}</span>
                    ) : (
                      <span className="text-sm">✍️ 评语</span>
                    )}
                  </div>
                  <div className="flex-1 text-sm text-gray-700">{item.content || item.description}</div>
                  <div className="text-xs text-gray-400 shrink-0">
                    {new Date(item.date).toLocaleDateString('zh-CN')}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
