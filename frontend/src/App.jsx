import { useEffect } from 'react';
import { BrowserRouter, Routes, Route, Navigate, useNavigate, useLocation } from 'react-router-dom';
import { AuthProvider, useAuth } from './context/AuthContext';
import { ToastProvider } from './context/ToastContext';
import { Navbar } from './components/Navbar';
import { LandingPage } from './pages/LandingPage';
import { LoginPage } from './pages/LoginPage';
import { RegisterPage } from './pages/RegisterPage';
import { VerifyOtpPage } from './pages/VerifyOtpPage';
import { ForgotPasswordPage } from './pages/ForgotPasswordPage';
import { DashboardPage } from './pages/DashboardPage';
import { RoleWorkspace } from './components/RoleWorkspace';

function ScrollToTop() {
  const { pathname, search } = useLocation();

  useEffect(() => {
    window.scrollTo({
      top: 0,
      left: 0,
      behavior: 'instant',
    });
  }, [pathname, search]);

  return null;
}

function AppRoutes() {
  const { isAuthenticated, isInitializing, user } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();

  if (isInitializing) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center bg-slate-50 text-slate-600 gap-3">
        <div className="w-10 h-10 border-4 border-slate-200 border-t-blue-600 rounded-full animate-spin"></div>
        <p className="text-sm font-medium">Initializing Build360 authentication...</p>
      </div>
    );
  }

  const renderDashboard = () => (
    <main className="flex-1 flex w-full max-w-[1600px] mx-auto h-[calc(100vh-64px)] overflow-hidden bg-slate-50">
      {user?.role === 'architect' ? (
        <RoleWorkspace role="architect" />
      ) : user?.role === 'contractor' ? (
        <RoleWorkspace role="contractor" />
      ) : user?.role === 'admin' ? (
        <RoleWorkspace role="admin" />
      ) : ['supplier', 'material_supplier'].includes(user?.role) ? (
        <RoleWorkspace role="supplier" />
      ) : user?.role === 'government_assistant' ? (
        <RoleWorkspace role="government_assistant" />
      ) : user?.role === 'interior_designer' ? (
        <RoleWorkspace role="interior_designer" />
      ) : user?.role === 'client' ? (
        <DashboardPage />
      ) : (
        <div className="w-full h-full overflow-y-auto" style={{ padding: '24px' }}>
          <section className="max-w-xl mx-auto mt-12 rounded-xl border border-amber-200 bg-amber-50 p-6 text-center">
            <h1 className="text-lg font-bold text-slate-900">Access Denied</h1>
            <p className="mt-2 text-sm text-slate-600">Your account does not have access to the Customer Workspace.</p>
          </section>
        </div>
      )}
    </main>
  );

  return (
    <Routes>
      {/* Public Routes */}
      <Route
        path="/"
        element={
          isAuthenticated ? (
            <Navigate to="/dashboard" replace />
          ) : (
            <LandingPage />
          )
        }
      />
      <Route
        path="/login"
        element={
          isAuthenticated ? (
            <Navigate to="/dashboard" replace />
          ) : (
            <main className="flex-1 w-full mx-auto flex flex-col items-center justify-center min-h-[calc(100vh-56px)] py-4 px-4 sm:px-6 lg:px-8">
              <LoginPage
                onSwitchToRegister={() => navigate('/register')}
                onForgotPassword={() => navigate('/forgot-password')}
                onVerifyOtp={() => navigate('/verify')}
                notice={location.state?.notice}
              />
            </main>
          )
        }
      />
      <Route
        path="/register"
        element={
          isAuthenticated ? (
            <Navigate to="/dashboard" replace />
          ) : (
            <main className="flex-1 w-full mx-auto flex flex-col items-center justify-center min-h-[calc(100vh-56px)] py-4 px-4 sm:px-6 lg:px-8">
              <RegisterPage
                onSwitchToLogin={() => navigate('/login')}
                onRegistrationSuccess={(email, requiresPasswordSetup, resendCooldownSeconds) => navigate('/verify', { state: { email, requiresPasswordSetup, resendCooldownSeconds } })}
              />
            </main>
          )
        }
      />
      <Route
        path="/verify"
        element={
          isAuthenticated ? (
            <Navigate to="/dashboard" replace />
          ) : (
            <main className="flex-1 w-full mx-auto flex flex-col items-center justify-center min-h-screen py-2 px-4 sm:px-6 lg:px-8">
              <VerifyOtpPage
                onBackToLogin={() => navigate('/login')}
              />
            </main>
          )
        }
      />
      <Route
        path="/forgot-password"
        element={
          isAuthenticated ? (
            <Navigate to="/dashboard" replace />
          ) : (
            <main className="flex-1 w-full mx-auto flex flex-col items-center justify-center min-h-screen py-2 px-4 sm:px-6 lg:px-8">
              <ForgotPasswordPage
                onBackToLogin={() => navigate('/login')}
                onPasswordUpdated={() => navigate('/login', { replace: true, state: { notice: 'Password updated, please sign in.' } })}
              />
            </main>
          )
        }
      />

      {/* Protected Dashboard Route */}
      <Route
        path="/dashboard"
        element={
          isAuthenticated ? (
            renderDashboard()
          ) : (
            <Navigate to="/login" replace />
          )
        }
      />

      {/* Catch-all */}
      <Route path="*" element={<Navigate to={isAuthenticated ? "/dashboard" : "/"} replace />} />
    </Routes>
  );
}

function MainContent() {
  const location = useLocation();
  const isDashboard = location.pathname.startsWith('/dashboard');
  const isLoginPage = location.pathname === '/login';
  const isAuthEntryPage = isLoginPage || ['/register', '/verify', '/forgot-password'].includes(location.pathname);

  return (
    <div className={`flex flex-col font-sans ${isDashboard ? 'h-screen overflow-hidden bg-slate-100' : isAuthEntryPage ? 'h-screen overflow-hidden bg-[#F4F6FA] text-slate-900' : 'min-h-screen bg-slate-950 text-slate-100 overflow-x-hidden'}`}>
      <ScrollToTop />
      {!isAuthEntryPage && <Navbar />}
      {!isAuthEntryPage && <div aria-hidden="true" className="h-16 shrink-0" />}
      <AppRoutes />
    </div>
  );
}

export default function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <ToastProvider>
          <MainContent />
        </ToastProvider>
      </AuthProvider>
    </BrowserRouter>
  );
}
