import React from 'react';
import { BrowserRouter as Router, Routes, Route, Navigate } from 'react-router-dom';

// --- Context Providers ---
import { AuthProvider, useAuth } from './context/AuthContext';
import { TaskProvider } from './context/TaskContext'; 
import { SettingsProvider } from './context/SettingsContext';
import { MaintenanceProvider } from './context/MaintenanceContext';
import { ThemeProvider } from './context/ThemeContext';
import { AdminProvider } from './context/AdminContext';
import { FocusTimerProvider } from './context/FocusTimerContext';
import { useMaintenance } from './context/MaintenanceContext';

// --- Auth Pages ---
import LandingPage from './pages/LandingPage';
import LoginPage from './pages/LoginPage';
import RegisterPage from './pages/RegisterPage';
import ForgotPasswordPage from './pages/ForgotPasswordPage';
import ResetPasswordPage from './pages/ResetPasswordPage';
import SupportPage from './pages/SupportPage';

// --- Admin Auth & Portal Pages ---
import AdminLoginPage from './pages/AdminLoginPage';
import AdminRegisterPage from './pages/AdminRegisterPage';
import AdminDashboardPage from './pages/AdminDashboardPage';
import StudentManagementPage from './pages/StudentManagementPage';
import ResourceModerationPage from './pages/ResourceModerationPage';
import SystemSettingsPage from './pages/SystemSettingsPage';
import AdminProfilePage from './pages/AdminProfilePage';
import AdminNotificationsPage from './pages/AdminNotificationsPage';

// --- Main App Pages (Student) ---
import DashboardPage from './pages/DashboardPage';
import TaskManagementPage from './pages/TaskManagementPage'; 
import CalendarPage from './pages/CalendarPage';
import StudyToolsPage from './pages/StudyToolsPage';
import FlashcardsPage from './pages/FlashcardsPage';
import AIAssistantPage from './pages/AIAssistantPage';
import SettingsPage from './pages/SettingsPage';
import ProfilePage from './pages/ProfilePage';
import ChangePasswordPage from './pages/ChangePasswordPage';
import NotificationsPage from './pages/NotificationsPage';
import FocusTimerPage from './pages/FocusTimerPage';
import PersonalLibraryPage from './pages/PersonalLibraryPage';
import AcademicAnalyticsPage from './pages/AcademicAnalyticsPage';
import ExamCountdownPage from './pages/ExamCountdownPage';
import StudyPlanGeneratorPage from './pages/StudyPlanGeneratorPage';

import ThemeController from './components/ThemeController';

import './App.css';
import './responsive.css';
import './premium.css';
import './page-enhancements.css';
import './landing-theme.css';
import './dark-theme.css';
import './liquid-glass.css';

const ProtectedRoute = ({ children, requiredRole }) => {
  const { user, loading } = useAuth();
  const { isMaintenanceMode } = useMaintenance();

  if (loading) {
    return (
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', height: '100vh', color: '#666', fontFamily: 'Inter, sans-serif' }}>
        Loading...
      </div>
    );
  }

  if (!user) {
    return <Navigate to={requiredRole === 'Admin' ? '/admin/login' : '/login'} replace />;
  }

  // Admins keep working during maintenance; all student routes show a maintenance screen.
  if (requiredRole === 'Student' && user.role === 'Student' && isMaintenanceMode) {
    return (
      <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', minHeight: '100vh', padding: '24px', textAlign: 'center', fontFamily: 'Inter, sans-serif', background: '#FFF8F5' }}>
        <div style={{ fontSize: '48px', marginBottom: '16px' }} aria-hidden="true">🛠️</div>
        <h1 style={{ margin: '0 0 10px', fontSize: '1.7rem', color: '#1F2937' }}>We&apos;ll be right back</h1>
        <p style={{ maxWidth: '460px', color: '#6B7280', lineHeight: 1.6 }}>
          CampusMatrix is currently under maintenance. Your data is safe and the portal will be available again shortly.
        </p>
      </div>
    );
  }

  if (requiredRole && user.role !== requiredRole) {
    return <Navigate to={user.role === 'Admin' ? '/admin' : '/dashboard'} replace />;
  }

  return children;
};

const NotFoundRedirect = () => {
  const { user, loading } = useAuth();

  if (loading) return null;
  if (user?.role === 'Admin') return <Navigate to="/admin" replace />;
  if (user) return <Navigate to="/dashboard" replace />;
  return <Navigate to="/" replace />;
};

