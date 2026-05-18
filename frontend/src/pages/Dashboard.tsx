import { useState, useEffect, useMemo } from 'react';
import { Link } from 'react-router-dom';
import { studentsApi, classApi, eventsApi, communicationApi } from '../api';
import type { Student, ClassInfo, Event } from '../types';
import { EVENT_NATURES } from '../types';
import { useSemester } from '../contexts/SemesterContext';
import {
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer,
  PieChart, Pie, Cell, Legend, LineChart, Line,
} from 'recharts';

const CHART_COLORS = ['#6366f1', '#10b981', '#f59e0b', '#ef4444', '#8b5cf6', '#06b6d4'];

export default function Dashboard() {
  const { semesterId } = useSemester();
  const [students, setStudents] = useState<Student[]>([]);
  const [classInfo, setClassInfo] = useState<ClassInfo | null>(null);
  const [allEvents, setAllEvents] = useState<Event[]>([]);
  const [starred, setStarred] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    Promise.all([
      studentsApi.list(),
      classApi.get().catch(() => null),
      eventsApi.list({ semester_id: semesterId ?? undefined }),
      communicationApi.getStarred().catch(() => []),
    ]).then(([s, c, e, st]) => {
      setStudents(s);
      setClassInfo(c);
      setAllEvents(e);
      setStarred(st);
      setLoading(false);
    });
  }, [semesterId]);

  // ── Computed data ──
  const stats = useMemo(() => {
    // Character tag distribution — count ALL tags from students
    const tagCounts: Record<string, number> = {};
    students.forEach((s) => {
      (s.character_tags || []).forEach((t) => {
        tagCounts[t] = (tagCounts[t] || 0) + 1;
      });
    });
    const charData = Object.entries(tagCounts)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 20)
      .map(([name, value]) => ({ name, value }));

    // Event nature pie
    const natureCounts: Record<string, number> = {};
    allEvents.forEach((e) => {
      natureCounts[e.event_nature] = (natureCounts[e.event_nature] || 0) + 1;
    });
    const pieData = Object.entries(natureCounts).map(([name, value]) => ({ name, value }));

    // Event trend by week
    const weekMap: Record<string, Record<string, number>> = {};
    allEvents.forEach((e) => {
      const d = new Date(e.created_at);
      const weekNum = Math.ceil((d.getDate() + new Date(d.getFullYear(), d.getMonth(), 1).getDay()) / 7);
      const key = `${d.getMonth() + 1}月第${weekNum}周`;
      if (!weekMap[key]) weekMap[key] = {};
      const nature = e.event_nature || '其他';
      weekMap[key][nature] = (weekMap[key][nature] || 0) + 1;
    });
    const weekKeys = Object.keys(weekMap).sort();
    const trendData = weekKeys.map((wk) => ({
      week: wk,
      '亮点': (weekMap[wk]['亮点'] || 0),
      '需关注': (weekMap[wk]['需关注'] || 0),
      '纠纷调解': (weekMap[wk]['纠纷调解'] || 0),
      '纪律管理': (weekMap[wk]['纪律管理'] || 0),
    }));

    // Top 5 concern students
    const studentConcern: Record<number, { name: string; count: number }> = {};
    students.forEach((s) => studentConcern[s.id] = { name: s.name, count: 0 });
    allEvents.forEach((e) => {
      if (e.student_id && e.event_nature === '需关注' && studentConcern[e.student_id]) {
        studentConcern[e.student_id].count++;
      }
    });
    const topConcern = Object.values(studentConcern)
      .filter((s) => s.count > 0)
      .sort((a, b) => b.count - a.count)
      .slice(0, 5);

    return { charData, pieData, trendData, topConcern };
  }, [students, allEvents]);

  const recentEvents = allEvents.slice(0, 10);

  if (loading) {
    return (
      <div className="flex items-center justify-center h-full">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-indigo-600" />
      </div>
    );
  }

  const getStudentName = (sid: number | null) => {
    if (!sid) return '';
    return students.find((s) => s.id === sid)?.name || '';
  };

  return (
    <div className="max-w-6xl mx-auto">
      <h2 className="text-2xl font-bold text-gray-800 mb-6">班级概览</h2>

      {/* Stat Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
        <div className="bg-white rounded-xl p-5 shadow-sm border border-gray-100">
          <div className="text-3xl font-bold text-indigo-600">{students.length}</div>
          <div className="text-sm text-gray-500 mt-1">班级人数</div>
        </div>
        <div className="bg-white rounded-xl p-5 shadow-sm border border-gray-100">
          <div className="text-3xl font-bold text-green-600">{classInfo?.grade || '-'}</div>
          <div className="text-sm text-gray-500 mt-1">年级</div>
        </div>
        <div className="bg-white rounded-xl p-5 shadow-sm border border-gray-100">
          <div className="text-3xl font-bold text-amber-600">{allEvents.length}</div>
          <div className="text-sm text-gray-500 mt-1">学期事件总数</div>
        </div>
        <Link
          to="/events/new"
          className="bg-indigo-600 rounded-xl p-5 shadow-sm hover:bg-indigo-700 transition-colors text-white"
        >
          <div className="text-3xl font-bold">+</div>
          <div className="text-sm opacity-90 mt-1">快速记录</div>
        </Link>
      </div>

      {/* Charts Row 1: Character Tags + Event Nature Pie */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 mb-6">
        {/* Character Tag Distribution */}
        <div className="bg-white rounded-xl p-6 shadow-sm border border-gray-100">
          <h3 className="font-semibold text-gray-800 mb-4">性格标签分布</h3>
          {stats.charData.length === 0 ? (
            <div className="text-center py-12 text-gray-400">暂无数据</div>
          ) : (
            <ResponsiveContainer width="100%" height={400}>
              <BarChart data={stats.charData} layout="vertical" margin={{ left: 20 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#f0f0f0" />
                <XAxis type="number" tick={{ fontSize: 12 }} />
                <YAxis type="category" dataKey="name" width={100} tick={{ fontSize: 11 }} />
                <Tooltip />
                <Bar dataKey="value" fill="#6366f1" radius={[0, 4, 4, 0]} name="人数" />
              </BarChart>
            </ResponsiveContainer>
          )}
        </div>

        {/* Event Nature Pie */}
        <div className="bg-white rounded-xl p-6 shadow-sm border border-gray-100">
          <h3 className="font-semibold text-gray-800 mb-4">事件性质分布</h3>
          {stats.pieData.length === 0 ? (
            <div className="text-center py-12 text-gray-400">暂无数据</div>
          ) : (
            <ResponsiveContainer width="100%" height={300}>
              <PieChart>
                <Pie
                  data={stats.pieData}
                  cx="50%"
                  cy="50%"
                  innerRadius={60}
                  outerRadius={100}
                  paddingAngle={3}
                  dataKey="value"
                  label={({ name, value }) => `${name} ${value}`}
                >
                  {stats.pieData.map((_, i) => (
                    <Cell key={i} fill={CHART_COLORS[i % CHART_COLORS.length]} />
                  ))}
                </Pie>
                <Tooltip />
                <Legend />
              </PieChart>
            </ResponsiveContainer>
          )}
        </div>
      </div>

      {/* Charts Row 2: Event Weekly Trend */}
      <div className="bg-white rounded-xl p-6 shadow-sm border border-gray-100 mb-6">
        <h3 className="font-semibold text-gray-800 mb-4">事件周趋势</h3>
        {stats.trendData.length === 0 ? (
          <div className="text-center py-12 text-gray-400">暂无数据</div>
        ) : (
          <ResponsiveContainer width="100%" height={280}>
            <LineChart data={stats.trendData}>
              <CartesianGrid strokeDasharray="3 3" stroke="#f0f0f0" />
              <XAxis dataKey="week" tick={{ fontSize: 12 }} />
              <YAxis allowDecimals={false} tick={{ fontSize: 12 }} />
              <Tooltip />
              <Legend />
              <Line type="monotone" dataKey="亮点" stroke="#10b981" strokeWidth={2} dot={{ r: 3 }} />
              <Line type="monotone" dataKey="需关注" stroke="#f59e0b" strokeWidth={2} dot={{ r: 3 }} />
              <Line type="monotone" dataKey="纠纷调解" stroke="#ef4444" strokeWidth={2} dot={{ r: 3 }} />
              <Line type="monotone" dataKey="纪律管理" stroke="#8b5cf6" strokeWidth={2} dot={{ r: 3 }} />
            </LineChart>
          </ResponsiveContainer>
        )}
      </div>

      {/* Charts Row 3: Top 5 Concern Students */}
      <div className="bg-white rounded-xl p-6 shadow-sm border border-gray-100 mb-6">
        <h3 className="font-semibold text-gray-800 mb-4">需关注学生 Top 5</h3>
        {stats.topConcern.length === 0 ? (
          <div className="text-center py-12 text-gray-400">暂无需关注的学生</div>
        ) : (
          <ResponsiveContainer width="100%" height={200}>
            <BarChart data={stats.topConcern}>
              <CartesianGrid strokeDasharray="3 3" stroke="#f0f0f0" />
              <XAxis dataKey="name" tick={{ fontSize: 12 }} />
              <YAxis allowDecimals={false} tick={{ fontSize: 12 }} />
              <Tooltip />
              <Bar dataKey="count" name="需关注事件数" radius={[4, 4, 0, 0]}>
                {stats.topConcern.map((_, i) => {
                  const colors = ['#ef4444', '#f97316', '#f59e0b', '#eab308', '#84cc16'];
                  return <Cell key={i} fill={colors[i] || colors[4]} />;
                })}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        )}
      </div>

      {/* Starred Items */}
      {starred.length > 0 && (
        <div className="bg-white rounded-xl shadow-sm border border-gray-100 mb-6">
          <div className="p-5 border-b border-gray-100 flex items-center justify-between">
            <h3 className="font-semibold text-gray-800">★ 收藏夹</h3>
          </div>
          <div className="divide-y divide-gray-50">
            {starred.map((item, i) => (
              <Link
                key={i}
                to={item.type === 'activity' ? '/activities' : item.type === 'comment' ? '/comments' : '/communication'}
                className="px-5 py-3 flex items-start gap-3 hover:bg-gray-50 block"
              >
                <span className="text-sm shrink-0 mt-0.5">
                  {item.type === 'comment' && '✍️'}
                  {item.type === 'communication' && '💬'}
                  {item.type === 'activity' && '🎯'}
                </span>
                <div className="flex-1 min-w-0">
                  <p className="text-sm text-gray-700 truncate">{item.content}</p>
                  <span className="text-xs text-gray-400">{item.style || item.type}</span>
                </div>
                <span className="text-xs text-gray-400 shrink-0">
                  {item.date ? new Date(item.date).toLocaleDateString('zh-CN') : ''}
                </span>
              </Link>
            ))}
          </div>
        </div>
      )}

      {/* Recent Events */}
      <div className="bg-white rounded-xl shadow-sm border border-gray-100">
        <div className="flex items-center justify-between p-5 border-b border-gray-100">
          <h3 className="font-semibold text-gray-800">最近事件</h3>
          <Link to="/events" className="text-sm text-indigo-600 hover:underline">
            查看全部
          </Link>
        </div>
        <div className="divide-y divide-gray-50">
          {recentEvents.length === 0 ? (
            <div className="p-8 text-center text-gray-400">
              <p className="text-lg mb-2">📭</p>
              <p>还没有事件记录</p>
              <p className="text-sm mt-1">点击右上角"快速记录"开始记录班级点滴</p>
            </div>
          ) : (
            recentEvents.map((e) => (
              <Link
                key={e.id}
                to={`/events/${e.id}`}
                className="px-5 py-3 flex items-start gap-3 hover:bg-gray-50 block"
              >
                <span className="text-sm shrink-0 mt-0.5">
                  {EVENT_NATURES[e.event_nature] || e.event_nature}
                </span>
                <div className="flex-1 min-w-0">
                  <span className="text-sm text-gray-700">{e.description}</span>
                  {e.student_id && (
                    <span className="text-xs text-indigo-500 ml-2">
                      {getStudentName(e.student_id)}
                    </span>
                  )}
                </div>
                <span className="text-xs text-gray-400 shrink-0">
                  {new Date(e.created_at).toLocaleDateString('zh-CN')}
                </span>
              </Link>
            ))
          )}
        </div>
      </div>
    </div>
  );
}
