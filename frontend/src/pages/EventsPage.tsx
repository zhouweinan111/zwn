import { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { eventsApi, studentsApi } from '../api';
import type { Event, Student } from '../types';
import { EVENT_NATURES, EVENT_TYPES } from '../types';

export default function EventsPage() {
  const [events, setEvents] = useState<Event[]>([]);
  const [students, setStudents] = useState<Student[]>([]);
  const [filterNature, setFilterNature] = useState('');
  const [loading, setLoading] = useState(true);

  const fetchEvents = () => {
    eventsApi.list({ event_nature: filterNature || undefined }).then((data) => {
      setEvents(data);
      setLoading(false);
    });
  };

  useEffect(() => {
    studentsApi.list().then(setStudents);
    fetchEvents();
  }, []);

  useEffect(() => { fetchEvents(); }, [filterNature]);

  const getStudentName = (id: number | null) => {
    if (!id) return '-';
    const s = students.find((s) => s.id === id);
    return s?.pinyin_initials || '-';
  };

  const handleDelete = async (id: number) => {
    if (!confirm('确定删除该事件吗？')) return;
    await eventsApi.delete(id);
    fetchEvents();
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center h-full">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-indigo-600" />
      </div>
    );
  }

  return (
    <div className="max-w-5xl mx-auto">
      <div className="flex items-center justify-between mb-6">
        <h2 className="text-2xl font-bold text-gray-800">事件记录</h2>
        <Link
          to="/events/new"
          className="px-4 py-2 bg-indigo-600 text-white rounded-lg text-sm font-medium hover:bg-indigo-700"
        >
          + 随手记
        </Link>
      </div>

      <div className="flex gap-2 mb-4 flex-wrap">
        <button onClick={() => setFilterNature('')} className={`px-3 py-1.5 rounded-full text-sm ${!filterNature ? 'bg-indigo-600 text-white' : 'bg-white text-gray-600 border'}`}>
          全部
        </button>
        {Object.entries(EVENT_NATURES).map(([key, label]) => (
          <button key={key} onClick={() => setFilterNature(key)} className={`px-3 py-1.5 rounded-full text-sm ${filterNature === key ? 'bg-indigo-600 text-white' : 'bg-white text-gray-600 border'}`}>
            {label}
          </button>
        ))}
      </div>

      {events.length === 0 ? (
        <div className="text-center py-16 bg-white rounded-xl border border-gray-100">
          <p className="text-5xl mb-4">📝</p>
          <p className="text-gray-500">暂无事件记录</p>
        </div>
      ) : (
        <div className="bg-white rounded-xl shadow-sm border border-gray-100 divide-y divide-gray-50">
          {events.map((e) => (
            <div key={e.id} className="px-5 py-4 flex items-start gap-4 hover:bg-gray-50">
              <span className="shrink-0 mt-0.5">{EVENT_NATURES[e.event_nature] || e.event_nature}</span>
              <div className="flex-1 min-w-0">
                <p className="text-sm text-gray-700">{e.description}</p>
                <div className="flex gap-3 mt-1 text-xs text-gray-400">
                  <span>{EVENT_TYPES[e.event_type] || e.event_type}</span>
                  {e.student_id && <span>关联：{getStudentName(e.student_id)}</span>}
                </div>
              </div>
              <span className="text-xs text-gray-400 shrink-0">{new Date(e.created_at).toLocaleDateString('zh-CN')}</span>
              <button onClick={() => handleDelete(e.id)} className="text-red-400 hover:text-red-600 text-xs shrink-0">删除</button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
