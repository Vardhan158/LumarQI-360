import { Link, useNavigate, useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { Button } from './Button';
import { Building2, LogOut, Grid2x2, Handshake, ShieldCheck, LogIn, ArrowRight, Calendar } from 'lucide-react';

export function Navbar() {
  const { user, isAuthenticated, logout } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();

  const isAuthRoute = ['/login', '/register', '/verify', '/forgot-password'].includes(location.pathname);

  if (isAuthRoute) {
    return (
      <header className="app-navbar fixed inset-x-0 top-0 z-50 w-full bg-white border-b border-[#E2E8F0] shadow-xs flex flex-col justify-center px-4 sm:px-6 lg:px-8" style={{ height: '64px' }}>
        <div className="max-w-[1440px] w-full mx-auto flex items-center justify-between h-full">
          <Link to="/" className="flex items-center gap-3 cursor-pointer group shrink-0">
            <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-blue-700 to-indigo-700 text-white flex items-center justify-center shadow-md shadow-blue-600/20">
              <Building2 size={18} />
            </div>
            <span className="font-black text-base sm:text-lg text-[#0F172A]">
              <span>LumarQ<span className="tracking-normal">I</span></span>
              <span className="ml-1 text-[#1D4ED8] font-black">Build360</span>
            </span>
          </Link>
          <div className="flex items-center gap-4 text-xs font-semibold">
            <Link to="/" className="text-blue-600 font-semibold hover:underline flex items-center gap-1">
              ← Back to Website
            </Link>
          </div>
        </div>
      </header>
    );
  }

  const getRoleBadgeStyle = (role) => {
    switch (role) {
      case 'admin': return 'bg-purple-50 text-purple-700 border-purple-200';
      case 'architect': return 'bg-amber-50 text-amber-700 border-amber-200';
      case 'contractor': return 'bg-emerald-50 text-emerald-700 border-emerald-200';
      default: return 'bg-blue-50 text-blue-700 border-blue-200';
    }
  };

  const getRoleLabel = (role) => ['client', 'customer'].includes(String(role || '').toLowerCase())
    ? 'Customer / Property Owner'
    : role;

  const handleNavClick = (navId) => {
    navigate(`/dashboard?nav=${navId}`);
  };

  return (
    <header className="app-navbar fixed inset-x-0 top-0 z-50 w-full bg-white border-b border-[#E2E8F0] shadow-xs flex flex-col justify-center px-4 sm:px-6 lg:px-8 [&_.font-black]:font-bold [&_.font-bold]:font-semibold" style={{ height: '64px' }}>
      <div className="max-w-[1440px] w-full mx-auto flex items-center justify-between h-full">

        {/* Brand & Logo */}
        <Link to="/" className="flex items-center gap-3 cursor-pointer group shrink-0">
          <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-blue-700 to-indigo-700 text-white flex items-center justify-center shadow-md shadow-blue-600/20 group-hover:scale-105 transition-transform">
            <Building2 size={18} />
          </div>
          <div className="flex flex-col">
            <div className="flex items-center gap-2">
              <span className="font-black text-base sm:text-lg leading-none flex items-center gap-1.5 text-[#0F172A]">
                <span>LumarQ<span className="tracking-normal">I</span></span>
                <span className="text-[#1D4ED8] font-black">Build360</span>
              </span>
              <span className="hidden sm:inline-block px-2 py-0.5 text-[10px] font-bold rounded-md tracking-wide uppercase border leading-none bg-slate-100 text-slate-700 border-slate-200">
                Enterprise
              </span>
            </div>
          </div>
        </Link>

        {/* Center Navigation Links */}
        <nav className={`hidden lg:flex items-center gap-1 lg:gap-2 text-xs font-semibold text-[#334155] ${isAuthenticated && location.pathname === '/dashboard' ? 'lg:hidden' : ''}`}>
          {isAuthenticated ? (
            <>
              <button
                type="button"
                onClick={() => handleNavClick('dashboard')}
                className={`px-3 py-2 rounded-lg transition-colors cursor-pointer flex items-center gap-1.5 ${
                  location.search.includes('nav=dashboard') || (!location.search.includes('nav=') && location.pathname === '/dashboard') ? 'text-[#1D4ED8] bg-blue-50 font-bold' : 'hover:text-[#0F172A] hover:bg-slate-100'
                }`}
              >
                <Grid2x2 size={14} />
                <span>Dashboard</span>
              </button>
              <button
                type="button"
                onClick={() => handleNavClick('my_projects')}
                className={`px-3 py-2 rounded-lg transition-colors cursor-pointer flex items-center gap-1.5 ${
                  location.search.includes('nav=my_projects') ? 'text-[#1D4ED8] bg-blue-50 font-bold' : 'hover:text-[#0F172A] hover:bg-slate-100'
                }`}
              >
                <Building2 size={14} />
                <span>My Projects</span>
              </button>
              <button
                type="button"
                onClick={() => handleNavClick('providers')}
                className={`px-3 py-2 rounded-lg transition-colors cursor-pointer flex items-center gap-1.5 ${
                  location.search.includes('nav=providers') ? 'text-[#1D4ED8] bg-blue-50 font-bold' : 'hover:text-[#0F172A] hover:bg-slate-100'
                }`}
              >
                <Handshake size={14} />
                <span>Service Providers</span>
              </button>
              <button
                type="button"
                onClick={() => handleNavClick('support')}
                className={`px-3 py-2 rounded-lg transition-colors cursor-pointer flex items-center gap-1.5 ${
                  location.search.includes('nav=support') ? 'text-[#1D4ED8] bg-blue-50 font-bold' : 'hover:text-[#0F172A] hover:bg-slate-100'
                }`}
              >
                <ShieldCheck size={14} />
                <span>Support &amp; Handover</span>
              </button>
            </>
          ) : (
            <>
              <a href="#process" className="px-3.5 py-2 text-[#334155] hover:text-[#1D4ED8] hover:bg-slate-100 rounded-lg transition-colors">
                Turnkey Process
              </a>
              <a href="#quality" className="px-3.5 py-2 text-[#334155] hover:text-[#1D4ED8] hover:bg-slate-100 rounded-lg transition-colors">
                Quality &amp; Compliance
              </a>
              <a href="#team" className="px-3.5 py-2 text-[#334155] hover:text-[#1D4ED8] hover:bg-slate-100 rounded-lg transition-colors">
                Construction Team
              </a>
            </>
          )}
        </nav>

        {/* Right Status & User Profile */}
        <div className="flex items-center gap-3 sm:gap-4 shrink-0">
          {isAuthenticated && user ? (
            <div className="app-navbar__account flex items-center gap-3">
              <div className="w-8 h-8 rounded-full bg-gradient-to-tr from-blue-700 to-indigo-700 text-white font-bold text-xs flex items-center justify-center shadow-md shadow-blue-600/20 ring-2 ring-blue-100 shrink-0">
                {user.name?.charAt(0).toUpperCase() || 'U'}
              </div>
              <div className="hidden sm:flex flex-col text-left justify-center">
                <span className="text-xs font-bold leading-none text-[#0F172A]">{user.name}</span>
                <span className={`text-[9px] font-bold uppercase tracking-wider px-1.5 py-0.5 rounded-full border w-fit mt-0.5 leading-none ${getRoleBadgeStyle(user.role)}`}>
                  {getRoleLabel(user.role)}
                </span>
              </div>
              <Button variant="outline" size="small" onClick={logout} className="app-navbar__signout gap-1.5 min-h-9 px-3 text-xs" icon={<LogOut size={14} />}>
                Sign Out
              </Button>
            </div>
          ) : (
            <div className="flex items-center gap-2 sm:gap-2.5">
              <button
                type="button"
                onClick={() => navigate('/?demo=true')}
                className="hidden sm:inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-bold rounded-xl border transition-colors cursor-pointer bg-[#EFF6FF] text-[#1D4ED8] border-[#BFDBFE] hover:bg-blue-100"
              >
                <Calendar size={13} className="text-[#1D4ED8]" />
                <span>Book a Demo</span>
              </button>
              <button
                type="button"
                onClick={() => navigate('/login')}
                className="inline-flex items-center justify-center gap-1.5 min-h-9 px-3.5 text-xs font-bold rounded-xl bg-white text-[#0F172A] border border-[#CBD5E1] hover:bg-slate-50 transition-colors cursor-pointer"
              >
                <LogIn size={14} />
                <span>Sign In</span>
              </button>
              <button
                type="button"
                onClick={() => navigate('/register')}
                className="inline-flex items-center justify-center gap-1 min-h-9 px-3.5 text-xs font-bold rounded-xl bg-[#1D4ED8] text-white hover:bg-blue-800 shadow-md shadow-blue-600/20 transition-colors cursor-pointer"
              >
                <span>Start Project</span>
                <ArrowRight size={14} className="ml-1" />
              </button>
            </div>
          )}
        </div>

      </div>
    </header>
  );
}
