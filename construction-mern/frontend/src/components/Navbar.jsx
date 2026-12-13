import { useAuth } from '../context/AuthContext';
import { Button } from './Button';

export function Navbar() {
  const { user, isAuthenticated, logout, apiConnected } = useAuth();

  return (
    <header className="navbar-header">
      <div className="navbar-container">
        <div className="navbar-brand">
          <div className="brand-icon">🏗️</div>
          <div className="brand-text">
            <span className="brand-title">LumarQI Build360</span>
            <span className="brand-badge">Construction MERN</span>
          </div>
        </div>

        <div className="navbar-actions">
          <div className={`status-indicator ${apiConnected ? 'online' : 'offline'}`}>
            <span className="status-dot"></span>
            <span className="status-text">{apiConnected ? 'API Connected' : 'API Offline'}</span>
          </div>

          {isAuthenticated && user && (
            <div className="user-profile-widget">
              <div className="user-avatar">{user.name?.charAt(0).toUpperCase() || 'U'}</div>
              <div className="user-details">
                <span className="user-name">{user.name}</span>
                <span className="user-role-chip">{user.role}</span>
              </div>
              <Button variant="outline" size="small" onClick={logout} className="logout-btn">
                Sign Out
              </Button>
            </div>
          )}
        </div>
      </div>
    </header>
  );
}
