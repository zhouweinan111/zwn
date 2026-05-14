import { useState, useEffect, useRef } from 'react';
import { Link } from 'react-router-dom';
import { studentsApi, importApi } from '../api';
import type { Student, ImportResult } from '../types';

export default function StudentList() {
  const [students, setStudents] = useState<Student[]>([]);
  const [loading, setLoading] = useState(true);
  const [showImport, setShowImport] = useState<'student' | 'parent' | null>(null);
  const [importResult, setImportResult] = useState<ImportResult | null>(null);
  const [uploading, setUploading] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  const fetchStudents = () => {
    studentsApi.list().then((data) => {
      setStudents(data);
      setLoading(false);
    });
  };

  useEffect(() => { fetchStudents(); }, []);

  const handleDelete = async (id: number) => {
    if (!confirm('确定要删除该学生档案吗？')) return;
    await studentsApi.delete(id);
    fetchStudents();
  };

  const handleUpload = async () => {
    const file = fileRef.current?.files?.[0];
    if (!file) { alert('请选择文件'); return; }
    setUploading(true);
    setImportResult(null);
    try {
      let result: ImportResult;
      if (showImport === 'student') {
        result = await importApi.uploadStudents(file);
      } else {
        result = await importApi.uploadParents(file);
      }
      setImportResult(result);
      if (showImport === 'student') fetchStudents();
    } catch (err: unknown) {
      alert((err as Error).message || String(err));
    } finally {
      setUploading(false);
    }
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
        <h2 className="text-2xl font-bold text-gray-800">学生档案</h2>
        <div className="flex gap-2">
          <div className="relative group">
            <button className="px-4 py-2 border border-gray-200 rounded-lg text-sm text-gray-600 hover:bg-gray-50">
              批量导入 ▾
            </button>
            <div className="absolute right-0 top-full mt-1 bg-white border border-gray-200 rounded-lg shadow-lg py-1 hidden group-hover:block z-10 min-w-44">
              <button
                onClick={() => { setShowImport('student'); setImportResult(null); }}
                className="w-full text-left px-4 py-2 text-sm text-gray-700 hover:bg-gray-50"
              >
                📥 导入学生（Excel）
              </button>
              <button
                onClick={() => { setShowImport('parent'); setImportResult(null); }}
                className="w-full text-left px-4 py-2 text-sm text-gray-700 hover:bg-gray-50"
              >
                📥 导入家长（Excel）
              </button>
            </div>
          </div>
          <Link
            to="/students/new"
            className="px-4 py-2 bg-indigo-600 text-white rounded-lg text-sm font-medium hover:bg-indigo-700 transition-colors"
          >
            添加学生
          </Link>
        </div>
      </div>

      {/* Import Modal */}
      {showImport && (
        <div className="fixed inset-0 bg-black/40 flex items-center justify-center z-50">
          <div className="bg-white rounded-xl shadow-xl w-full max-w-lg mx-4 p-6">
            <h3 className="text-lg font-semibold text-gray-800 mb-4">
              {showImport === 'student' ? '批量导入学生' : '批量导入家长'}
            </h3>

            {/* Step 1: Download Template */}
            <div className="bg-gray-50 rounded-lg p-4 mb-4">
              <p className="text-sm text-gray-600 mb-2">第1步：下载Excel模板</p>
              <button
                onClick={() => showImport === 'student'
                  ? importApi.downloadStudentTemplate()
                  : importApi.downloadParentTemplate()
                }
                className="px-4 py-2 bg-green-600 text-white rounded-lg text-sm hover:bg-green-700"
              >
                📥 下载模板
              </button>
              <p className="text-xs text-gray-400 mt-2">
                下载后按模板格式填写，模板包含填写说明
              </p>
            </div>

            {/* Step 2: Upload */}
            <div className="bg-gray-50 rounded-lg p-4 mb-4">
              <p className="text-sm text-gray-600 mb-2">第2步：上传填写好的Excel文件</p>
              <input
                ref={fileRef}
                type="file"
                accept=".xlsx,.xls"
                className="mb-2 text-sm"
              />
              <button
                onClick={handleUpload}
                disabled={uploading}
                className="px-4 py-2 bg-indigo-600 text-white rounded-lg text-sm hover:bg-indigo-700 disabled:opacity-50"
              >
                {uploading ? '上传中...' : '上传并导入'}
              </button>
            </div>

            {/* Result */}
            {importResult && (
              <div className={`rounded-lg p-4 mb-4 ${importResult.errors.length > 0 ? 'bg-amber-50' : 'bg-green-50'}`}>
                <p className="text-sm font-medium">
                  成功导入：{importResult.created} 条
                </p>
                {importResult.errors.length > 0 && (
                  <div className="mt-2 max-h-32 overflow-y-auto">
                    {importResult.errors.map((err, i) => (
                      <p key={i} className="text-xs text-red-600">{err}</p>
                    ))}
                  </div>
                )}
              </div>
            )}

            <button
              onClick={() => { setShowImport(null); setImportResult(null); }}
              className="w-full px-4 py-2 border border-gray-200 rounded-lg text-sm text-gray-600 hover:bg-gray-50"
            >
              关闭
            </button>
          </div>
        </div>
      )}

      {students.length === 0 ? (
        <div className="text-center py-16 bg-white rounded-xl border border-gray-100">
          <p className="text-5xl mb-4">📋</p>
          <p className="text-gray-500 mb-2">暂无学生档案</p>
          <p className="text-gray-400 text-sm mb-4">点击"添加学生"开始建立班级档案，或使用"批量导入"从Excel导入</p>
          <div className="flex justify-center gap-3">
            <Link
              to="/students/new"
              className="px-6 py-2 bg-indigo-600 text-white rounded-lg text-sm font-medium hover:bg-indigo-700"
            >
              添加第一位学生
            </Link>
            <button
              onClick={() => { setShowImport('student'); setImportResult(null); }}
              className="px-6 py-2 border border-indigo-300 text-indigo-600 rounded-lg text-sm font-medium hover:bg-indigo-50"
            >
              从Excel导入
            </button>
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          {students.map((s) => (
            <div key={s.id} className="bg-white rounded-xl p-5 shadow-sm border border-gray-100 hover:shadow-md transition-shadow">
              <div className="flex items-start justify-between">
                <div>
                  <Link to={`/students/${s.id}`} className="text-lg font-semibold text-gray-800 hover:text-indigo-600">
                    {s.name}
                  </Link>
                  <div className="flex flex-wrap gap-1.5 mt-2">
                    {s.character_tags?.map((tag: string) => (
                      <span key={tag} className="px-2 py-0.5 bg-indigo-50 text-indigo-600 text-xs rounded-full">
                        {tag}
                      </span>
                    ))}
                  </div>
                </div>
                <div className="flex gap-2">
                  <Link
                    to={`/students/${s.id}/edit`}
                    className="px-3 py-1 text-xs border border-gray-200 rounded-md hover:bg-gray-50"
                  >
                    编辑
                  </Link>
                  <button
                    onClick={() => handleDelete(s.id)}
                    className="px-3 py-1 text-xs border border-red-200 text-red-500 rounded-md hover:bg-red-50"
                  >
                    删除
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
