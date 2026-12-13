import { useCallback, useEffect, useState } from 'react';
import { customerService } from '../../services/customerService';
import { Button } from '../Button';
import { Card } from '../Card';

export function NotificationsPanel() {
  const [notifications, setNotifications] = useState([]);
  const [currentBlockers, setCurrentBlockers] = useState([]);
  const [currentStatusError, setCurrentStatusError] = useState('');
  const [loading, setLoading] = useState(true);
  const [loaded, setLoaded] = useState(false);
  const [error, setError] = useState('');
  const refresh = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [notificationResult, projectResult] = await Promise.allSettled([
        customerService.getNotifications(),
        customerService.getProjects(),
      ]);
      if (notificationResult.status !== 'fulfilled' || !Array.isArray(notificationResult.value.data)) {
        throw new Error(notificationResult.status === 'rejected' ? notificationResult.reason?.message : 'The server returned unavailable notification data.');
      }
      setNotifications(notificationResult.value.data);
      if (projectResult.status !== 'fulfilled' || !Array.isArray(projectResult.value.data)) {
        setCurrentBlockers([]);
        setCurrentStatusError(projectResult.status === 'rejected' ? projectResult.reason?.message || 'Current project status is unavailable.' : 'The server returned unavailable project status data.');
        setLoaded(true);
        return;
      }
      setCurrentStatusError('');
      const blockers = projectResult.value.data.flatMap((project) => (Array.isArray(project.progressionBlockers) ? project.progressionBlockers : [])
        .filter((blocker) => blocker?.id === 'ownership_evidence'
          || blocker?.id === 'co_owner_authorization'
          || String(blocker?.id || '').startsWith('co_owner:')
          || blocker?.id === 'feasibility_review')
        .map((blocker) => ({ ...blocker, projectId: project._id, projectName: project.name || 'Project' })));
      setCurrentBlockers([...new Map(blockers.map((blocker) => [`${blocker.projectId}:${blocker.id}`, blocker])).values()]);
      setLoaded(true);
    } catch (err) {
      setError(err.message || 'Could not load notifications.');
    } finally {
      setLoading(false);
    }
  }, []);
  useEffect(() => { refresh(); }, [refresh]);

  return <Card title="Project Notifications" headerAction={<Button variant="outline" size="small" loading={loading} onClick={refresh}>Refresh</Button>}>
    {error && <div role="alert" className="mb-3 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700"><p>{error}</p>{loaded && <p className="mt-1 text-xs">Showing the last successfully loaded notifications and status, which may be outdated.</p>}<Button className="mt-2" variant="outline" size="small" loading={loading} onClick={refresh}>Retry</Button></div>}
    {loading && !loaded ? <p className="py-8 text-center text-sm text-slate-500">Loading notifications…</p> : !loaded ? null : <div className="space-y-5">
      <section aria-label="Current project progression blockers">
        <h3 className="mb-2 text-sm font-semibold text-slate-900">Current Project Progression Status</h3>
        {currentStatusError && <p role="status" className="mb-2 text-sm text-amber-800">{currentStatusError}</p>}
        {currentBlockers.length === 0
          ? <p className="text-sm text-slate-600">No current ownership or feasibility blockers.</p>
          : <div className="space-y-2">{currentBlockers.map((blocker) => <div key={`${blocker.projectId}:${blocker.id}`} className="rounded-lg border border-amber-200 bg-amber-50 p-3"><p className="font-semibold text-slate-900">{blocker.projectName}</p><p className="mt-1 text-sm text-amber-900">{blocker.message || 'Project progression is blocked pending prerequisite review.'}</p></div>)}</div>}
      </section>
      <section aria-label="Notification history">
        <h3 className="mb-2 text-sm font-semibold text-slate-900">Notification History</h3>
        {notifications.length === 0
          ? <p className="text-sm text-slate-600">No saved project notifications.</p>
          : <div className="space-y-2">{notifications.map((notification) => <div key={`${notification.projectId}-${notification.id}`} className="rounded-lg border border-slate-200 bg-slate-50 p-3"><p className="font-semibold text-slate-900">{notification.projectName || 'Project name unavailable'}</p><p className="text-sm text-slate-700">{notification.message || 'Notification details unavailable'}</p><p className="mt-1 text-xs text-slate-500">{notification.createdAt ? new Date(notification.createdAt).toLocaleString() : 'Timestamp unavailable'}</p></div>)}</div>}
      </section>
    </div>}
  </Card>;
}