function App() {
  return (
    <ThemeProvider>
      <MaintenanceProvider>
        <AuthProvider>
          <SettingsProvider>
            <AdminProvider>
              <Router>
                <ThemeController />
                <FocusTimerProvider>
                  <TaskProvider> 
                    <Routes>
                    {/* Public Auth Routes */}
                    <Route path="/" element={<LandingPage />} />
                    <Route path="/login" element={<LoginPage />} />
                    <Route path="/register" element={<RegisterPage />} />
                    <Route path="/forgot-password" element={<ForgotPasswordPage />} />
                    <Route path="/reset-password" element={<ResetPasswordPage />} />
                    <Route path="/support" element={<SupportPage />} />

                    {/* Admin Auth Routes */}
                    <Route path="/admin/login" element={<AdminLoginPage />} />
                    <Route path="/admin/register" element={<AdminRegisterPage />} />
                    
                    {/* Protected Main Routes (Student Dashboard & Tools) */}
                    <Route path="/dashboard" element={<ProtectedRoute requiredRole="Student"><DashboardPage /></ProtectedRoute>} />
                    <Route path="/tasks" element={<ProtectedRoute requiredRole="Student"><TaskManagementPage /></ProtectedRoute>} />
                    <Route path="/task-manager" element={<ProtectedRoute requiredRole="Student"><TaskManagementPage /></ProtectedRoute>} />
                    <Route path="/calendar" element={<ProtectedRoute requiredRole="Student"><CalendarPage /></ProtectedRoute>} />
                    <Route path="/study-tools" element={<ProtectedRoute requiredRole="Student"><StudyToolsPage /></ProtectedRoute>} />
                    <Route path="/smart-flashcards" element={<ProtectedRoute requiredRole="Student"><FlashcardsPage /></ProtectedRoute>} />
                    <Route path="/focus-timer" element={<ProtectedRoute requiredRole="Student"><FocusTimerPage /></ProtectedRoute>} />
                    <Route path="/ai-assistant" element={<ProtectedRoute requiredRole="Student"><AIAssistantPage /></ProtectedRoute>} />
                    <Route path="/settings" element={<ProtectedRoute requiredRole="Student"><SettingsPage /></ProtectedRoute>} />
                    <Route path="/profile" element={<ProtectedRoute requiredRole="Student"><ProfilePage /></ProtectedRoute>} />
                    <Route path="/change-password" element={<ProtectedRoute requiredRole="Student"><ChangePasswordPage /></ProtectedRoute>} />
                    <Route path="/notifications" element={<ProtectedRoute requiredRole="Student"><NotificationsPage /></ProtectedRoute>} />
                    <Route path="/personal-library" element={<ProtectedRoute requiredRole="Student"><PersonalLibraryPage /></ProtectedRoute>} />
                    <Route path="/academic-analytics" element={<ProtectedRoute requiredRole="Student"><AcademicAnalyticsPage /></ProtectedRoute>} />
                    <Route path="/exam-countdown" element={<ProtectedRoute requiredRole="Student"><ExamCountdownPage /></ProtectedRoute>} />
                    <Route path="/study-plan-generator" element={<ProtectedRoute requiredRole="Student"><StudyPlanGeneratorPage /></ProtectedRoute>} />

                    {/* Admin Portal Routes */}
                    <Route path="/admin" element={<ProtectedRoute requiredRole="Admin"><AdminDashboardPage /></ProtectedRoute>} />
                    <Route path="/admin/users" element={<ProtectedRoute requiredRole="Admin"><StudentManagementPage /></ProtectedRoute>} />
                    <Route path="/admin/resources" element={<ProtectedRoute requiredRole="Admin"><ResourceModerationPage /></ProtectedRoute>} />
                    <Route path="/admin/settings" element={<ProtectedRoute requiredRole="Admin"><SystemSettingsPage /></ProtectedRoute>} />
                    <Route path="/admin/profile" element={<ProtectedRoute requiredRole="Admin"><AdminProfilePage /></ProtectedRoute>} />
                    <Route path="/admin/notifications" element={<ProtectedRoute requiredRole="Admin"><AdminNotificationsPage /></ProtectedRoute>} />
                    <Route path="*" element={<NotFoundRedirect />} />
                    </Routes>
                  </TaskProvider>
                </FocusTimerProvider>
              </Router>
            </AdminProvider>
          </SettingsProvider>
        </AuthProvider>
      </MaintenanceProvider>
    </ThemeProvider>
  );
}

export default App;