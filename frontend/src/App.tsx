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

export default function App() {
  return (
    <BrowserRouter>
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
          <Route path="/comments" element={<CommentFactory />} />
          <Route path="/communication" element={<Communication />} />
          <Route path="/activities" element={<ActivityDesign />} />
          <Route path="/mediation" element={<MediationPage />} />
          <Route path="/treehole" element={<TreeHole />} />
          <Route path="/observations" element={<ObservationPage />} />
        </Route>
      </Routes>
    </BrowserRouter>
  );
}
