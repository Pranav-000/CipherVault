import React, { useState } from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AuthProvider, useAuth } from './context/AuthContext';
import DashboardLayout from './layouts/DashboardLayout';
import LoginPage from './pages/LoginPage';
import RegisterPage from './pages/RegisterPage';
import DashboardPage from './pages/DashboardPage';
import FilesPage from './pages/FilesPage';
import SharesPage from './pages/SharesPage';
import SharedDownloadPage from './pages/SharedDownloadPage';
import AuditPage from './pages/AuditPage';
import UsersPage from './pages/UsersPage';
import ProfilePage from './pages/ProfilePage';
import Toast from './components/Toast';

function ProtectedRoute({ children, adminOnly = false }) {
  const { user, loading } = useAuth();
  if (loading) return <div style={{ padding: 24 }}>Loading...</div>;
  if (!user) return <Navigate to="/login" replace />;
  if (adminOnly && user.role !== 'admin') return <Navigate to="/dashboard" replace />;
  return children;
}

export default function App() {
  const [toast, setToast] = useState('');
  const notify = (msg) => {
    setToast(msg);
    setTimeout(() => setToast(''), 3200);
  };

  return (
    <AuthProvider>
      <BrowserRouter>
        <Routes>
          <Route path="/login" element={<LoginPage />} />
          <Route path="/register" element={<RegisterPage />} />
          <Route path="/shared/:token" element={<SharedDownloadPage />} />
          <Route path="/" element={<ProtectedRoute><DashboardLayout /></ProtectedRoute>}>
            <Route index element={<Navigate to="/dashboard" replace />} />
            <Route path="dashboard" element={<DashboardPage />} />
            <Route path="files" element={<FilesPage notify={notify} />} />
            <Route path="shares" element={<SharesPage notify={notify} />} />
            <Route path="audit" element={<AuditPage />} />
            <Route path="users" element={<ProtectedRoute adminOnly><UsersPage notify={notify} /></ProtectedRoute>} />
            <Route path="profile" element={<ProfilePage notify={notify} />} />
          </Route>
          <Route path="*" element={<Navigate to="/dashboard" replace />} />
        </Routes>
        <Toast message={toast} />
      </BrowserRouter>
    </AuthProvider>
  );
}
