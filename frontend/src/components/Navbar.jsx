import { Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { Button } from './Button';

export function Navbar() {
  const { user, isAuthenticated, logout, apiConnected } = useAuth();

  const getRoleBadgeStyle = (role) => {
    switch (role) {
      case 'admin': return 'bg-purple-50 text-purple-700 border-purple-200';
      case 'architect': return 'bg-amber-50 text-amber-700 border-amber-200';
      case 'contractor': return 'bg-emerald-50 text-emerald-700 border-emerald-200';
      default: return 'bg-blue-50 text-blue-700 border-blue-200';
    }
  };

  return (
    <header className="bg-white/90 backdrop-blur-md sticky top-0 z-50 border-b border-slate-200 px-4 sm:px-8 py-3.5 shadow-xs">
      <div className="max-w-[1600px] mx-auto flex items-center justify-between">

        {/* Brand & Logo - Clicking navigates to Login */}
        <Link to="/" className="flex items-center gap-3 cursor-pointer group">
          <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-blue-600 to-indigo-700 text-white flex items-center justify-center shadow-md shadow-blue-600/20 text-lg group-hover:scale-105 transition-transform">
            🏗️
          </div>
          <div className="flex flex-col">
            <div className="flex items-center gap-2">
              <span className="font-black text-slate-900 text-base sm:text-lg tracking-tight">
                LumarQI <span className="text-blue-600">Build360</span>
              </span>
              <span className="hidden sm:inline-block px-2 py-0.5 bg-slate-100 text-slate-700 text-[10px] font-bold rounded-md tracking-wide uppercase border border-slate-200">
                Enterprise
              </span>
            </div>
            <span className="text-[11px] text-slate-400 font-medium tracking-wide">
              Enterprise Construction & AI Governance Platform
            </span>
          </div>
        </Link>

        {/* Right Status & User Profile */}
        <div className="flex items-center gap-4 sm:gap-6">
          {isAuthenticated && (
            <div className="hidden md:flex items-center gap-2 px-3.5 py-1.5 bg-slate-50 rounded-full border border-slate-200/80 text-xs font-semibold">
              <span className={`w-2.5 h-2.5 rounded-full ${apiConnected ? 'bg-emerald-500 shadow-sm shadow-emerald-500/50' : 'bg-red-500 animate-pulse'}`}></span>
              <span className="text-slate-700">{apiConnected ? 'API Connected' : 'API Offline'}</span>
            </div>
          )}

          {isAuthenticated && user && (
            <div className="flex items-center gap-3.5 pl-4 border-l border-slate-200">
              <div className="w-9 h-9 rounded-full bg-gradient-to-tr from-blue-600 to-indigo-600 text-white font-bold text-xs flex items-center justify-center shadow-md shadow-blue-600/20 ring-2 ring-blue-100">
                {user.name?.charAt(0).toUpperCase() || 'U'}
              </div>
              <div className="hidden sm:flex flex-col text-left">
                <span className="text-xs sm:text-sm font-bold text-slate-900 leading-tight">{user.name}</span>
                <span className={`text-[10px] font-bold uppercase tracking-wider px-1.5 py-0.2 rounded-full border w-fit mt-0.5 ${getRoleBadgeStyle(user.role)}`}>
                  {user.role}
                </span>
              </div>
              <Button variant="outline" size="small" onClick={logout} className="ml-1">
                Sign Out
              </Button>
            </div>
          )}
        </div>

      </div>
    </header>
  );
}
