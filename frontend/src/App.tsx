import { useState } from 'react';
import { BrowserRouter, Routes, Route } from 'react-router-dom';
import Layout from './components/Layout';
import Dashboard from './pages/Dashboard';
import StudentList from './pages/StudentList';
import StudentDetail from './pages/StudentDetail';
import StudentForm from './pages/StudentForm';
import ClassInfoPage from './pages/ClassInfoPage';
import EventsPage from './pages/EventsPage';
import EventForm from './pages/EventForm';
import CommentFactory from './pages/CommentFactory';
import Communication from './pages/Communication';
import ActivityDesign from './pages/ActivityDesign';
import MediationPage from './pages/MediationPage';
import TreeHole from './pages/TreeHole';
import ObservationPage from './pages/ObservationPage';
import SemesterReportPage from './pages/SemesterReport';
import EventDetail from './pages/EventDetail';
import { hasToken, setToken } from './api';
import { ConfirmProvider } from './components/ConfirmProvider';
import { SemesterProvider } from './contexts/SemesterContext';

function AuthGate({ children }: { children: React.ReactNode }) {
  const [token, setTokenInput] = useState('');
  const [authed, setAuthed] = useState(hasToken());

  if (authed) return <>{children}</>;

  return (
    <div className="min-h-screen flex items-center justify-center bg-gray-50">
      <div className="bg-white rounded-xl p-8 shadow-sm border border-gray-100 w-full max-w-sm">
        <h2 className="text-xl font-bold text-gray-800 mb-2" style={{fontFamily: "'Noto Serif SC', serif"}}>瀛怀朝夕</h2>
        <p className="text-xs text-gray-400 mb-1">瀛怀纳山海，朝夕伴师行</p>
        <p className="text-sm text-gray-500 mb-4">请输入访问令牌以继续</p>
        <input
          type="password"
          value={token}
          onChange={(e) => setTokenInput(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && token.trim()) {
              setToken(token.trim());
              setAuthed(true);
            }
          }}
          className="w-full px-3 py-2 border border-gray-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500 mb-3"
          placeholder="访问令牌"
          autoFocus
        />
        <button
          onClick={() => { if (token.trim()) { setToken(token.trim()); setAuthed(true); } }}
          disabled={!token.trim()}
          className="w-full px-4 py-2 bg-indigo-600 text-white rounded-lg text-sm font-medium hover:bg-indigo-700 disabled:opacity-50"
        >
          进入
        </button>
      </div>
    </div>
  );
}

export default function App() {
  return (
    <BrowserRouter>
      <AuthGate>
        <ConfirmProvider>
          <SemesterProvider>
            <Routes>
            <Route element={<Layout />}>
              <Route path="/" element={<Dashboard />} />
              <Route path="/students" element={<StudentList />} />
              <Route path="/students/new" element={<StudentForm />} />
              <Route path="/students/:id" element={<StudentDetail />} />
              <Route path="/students/:id/edit" element={<StudentForm />} />
              <Route path="/class-info" element={<ClassInfoPage />} />
              <Route path="/events" element={<EventsPage />} />
              <Route path="/events/new" element={<EventForm />} />
              <Route path="/events/:id" element={<EventDetail />} />
              <Route path="/comments" element={<CommentFactory />} />
              <Route path="/communication" element={<Communication />} />
              <Route path="/activities" element={<ActivityDesign />} />
              <Route path="/mediation" element={<MediationPage />} />
              <Route path="/treehole" element={<TreeHole />} />
              <Route path="/observations" element={<ObservationPage />} />
              <Route path="/report" element={<SemesterReportPage />} />
            </Route>
            </Routes>
          </SemesterProvider>
        </ConfirmProvider>
      </AuthGate>
    </BrowserRouter>
  );
}
