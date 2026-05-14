import { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { parentsApi } from '../api';
import type { Parent } from '../types';

const AVAILABILITY_OPTIONS = ['工作日有空', '周末有空', '线上', '线下', '可担任家长志愿者'];

export default function ParentContacts({ embedded = false }: { embedded?: boolean }) {
  const [parents, setParents] = useState<Parent[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchName, setSearchName] = useState('');
  const [filterAvail, setFilterAvail] = useState('');

  const loadParents = () => {
    setLoading(true);
    parentsApi.listWithStudent({
      student_name: searchName || undefined,
      availability: filterAvail || undefined,
    }).then((data) => {
      setParents(data);
      setLoading(false);
    });
  };

  useEffect(() => {
    loadParents();
  }, [searchName, filterAvail]);

  return (
    <div className="max-w-6xl mx-auto">
      {!embedded && <h2 className="text-2xl font-bold text-gray-800 mb-6">家长通讯录</h2>}

      {/* Search & Filter */}
      <div className="bg-white rounded-xl p-4 shadow-sm border border-gray-100 mb-4 space-y-3">
        <div className="flex items-center gap-3">
          <input
            type="text"
            value={searchName}
            onChange={(e) => setSearchName(e.target.value)}
            placeholder="搜索学生姓名..."
            className="flex-1 px-3 py-2 border border-gray-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
          />
          {searchName && (
            <button onClick={() => setSearchName('')} className="text-gray-400 hover:text-gray-600 text-sm">
              清除
            </button>
          )}
        </div>
        <div className="flex items-center gap-1.5 flex-wrap">
          <span className="text-xs text-gray-400 mr-1">可参与时间：</span>
          {filterAvail && (
            <button
              onClick={() => setFilterAvail('')}
              className="px-2 py-0.5 text-xs rounded-full bg-gray-200 text-gray-600 hover:bg-gray-300"
            >
              全部
            </button>
          )}
          {AVAILABILITY_OPTIONS.map((opt) => (
            <button
              key={opt}
              onClick={() => setFilterAvail(filterAvail === opt ? '' : opt)}
              className={`px-2 py-0.5 text-xs rounded-full border transition-colors ${
                filterAvail === opt
                  ? 'bg-indigo-600 text-white border-indigo-600'
                  : 'bg-white text-gray-500 border-gray-200 hover:border-indigo-300'
              }`}
            >
              {opt}
            </button>
          ))}
        </div>
      </div>

      {/* Table */}
      {loading ? (
        <div className="flex justify-center py-12">
          <div className="animate-spin rounded-full h-6 w-6 border-b-2 border-indigo-600" />
        </div>
      ) : parents.length === 0 ? (
        <div className="text-center py-16 bg-white rounded-xl border border-gray-100">
          <p className="text-gray-500">暂无家长信息</p>
        </div>
      ) : (
        <div className="bg-white rounded-xl shadow-sm border border-gray-100 overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-gray-100 bg-gray-50">
                  <th className="text-left px-4 py-3 text-gray-500 font-medium">学生姓名</th>
                  <th className="text-left px-4 py-3 text-gray-500 font-medium">家长标识</th>
                  <th className="text-left px-4 py-3 text-gray-500 font-medium">关系</th>
                  <th className="text-left px-4 py-3 text-gray-500 font-medium">教育风格</th>
                  <th className="text-left px-4 py-3 text-gray-500 font-medium">沟通备注</th>
                  <th className="text-left px-4 py-3 text-gray-500 font-medium">可参与时间</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-50">
                {parents.map((p) => (
                  <tr key={p.id} className="hover:bg-gray-50">
                    <td className="px-4 py-3">
                      <Link
                        to={`/students/${p.student_id}`}
                        className="text-indigo-600 hover:underline font-medium"
                      >
                        {p.student_name || `学生#${p.student_id}`}
                      </Link>
                    </td>
                    <td className="px-4 py-3 text-gray-700">{p.name}</td>
                    <td className="px-4 py-3 text-gray-600">{p.relation_type || '-'}</td>
                    <td className="px-4 py-3">
                      {p.education_style ? (
                        <span className="px-2 py-0.5 bg-blue-50 text-blue-600 text-xs rounded-full">
                          {p.education_style}
                        </span>
                      ) : (
                        '-'
                      )}
                    </td>
                    <td className="px-4 py-3 text-gray-600 max-w-60 truncate" title={p.communication_notes}>
                      {p.communication_notes || '-'}
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex flex-wrap gap-1">
                        {p.availability?.length > 0 ? (
                          p.availability.map((a) => (
                            <span key={a} className="px-1.5 py-0.5 bg-green-50 text-green-600 text-xs rounded-full">
                              {a}
                            </span>
                          ))
                        ) : (
                          <span className="text-gray-400">-</span>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
