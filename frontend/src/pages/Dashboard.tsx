import { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { studentsApi, classApi, eventsApi } from '../api';
import type { Student, ClassInfo, Event } from '../types';
import { EVENT_NATURES } from '../types';

export default function Dashboard() {
  const [students, setStudents] = useState<Student[]>([]);
  const [classInfo, setClassInfo] = useState<ClassInfo | null>(null);
  const [recentEvents, setRecentEvents] = useState<Event[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    Promise.all([
      studentsApi.list(),
      classApi.get().catch(() => null),
      eventsApi.list(),
    ]).then(([s, c, e]) => {
      setStudents(s);
      setClassInfo(c);
      setRecentEvents(e.slice(0, 10));
      setLoading(false);
    });
  }, []);

  if (loading) {
    return (
      <div className="flex items-center justify-center h-full">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-indigo-600" />
      </div>
    );
  }

  return (
    <div className="max-w-5xl mx-auto">
      <h2 className="text-2xl font-bold text-gray-800 mb-6">班级概览</h2>

      {/* Stats Cards */}
      <div className="grid grid-cols-4 gap-4 mb-8">
        <div className="bg-white rounded-xl p-5 shadow-sm border border-gray-100">
          <div className="text-3xl font-bold text-indigo-600">{students.length}</div>
          <div className="text-sm text-gray-500 mt-1">班级人数</div>
        </div>
        <div className="bg-white rounded-xl p-5 shadow-sm border border-gray-100">
          <div className="text-3xl font-bold text-green-600">{classInfo?.grade || '-'}</div>
          <div className="text-sm text-gray-500 mt-1">年级</div>
        </div>
        <div className="bg-white rounded-xl p-5 shadow-sm border border-gray-100">
          <div className="text-3xl font-bold text-amber-600">{recentEvents.length}</div>
          <div className="text-sm text-gray-500 mt-1">近期事件</div>
        </div>
        <Link
          to="/events/new"
          className="bg-indigo-600 rounded-xl p-5 shadow-sm hover:bg-indigo-700 transition-colors text-white"
        >
          <div className="text-3xl font-bold">+</div>
          <div className="text-sm opacity-90 mt-1">快速记录</div>
        </Link>
      </div>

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
              <div key={e.id} className="px-5 py-3 flex items-start gap-3 hover:bg-gray-50">
                <span className="text-sm shrink-0 mt-0.5">
                  {EVENT_NATURES[e.event_nature] || e.event_nature}
                </span>
                <span className="text-sm text-gray-700 flex-1">{e.description}</span>
                <span className="text-xs text-gray-400 shrink-0">
                  {new Date(e.created_at).toLocaleDateString('zh-CN')}
                </span>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
}
