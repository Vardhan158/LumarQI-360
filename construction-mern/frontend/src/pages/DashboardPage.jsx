import { useAuth } from '../context/AuthContext';
import { Card } from '../components/Card';
import { Button } from '../components/Button';

export function DashboardPage() {
  const { user, logout } = useAuth();

  return (
    <div className="simple-dashboard-container">
      <Card className="dashboard-card" title={`Welcome, ${user?.name || 'User'}!`}>
        <div className="user-info-box">
          <p><strong>Email:</strong> {user?.email}</p>
          <p><strong>Role:</strong> <span className="text-capitalize">{user?.role}</span></p>
          <p><strong>MongoDB ID:</strong> <code>{user?.id}</code></p>
        </div>

        <div className="dashboard-actions">
          <Button variant="outline" onClick={logout} fullWidth>
            Sign Out
          </Button>
        </div>
      </Card>
    </div>
  );
}
