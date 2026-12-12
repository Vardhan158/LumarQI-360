import { useCallback, useEffect, useState } from 'react';
import { customerService } from '../../services/customerService';
import { Button } from '../Button';
import { Card } from '../Card';

export function NotificationsPanel() {
  const [notifications, setNotifications] = useState([]);
  const [loading, setLoading] = useState(true);
  const [loaded, setLoaded] = useState(false);
  const [error, setError] = useState('');
  const refresh = useCallback(async () => {
    setLoading(true); setError('');
    try { const response = await customerService.getNotifications(); if (!Array.isArray(response.data)) throw new Error('The server returned unavailable notification data.'); setNotifications(response.data); setLoaded(true); }
    catch (err) { setError(err.message || 'Could not load notifications.'); }
    finally { setLoading(false); }
  }, []);
  useEffect(() => { refresh(); }, [refresh]);
  return <Card title="Project Notifications" headerAction={<Button variant="outline" size="small" loading={loading} onClick={refresh}>Refresh</Button>}>
    {error && <div role="alert" className="mb-3 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700"><p>{error}</p>{loaded && <p className="mt-1 text-xs">Showing the last successfully loaded notifications, which may be outdated.</p>}<Button className="mt-2" variant="outline" size="small" loading={loading} onClick={refresh}>Retry</Button></div>}
    {loading && !loaded ? <p className="py-8 text-center text-sm text-slate-500">Loading notifications…</p> : !loaded ? null : notifications.length === 0 ? <p className="py-8 text-center text-sm text-slate-500">No saved project notifications.</p> : <div className="space-y-2">{notifications.map((notification) => <div key={`${notification.projectId}-${notification.id}`} className="rounded-lg border border-slate-200 bg-slate-50 p-3"><p className="font-semibold text-slate-900">{notification.projectName || 'Project name unavailable'}</p><p className="text-sm text-slate-700">{notification.message || 'Notification details unavailable'}</p><p className="mt-1 text-xs text-slate-500">{notification.createdAt ? new Date(notification.createdAt).toLocaleString() : 'Timestamp unavailable'}</p></div>)}</div>}
  </Card>;
}
