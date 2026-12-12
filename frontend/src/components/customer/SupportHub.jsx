import { useState } from 'react';
import { Card } from '../Card';
import { Button } from '../Button';
import { InputField } from '../InputField';

export function SupportHub({ project, onAcceptHandover, onSubmitWarrantyClaim }) {
  const [accepting, setAccepting] = useState(false);
  const [claimForm, setClaimForm] = useState({ assetName: '', description: '' });
  const [submittingClaim, setSubmittingClaim] = useState(false);

  const handleAccept = async () => {
    setAccepting(true);
    try {
      await onAcceptHandover(project._id);
    } finally {
      setAccepting(false);
    }
  };

  const handleClaimSubmit = async (e) => {
    e.preventDefault();
    if (!claimForm.assetName || !claimForm.description) return;
    setSubmittingClaim(true);
    try {
      await onSubmitWarrantyClaim(project._id, claimForm);
      setClaimForm({ assetName: '', description: '' });
    } finally {
      setSubmittingClaim(false);
    }
  };

  if (!project) return null;

  return (
    <div className="space-y-6">
      <div className="bg-white p-6 rounded-xl border border-slate-200 shadow-xs">
        <h2 className="text-xl font-extrabold text-slate-900">🎧 Support & Warranty Claims Hub</h2>
        <p className="text-sm text-slate-500 mt-1">
          Raise billing disputes, file warranty defect claims, request engineering support, and manage property handover.
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {/* Handover Signoff */}
        <Card title="M13 | Property Handover Acceptance">
          <p className="text-xs text-slate-600 mb-4">
            Verify occupancy permits, final QA inspection certificates, and accept formal turnkey property handover.
          </p>
          {!project.handoverAccepted ? (
            <Button variant="primary" loading={accepting} onClick={handleAccept} fullWidth>
              🏆 Formally Accept Property Handover
            </Button>
          ) : (
            <div className="p-3 bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-semibold rounded-lg">
              🏆 Property Handover Accepted & Digital Twin Records Transferred.
            </div>
          )}
        </Card>

        {/* Support & Warranty Form */}
        <Card title="Raise Defect Claim / Support Ticket">
          <form onSubmit={handleClaimSubmit} className="space-y-3">
            <InputField
              label="Component / Area"
              placeholder="e.g. Master Suite Seepage / HVAC Airflow Issue"
              value={claimForm.assetName}
              onChange={(e) => setClaimForm((prev) => ({ ...prev, assetName: e.target.value }))}
              required
            />
            <InputField
              label="Complaint / Issue Description"
              type="textarea"
              placeholder="Provide detailed description of the defect or dispute..."
              value={claimForm.description}
              onChange={(e) => setClaimForm((prev) => ({ ...prev, description: e.target.value }))}
              required
            />
            <Button type="submit" variant="primary" loading={submittingClaim} fullWidth>
              📩 Submit Support Request
            </Button>
          </form>
        </Card>
      </div>

      {/* Claims History */}
      <Card title="Support & Warranty Claim History">
        <div className="space-y-3">
          {project.warranties?.map((w) => (
            <div key={w.id} className="p-3.5 bg-slate-50 border border-slate-200 rounded-lg text-xs space-y-1">
              <div className="flex justify-between font-bold text-slate-900">
                <span>{w.assetName}</span>
                <span className={`px-2 py-0.5 rounded font-semibold ${w.status === 'active' ? 'bg-emerald-100 text-emerald-800' : 'bg-amber-100 text-amber-800'}`}>
                  {w.status}
                </span>
              </div>
              <p className="text-slate-500">Provider: {w.provider} • Valid Until: {w.validUntil}</p>
              <p className="text-slate-600 leading-relaxed">{w.coverageDetails}</p>
            </div>
          ))}
        </div>
      </Card>
    </div>
  );
}
