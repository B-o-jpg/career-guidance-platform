import React from 'react';
import { BrowserRouter as Router, Routes, Route, Navigate } from 'react-router-dom';
import { AuthProvider, useAuth } from './contexts/AuthContext';
import { ToastContainer } from 'react-toastify';
import 'react-toastify/dist/ReactToastify.css';

// Pages
import Login from './pages/Login';
import Register from './pages/Register';
import VerifyEmail from './pages/VerifyEmail';

// Admin
import AdminDashboard from './pages/Admin/Dashboard';
import ManageInstitutions from './pages/Admin/ManageInstitutions';
import ManageCompanies from './pages/Admin/ManageCompanies';
import AdminReports from './pages/Admin/Reports';

// Student
import StudentDashboard from './pages/Student/Dashboard';
import BrowseInstitutions from './pages/Student/BrowseInstitutions';
import MyApplications from './pages/Student/MyApplications';
import UploadTranscript from './pages/Student/UploadTranscript';
import BrowseJobs from './pages/Student/BrowseJobs';
import MyJobApplications from './pages/Student/MyJobApplications';

// Institute
import InstituteDashboard from './pages/Institute/Dashboard';
import ManageFaculties from './pages/Institute/ManageFaculties';
import ManageCourses from './pages/Institute/ManageCourses';
import ViewApplications from './pages/Institute/ViewApplications';

// Company
import CompanyDashboard from './pages/Company/Dashboard';
import PostJob from './pages/Company/PostJob';
import ManageJobs from './pages/Company/ManageJobs';
import ViewApplicants from './pages/Company/ViewApplicants';

const PrivateRoute = ({ children, allowedRoles }) => {
  const { currentUser } = useAuth();

  if (!currentUser) {
    return <Navigate to="/login" />;
  }

  if (allowedRoles && !allowedRoles.includes(currentUser.role)) {
    return <Navigate to={`/${currentUser.role}/dashboard`} />;
  }

  return children;
};

function App() {
  return (
    <Router>
      <AuthProvider>
        <ToastContainer position="top-right" autoClose={3000} />
        <Routes>
          {/* Public Routes */}
          <Route path="/login" element={<Login />} />
          <Route path="/register" element={<Register />} />
          <Route path="/verify-email" element={<VerifyEmail />} />
          <Route path="/" element={<Navigate to="/login" />} />

          {/* Admin Routes */}
          <Route
            path="/admin/dashboard"
            element={
              <PrivateRoute allowedRoles={['admin']}>
                <AdminDashboard />
              </PrivateRoute>
            }
          />
          <Route
            path="/admin/institutions"
            element={
              <PrivateRoute allowedRoles={['admin']}>
                <ManageInstitutions />
              </PrivateRoute>
            }
          />
          <Route
            path="/admin/companies"
            element={
              <PrivateRoute allowedRoles={['admin']}>
                <ManageCompanies />
              </PrivateRoute>
            }
          />
          <Route
            path="/admin/reports"
            element={
              <PrivateRoute allowedRoles={['admin']}>
                <AdminReports />
              </PrivateRoute>
            }
          />

          {/* Student Routes */}
          <Route
            path="/student/dashboard"
            element={
              <PrivateRoute allowedRoles={['student']}>
                <StudentDashboard />
              </PrivateRoute>
            }
          />
          <Route
            path="/student/institutions"
            element={
              <PrivateRoute allowedRoles={['student']}>
                <BrowseInstitutions />
              </PrivateRoute>
            }
          />
          <Route
            path="/student/applications"
            element={
              <PrivateRoute allowedRoles={['student']}>
                <MyApplications />
              </PrivateRoute>
            }
          />
          <Route
            path="/student/transcript"
            element={
              <PrivateRoute allowedRoles={['student']}>
                <UploadTranscript />
              </PrivateRoute>
            }
          />
          <Route
            path="/student/jobs"
            element={
              <PrivateRoute allowedRoles={['student']}>
                <BrowseJobs />
              </PrivateRoute>
            }
          />
          <Route
            path="/student/job-applications"
            element={
              <PrivateRoute allowedRoles={['student']}>
                <MyJobApplications />
              </PrivateRoute>
            }
          />

          {/* Institute Routes */}
          <Route
            path="/institute/dashboard"
            element={
              <PrivateRoute allowedRoles={['institute']}>
                <InstituteDashboard />
              </PrivateRoute>
            }
          />
          <Route
            path="/institute/faculties"
            element={
              <PrivateRoute allowedRoles={['institute']}>
                <ManageFaculties />
              </PrivateRoute>
            }
          />
          <Route
            path="/institute/courses"
            element={
              <PrivateRoute allowedRoles={['institute']}>
                <ManageCourses />
              </PrivateRoute>
            }
          />
          <Route
            path="/institute/applications"
            element={
              <PrivateRoute allowedRoles={['institute']}>
                <ViewApplications />
              </PrivateRoute>
            }
          />

          {/* Company Routes */}
          <Route
            path="/company/dashboard"
            element={
              <PrivateRoute allowedRoles={['company']}>
                <CompanyDashboard />
              </PrivateRoute>
            }
          />
          <Route
            path="/company/post-job"
            element={
              <PrivateRoute allowedRoles={['company']}>
                <PostJob />
              </PrivateRoute>
            }
          />
          <Route
            path="/company/jobs"
            element={
              <PrivateRoute allowedRoles={['company']}>
                <ManageJobs />
              </PrivateRoute>
            }
          />
          <Route
            path="/company/applicants/:jobId"
            element={
              <PrivateRoute allowedRoles={['company']}>
                <ViewApplicants />
              </PrivateRoute>
            }
          />
        </Routes>
      </AuthProvider>
    </Router>
  );
}

export default App;