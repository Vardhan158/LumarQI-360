import { useCallback, useEffect, useState } from 'react';
import { customerService } from '../services/customerService';
import { Button } from './Button';
import { Card } from './Card';
import { InputField } from './InputField';

const defaults = { standardSessionHours: 8, rememberedSessionDays: 30 };

export function AdminSessionPolicyPanel() {
  const [policy, setPolicy] = useState(defaults);
  const [securityPolicies, setSecurityPolicies] = useState({});
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [feedback, setFeedback] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const result = await customerService.adminGetSettings();
      const saved = result.settings?.securityPolicies || {};
      setSecurityPolicies(saved);
      setPolicy({
        standardSessionHours: Number(saved.standardSessionHours) || defaults.standardSessionHours,
        rememberedSessionDays: Number(saved.rememberedSessionDays) || defaults.rememberedSessionDays,
      });
    } catch (loadError) {
      setError(loadError.message || 'Could not load session policy.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { load(); }, [load]);

  const save = async (event) => {
    event.preventDefault();
    setSaving(true);
    setError('');
    setFeedback('');
    try {
      const result = await customerService.adminUpdateSettings({
        securityPolicies: { ...securityPolicies, ...policy },
      });
      setSecurityPolicies(result.settings?.securityPolicies || { ...securityPolicies, ...policy });
      setFeedback('Session lengths saved. They apply to new sign-ins.');
    } catch (saveError) {
      setError(saveError.message || 'Could not save session policy.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <Card title="Session duration policy">
      <form onSubmit={save} className="space-y-3">
        {error && <p role="alert" className="text-xs text-rose-700">{error}</p>}
        {feedback && <p role="status" className="text-xs text-emerald-700">{feedback}</p>}
        <div className="grid gap-3 sm:grid-cols-2">
          <InputField
            label="Standard session (hours)"
            type="number"
            value={policy.standardSessionHours}
            onChange={(event) => setPolicy((current) => ({ ...current, standardSessionHours: Number(event.target.value) }))}
            min={1}
            max={24}
            required
          />
          <InputField
            label="Keep me signed in (days)"
            type="number"
            value={policy.rememberedSessionDays}
            onChange={(event) => setPolicy((current) => ({ ...current, rememberedSessionDays: Number(event.target.value) }))}
            min={1}
            max={90}
            required
          />
        </div>
        <p className="text-[11px] text-slate-500">Standard sessions allow 1–24 hours; remembered sessions allow 1–90 days. Changes apply to new sign-ins.</p>
        <Button type="submit" variant="primary" size="small" loading={saving || loading}>Save session policy</Button>
      </form>
    </Card>
  );
}
