import { useState, useEffect } from 'react';
import { useParams, Link } from 'react-router-dom';
import { eventsApi, studentsApi } from '../api';
import type { Event, Student } from '../types';
import { EVENT_NATURES, EVENT_TYPES } from '../types';

export default function EventDetail() {
  const { id } = useParams<{ id: string }>();
  const [event, setEvent] = useState<Event | null>(null);
  const [students, setStudents] = useState<Student[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!id) return;
    Promise.all([
      eventsApi.get(Number(id)),
      studentsApi.list(),
    ]).then(([evt, stus]) => {
      setEvent(evt);
      setStudents(stus);
      setLoading(false);
    }).catch(() => {
      setLoading(false);
    });
  }, [id]);

  const getStudentName = (sid: number | null) => {
    if (!sid) return '-';
    return students.find((s) => s.id === sid)?.name || '-';
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center h-full">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-indigo-600" />
      </div>
    );
  }

  if (!event) {
    return (
      <div className="max-w-2xl mx-auto text-center py-16">
        <p className="text-gray-500">事件不存在</p>
        <Link to="/events" className="text-sm text-indigo-600 hover:underline mt-2 inline-block">
          返回事件列表
        </Link>
      </div>
    );
  }

  return (
    <div className="max-w-2xl mx-auto">
      <Link to="/events" className="text-gray-400 hover:text-gray-600 text-sm mb-4 inline-block">
        &larr; 返回事件列表
      </Link>

      <div className="bg-white rounded-xl p-6 shadow-sm border border-gray-100 mt-2">
        <div className="flex items-center gap-3 mb-4">
          <span className="text-lg">
            {EVENT_NATURES[event.event_nature] || event.event_nature}
          </span>
          <span className="px-2 py-0.5 bg-gray-100 text-gray-500 text-xs rounded-full">
            {EVENT_TYPES[event.event_type] || event.event_type}
          </span>
        </div>

        <p className="text-gray-800 whitespace-pre-wrap leading-relaxed mb-6">
          {event.description}
        </p>

        <div className="grid  sm:grid-cols-1 sm:grid-cols-2 gap-4 text-sm border-t border-gray-100 pt-4">
          <div>
            <span className="text-gray-400">严重程度：</span>
            <span className="text-gray-700">{event.severity || '未设置'}</span>
          </div>
          <div>
            <span className="text-gray-400">记录时间：</span>
            <span className="text-gray-700">
              {new Date(event.created_at).toLocaleDateString('zh-CN')}
            </span>
          </div>
          <div>
            <span className="text-gray-400">关联学生：</span>
            {event.student_id ? (
              <Link to={`/students/${event.student_id}`} className="text-indigo-600 hover:underline">
                {getStudentName(event.student_id)}
              </Link>
            ) : (
              <span className="text-gray-400">-</span>
            )}
          </div>
          {event.related_student_ids?.length > 0 && (
            <div>
              <span className="text-gray-400">其他关联学生：</span>
              <span className="text-gray-700">
                {event.related_student_ids.map((sid: number) => (
                  <Link key={sid} to={`/students/${sid}`} className="text-indigo-600 hover:underline mr-2">
                    {getStudentName(sid)}
                  </Link>
                ))}
              </span>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
