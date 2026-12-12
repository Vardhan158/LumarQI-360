import { AuthProvider, useAuth } from './context/AuthContext';
import { Navbar } from './components/Navbar';
import { LoginPage } from './pages/LoginPage';
import { DashboardPage } from './pages/DashboardPage';
import { FeasibilityReviewPanel } from './components/customer/FeasibilityReviewPanel';

function MainContent() {
  const { isAuthenticated, isLoading, user } = useAuth();

  if (isLoading) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center bg-slate-50 text-slate-600 gap-3">
        <div className="w-10 h-10 border-4 border-slate-200 border-t-blue-600 rounded-full animate-spin"></div>
        <p className="text-sm font-medium">Initializing Build360 authentication...</p>
      </div>
    );
  }

  return (
    <div className="min-h-screen flex flex-col bg-slate-100 font-sans">
      <Navbar />
      <main className={`flex-1 w-full mx-auto ${!isAuthenticated ? 'flex flex-col items-center justify-center min-h-[calc(100vh-72px)] py-10 px-4 sm:px-6 lg:px-8' : 'max-w-7xl p-4 sm:p-6'}`}>
        {isAuthenticated ? (
          user?.role === 'architect' ? (
            <FeasibilityReviewPanel role="architect" />
          ) : ['client', 'admin'].includes(user?.role) ? (
            <DashboardPage />
          ) : (
            <section className="max-w-xl mx-auto mt-12 rounded-xl border border-amber-200 bg-amber-50 p-6 text-center">
              <h1 className="text-lg font-bold text-slate-900">Access Denied</h1>
              <p className="mt-2 text-sm text-slate-600">Your account does not have access to the Customer Workspace.</p>
            </section>
          )
        ) : <LoginPage />}
      </main>
    </div>
  );
}

export default function App() {
  return (
    <AuthProvider>
      <MainContent />
    </AuthProvider>
  );
}
