import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import Layout from './components/Layout';
import AdminLayout from './components/AdminLayout';
import Dashboard from './pages/Dashboard';
import HomePage from './pages/HomePage';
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
import LoginPage from './pages/LoginPage';
import RegisterPage from './pages/RegisterPage';
import UserManagement from './pages/admin/UserManagement';
import AdminStats from './pages/admin/AdminStats';
import { hasToken, getCurrentUser } from './api';
import { ConfirmProvider } from './components/ConfirmProvider';
import { SemesterProvider } from './contexts/SemesterContext';

function AuthGate({ children }: { children: React.ReactNode }) {
  if (!hasToken()) {
    return <Navigate to="/login" replace />;
  }
  return <>{children}</>;
}

function AdminGate({ children }: { children: React.ReactNode }) {
  const user = getCurrentUser();
  if (!user || user.role !== 'admin') {
    return <Navigate to="/" replace />;
  }
  return <>{children}</>;
}

export default function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/login" element={<LoginPage />} />
        <Route path="/register" element={<RegisterPage />} />

        {/* 首页 - 3D书架 */}
        <Route element={
          <AuthGate>
            <ConfirmProvider>
              <SemesterProvider>
                <HomePage />
              </SemesterProvider>
            </ConfirmProvider>
          </AuthGate>
        }>
          <Route path="/" element={<HomePage />} />
        </Route>

        {/* 其他功能页面 - 使用Layout */}
        <Route element={
          <AuthGate>
            <ConfirmProvider>
              <SemesterProvider>
                <Layout />
              </SemesterProvider>
            </ConfirmProvider>
          </AuthGate>
        }>
          <Route path="/dashboard" element={<Dashboard />} />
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

          <Route element={<AdminGate><AdminLayout /></AdminGate>}>
            <Route path="/admin/users" element={<UserManagement />} />
            <Route path="/admin/stats" element={<AdminStats />} />
          </Route>
        </Route>
      </Routes>
    </BrowserRouter>
  );
}
