import { Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { Button } from './Button';
import { Building2, LogOut } from 'lucide-react';

export function Navbar() {
  const { user, isAuthenticated, logout } = useAuth();

  const getRoleBadgeStyle = (role) => {
    switch (role) {
      case 'admin': return 'bg-purple-50 text-purple-700 border-purple-200';
      case 'architect': return 'bg-amber-50 text-amber-700 border-amber-200';
      case 'contractor': return 'bg-emerald-50 text-emerald-700 border-emerald-200';
      default: return 'bg-blue-50 text-blue-700 border-blue-200';
    }
  };

  return (
    <header className="app-navbar bg-white/90 backdrop-blur-md sticky top-0 z-50 border-b border-slate-200 shadow-xs flex flex-col justify-center [&_.font-black]:font-bold [&_.font-bold]:font-semibold" style={{ height: '64px', paddingLeft: '24px', paddingRight: '24px' }}>
      <div className="max-w-[1600px] w-full mx-auto flex items-center justify-between h-full">

        {/* Brand & Logo - Clicking navigates to Login */}
        <Link to="/" className="flex items-center gap-3 cursor-pointer group">
          <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-blue-600 to-indigo-700 text-white flex items-center justify-center shadow-md shadow-blue-600/20 group-hover:scale-105 transition-transform">
            <Building2 size={18} />
          </div>
          <div className="flex flex-col">
            <div className="flex items-center gap-2">
              <span className="font-black text-slate-900 text-base sm:text-lg tracking-tight leading-none">
                LumarQI <span className="text-blue-600">Build360</span>
              </span>
              <span className="hidden sm:inline-block px-2 py-0.5 bg-slate-100 text-slate-700 text-[10px] font-bold rounded-md tracking-wide uppercase border border-slate-200 leading-none">
                Enterprise
              </span>
            </div>
          </div>
        </Link>

        {/* Right Status & User Profile */}
        <div className="flex items-center gap-4 sm:gap-6">
          {isAuthenticated && user && (
            <div className="app-navbar__account flex items-center gap-4 pl-5">
              <div className="w-8 h-8 rounded-full bg-gradient-to-tr from-blue-600 to-indigo-600 text-white font-bold text-xs flex items-center justify-center shadow-md shadow-blue-600/20 ring-2 ring-blue-100 shrink-0">
                {user.name?.charAt(0).toUpperCase() || 'U'}
              </div>
              <div className="hidden sm:flex flex-col text-left justify-center">
                <span className="text-sm font-bold text-slate-900 leading-none">{user.name}</span>
                <span className={`text-[10px] font-bold uppercase tracking-wider px-1.5 py-0.5 rounded-full border w-fit mt-1 leading-none ${getRoleBadgeStyle(user.role)}`}>
                  {user.role}
                </span>
              </div>
              <Button variant="outline" size="small" onClick={logout} className="app-navbar__signout ml-0 min-h-10 gap-1.5 px-4" icon={<LogOut size={14} />}>
                Sign Out
              </Button>
            </div>
          )}
        </div>

      </div>
    </header>
  );
}
