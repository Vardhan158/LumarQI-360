import { useState } from 'react';
import { Card } from '../Card';
import { Button } from '../Button';
import { InputField } from '../InputField';

export function HandoverWarrantyTab({ project, onAcceptHandover, onSubmitWarrantyClaim }) {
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
        <h2 className="text-xl font-extrabold text-slate-900">M13 • Turnkey Handover & Warranty Support</h2>
        <p className="text-sm text-slate-500 mt-1">
          Formally accept property handover, receive digital asset records, and manage long-term warranty defect claims.
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {/* M13 Handover Acceptance */}
        <Card title="M13 | Turnkey Handover & Asset Transfer">
          <div className="space-y-3 mb-6">
            <p className="text-sm text-slate-600">
              {project.handoverAccepted
                ? 'Handover acceptance is recorded for this project.'
                : 'Handover milestones and supporting records will appear here when saved to this project.'}
            </p>
          </div>

          {!project.handoverAccepted ? (
            <Button variant="primary" loading={accepting} onClick={handleAccept} fullWidth>
              🏆 Record Handover Acceptance
            </Button>
          ) : (
            <div className="p-3 bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-semibold rounded-lg">
              🏆 Handover acceptance is recorded for this project.
            </div>
          )}
        </Card>

        {/* Registered Warranties & Submit Claim */}
        <Card title="Registered Warranties & Defect Support">
          <div className="space-y-3 mb-6">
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

          <div className="pt-4 border-t border-slate-200">
            <h4 className="text-xs font-bold text-slate-900 uppercase tracking-wider mb-3">Raise Warranty Defect Claim</h4>
            <form onSubmit={handleClaimSubmit} className="space-y-3">
              <InputField
                label="Asset Component / Area"
                placeholder="e.g. Master Suite Waterproofing Seepage"
                value={claimForm.assetName}
                onChange={(e) => setClaimForm((prev) => ({ ...prev, assetName: e.target.value }))}
                required
              />
              <InputField
                label="Defect Issue Description"
                type="textarea"
                placeholder="Describe defect details or latent issue..."
                value={claimForm.description}
                onChange={(e) => setClaimForm((prev) => ({ ...prev, description: e.target.value }))}
                required
              />
              <Button type="submit" variant="primary" loading={submittingClaim} size="small" fullWidth>
                📩 Submit Warranty Claim
              </Button>
            </form>
          </div>
        </Card>
      </div>
    </div>
  );
}
