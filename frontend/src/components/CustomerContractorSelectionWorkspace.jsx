import { useCallback, useEffect, useState } from 'react';
import { contractorSelectionService } from '../services/contractorSelectionService';
import { Button } from './Button';
import { Card } from './Card';
import { InputField } from './InputField';

function statusPillClass(status) {
  switch (status) {
    case 'accepted':
    case 'active':
      return 'pill-green';
    case 'pending':
    case 'pending_customer_review':
    case 'replacement_pending':
      return 'pill-amber';
    case 'declined':
    case 'rejected':
    case 'expired':
    case 'replaced':
    case 'terminated':
      return 'pill-red';
    default:
      return 'pill-slate';
  }
}

function formatDate(val) {
  if (!val) return '—';
  const d = new Date(val);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' });
}

export function CustomerContractorSelectionWorkspace({ project }) {
  const [contractors, setContractors] = useState([]);
  const [requests, setRequests] = useState([]);
  const [engagements, setEngagements] = useState([]);
  const [loading, setLoading] = useState(true);

  const [selectedContractorIds, setSelectedContractorIds] = useState([]);
  const [comparedContractors, setComparedContractors] = useState([]);

  const [requestForm, setRequestForm] = useState({
    contractorUserId: '',
    projectName: project?.name || '',
    location: project?.address?.city || 'Mumbai',
    propertyType: project?.propertyType || 'Residential Villa',
    requirements: project?.projectDescription || 'General civil and structural construction',
    scope: project?.architectureTheme || 'Turnkey Construction & Civil Works',
    minAmount: project?.totalBudget ? String(project.totalBudget * 0.8) : '',
    maxAmount: project?.totalBudget ? String(project.totalBudget) : '',
    currency: project?.currency || 'INR',
    budgetNotes: '',
    expectedTimeline: '12 months',
  });

  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState('');
  const [errorMsg, setErrorMsg] = useState('');

  const refreshAll = useCallback(async () => {
    setErrorMsg('');
    try {
      const [conRes, reqRes, engRes] = await Promise.all([
        contractorSelectionService.listEligibleContractors(),
        contractorSelectionService.customerListRequests(),
        contractorSelectionService.customerListEngagements(),
      ]);
      setContractors(conRes.data || []);
      setRequests(reqRes.data || []);
      setEngagements(engRes.data || []);
    } catch (err) {
      setErrorMsg(err.message || 'Failed to refresh contractor selection data.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    refreshAll();
  }, [refreshAll]);

  const handleSendRequest = async (e) => {
    e.preventDefault();
    setBusy(true);
    setFeedback('');
    setErrorMsg('');
    try {
      await contractorSelectionService.customerCreateRequest({
        projectId: project?._id || 'proj-default',
        contractorUserId: requestForm.contractorUserId,
        projectName: requestForm.projectName || project?.name || 'Customer Project',
        location: requestForm.location,
        propertyType: requestForm.propertyType,
        requirements: requestForm.requirements,
        scope: requestForm.scope,
        budget: {
          minAmount: requestForm.minAmount ? Number(requestForm.minAmount) : undefined,
          maxAmount: requestForm.maxAmount ? Number(requestForm.maxAmount) : undefined,
          currency: requestForm.currency || 'INR',
          notes: requestForm.budgetNotes,
        },
        expectedTimeline: requestForm.expectedTimeline,
        customerDisclosure: {
          displayName: 'Customer',
          discloseContactDetails: true,
        },
      });
      setFeedback('Contractor invitation and proposal request sent successfully.');
      await refreshAll();
    } catch (err) {
      setErrorMsg(err.message || 'Could not send contractor proposal request.');
    } finally {
      setBusy(false);
    }
  };

  const handleAcceptOffer = async (requestId, offerId) => {
    setBusy(true);
    setFeedback('');
    setErrorMsg('');
    try {
      await contractorSelectionService.customerAcceptOffer(requestId, offerId);
      setFeedback('Contractor proposal accepted! Mutual master engagement confirmed.');
      await refreshAll();
    } catch (err) {
      setErrorMsg(err.message || 'Failed to accept contractor proposal.');
    } finally {
      setBusy(false);
    }
  };

  const handleToggleCompare = (id) => {
    setSelectedContractorIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const handleRunCompare = async () => {
    if (!selectedContractorIds.length) return;
    try {
      const res = await contractorSelectionService.compareContractors(selectedContractorIds);
      setComparedContractors(res.data || []);
    } catch (err) {
      setErrorMsg(err.message || 'Failed to compare candidates.');
    }
  };

  if (loading) {
    return <div className="p-6 text-slate-500 text-sm">Loading contractor selection workspace...</div>;
  }

  return (
    <div className="space-y-6">
      {feedback && (
        <div role="alert" className="p-3 bg-emerald-50 border border-emerald-200 text-emerald-800 text-sm rounded-lg font-medium">
          {feedback}
        </div>
      )}
      {errorMsg && (
        <div role="alert" className="p-3 bg-red-50 border border-red-200 text-red-700 text-sm rounded-lg font-medium">
          {errorMsg}
        </div>
      )}

      {/* 1. Discover Verified Contractors (Item 048, 049, 050) */}
      <Card title="048–050 | Eligible Verified Contractors & Portfolio Discovery">
        <p className="text-xs text-slate-500 mb-4">
          Browse verified contractors with active statutory licenses, insurance verification, and registered regional experience.
        </p>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {contractors.map((con) => {
            const isComparing = selectedContractorIds.includes(con.contractorUserId);
            return (
              <div
                key={con.contractorUserId}
                className="p-5 rounded-xl border border-slate-200 bg-white flex flex-col justify-between gap-3 shadow-xs"
              >
                <div>
                  <div className="flex justify-between items-start">
                    <div>
                      <h4 className="font-bold text-slate-900 text-base">{con.companyName || con.name}</h4>
                      <p className="text-xs text-slate-500">Contact Person: {con.name}</p>
                    </div>
                    <span className="px-2 py-0.5 bg-emerald-100 text-emerald-800 font-bold text-xs rounded">
                      ✓ {con.verificationStatus}
                    </span>
                  </div>

                  <div className="mt-3 space-y-1 text-xs text-slate-600">
                    <p><strong>Specializations:</strong> {con.specializations?.join(', ') || 'General Construction'}</p>
                    <p><strong>Experience:</strong> {con.yearsOfExperience} years</p>
                    <p><strong>Insurance:</strong> <span className="font-semibold text-emerald-700">{con.insuranceStatus}</span></p>
                    <p><strong>License Status:</strong> <span className="font-semibold text-slate-800">{con.credentialStatus}</span></p>
                    <p><strong>Completed Projects:</strong> {con.completedProjectsCount || 0}</p>
                  </div>
                </div>

                <div className="flex justify-between items-center pt-3 border-t border-slate-100">
                  <button
                    type="button"
                    onClick={() => handleToggleCompare(con.contractorUserId)}
                    className={`text-xs font-bold px-3 py-1.5 rounded-lg border ${
                      isComparing ? 'bg-blue-50 border-blue-300 text-blue-700' : 'bg-slate-50 border-slate-200 text-slate-700'
                    }`}
                  >
                    {isComparing ? '✓ Selected for Compare' : '+ Add to Compare'}
                  </button>

                  <Button
                    variant="primary"
                    size="small"
                    onClick={() => setRequestForm((prev) => ({ ...prev, contractorUserId: con.contractorUserId }))}
                  >
                    Invite Contractor
                  </Button>
                </div>
              </div>
            );
          })}
        </div>

        {selectedContractorIds.length > 0 && (
          <div className="mt-4 pt-4 border-t border-slate-200 flex justify-between items-center">
            <span className="text-xs text-slate-600 font-medium">
              {selectedContractorIds.length} contractor(s) selected for side-by-side comparison
            </span>
            <Button variant="outline" size="small" onClick={handleRunCompare}>
              Compare Selected Contractors (053)
            </Button>
          </div>
        )}
      </Card>

      {/* 2. Side-by-Side Comparison (Item 053) */}
      {comparedContractors.length > 0 && (
        <Card title="053 | Contractor Side-by-Side Comparison">
          <div className="overflow-x-auto">
            <table className="w-full text-xs text-slate-700 border-collapse">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-left">
                  <th className="p-3 font-bold">Metric</th>
                  {comparedContractors.map((c) => (
                    <th key={c.contractorUserId} className="p-3 font-bold text-slate-900">
                      {c.companyName || c.name}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                <tr className="border-b border-slate-100">
                  <td className="p-3 font-semibold">Specialization</td>
                  {comparedContractors.map((c) => (
                    <td key={c.contractorUserId} className="p-3">{c.specializations?.join(', ')}</td>
                  ))}
                </tr>
                <tr className="border-b border-slate-100">
                  <td className="p-3 font-semibold">Experience</td>
                  {comparedContractors.map((c) => (
                    <td key={c.contractorUserId} className="p-3">{c.yearsOfExperience} yrs</td>
                  ))}
                </tr>
                <tr className="border-b border-slate-100">
                  <td className="p-3 font-semibold">Insurance & License</td>
                  {comparedContractors.map((c) => (
                    <td key={c.contractorUserId} className="p-3">{c.insuranceStatus} / {c.credentialStatus}</td>
                  ))}
                </tr>
                <tr className="border-b border-slate-100">
                  <td className="p-3 font-semibold">Completed Projects</td>
                  {comparedContractors.map((c) => (
                    <td key={c.contractorUserId} className="p-3">{c.completedProjectsCount}</td>
                  ))}
                </tr>
              </tbody>
            </table>
          </div>
        </Card>
      )}

      {/* 3. Send Contractor Proposal Request (Item 051) */}
      <Card title="051 | Request Contractor Proposal & Invitation">
        <form onSubmit={handleSendRequest} className="space-y-4 text-xs">
          <InputField
            label="Select Contractor"
            type="select"
            value={requestForm.contractorUserId}
            onChange={(e) => setRequestForm((prev) => ({ ...prev, contractorUserId: e.target.value }))}
            required
            options={[
              { value: '', label: 'Select a contractor' },
              ...contractors.map((c) => ({ value: c.contractorUserId, label: `${c.companyName || c.name} (${c.specializations?.[0] || 'General'})` })),
            ]}
          />

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <InputField
              label="Project Name"
              value={requestForm.projectName}
              onChange={(e) => setRequestForm((prev) => ({ ...prev, projectName: e.target.value }))}
              required
            />
            <InputField
              label="Location"
              value={requestForm.location}
              onChange={(e) => setRequestForm((prev) => ({ ...prev, location: e.target.value }))}
              required
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <InputField
              label="Estimated Budget (Max)"
              type="number"
              value={requestForm.maxAmount}
              onChange={(e) => setRequestForm((prev) => ({ ...prev, maxAmount: e.target.value }))}
              placeholder="e.g. 5000000"
            />
            <InputField
              label="Expected Timeline"
              value={requestForm.expectedTimeline}
              onChange={(e) => setRequestForm((prev) => ({ ...prev, expectedTimeline: e.target.value }))}
              placeholder="e.g. 12 months"
            />
          </div>

          <InputField
            label="Construction Scope & Work Brief"
            type="textarea"
            value={requestForm.scope}
            onChange={(e) => setRequestForm((prev) => ({ ...prev, scope: e.target.value }))}
            required
            rows={3}
          />

          <div className="flex justify-end">
            <Button variant="primary" type="submit" loading={busy} disabled={!requestForm.contractorUserId}>
              Send Proposal Request (051)
            </Button>
          </div>
        </form>
      </Card>

      {/* 4. Requests, Proposals, & Mutual Acceptance (Item 052, 054, 055, 056, 057) */}
      <Card title="052–057 | Contractor Proposals & Mutual Engagement Acceptance">
        <div className="space-y-4">
          {requests.map((req) => (
            <div key={req.id} className="p-4 rounded-xl border border-slate-200 bg-white space-y-3">
              <div className="flex justify-between items-start">
                <div>
                  <span className="text-[10px] font-mono text-slate-400 block">{req.referenceCode}</span>
                  <h4 className="font-bold text-slate-900 text-sm">{req.projectName}</h4>
                  <p className="text-xs text-slate-500">Timeline: {req.expectedTimeline} • Expires: {formatDate(req.expiresAt)}</p>
                </div>
                <span className={`px-2 py-0.5 font-bold text-xs rounded ${statusPillClass(req.status)}`}>
                  {req.status}
                </span>
              </div>

              {/* Submitted Offers */}
              {req.activeOfferId && (
                <div className="p-3 bg-slate-50 rounded-lg border border-slate-200 space-y-2">
                  <div className="flex justify-between items-center">
                    <span className="font-bold text-slate-800 text-xs">Contractor Proposal v{req.latestOfferVersion}</span>
                    <span className="text-xs text-slate-500">Valid Until: {formatDate(req.expiresAt)}</span>
                  </div>

                  <div className="flex justify-between items-center pt-2">
                    <span className="text-sm font-extrabold text-slate-900">
                      Amount: {req.budget?.currency || 'INR'} {req.budget?.maxAmount?.toLocaleString() || 'Negotiated'}
                    </span>

                    {req.engagementId ? (
                      <span className="px-3 py-1 bg-emerald-100 text-emerald-800 font-bold text-xs rounded-md">
                        ✓ Engagement Confirmed (057)
                      </span>
                    ) : (
                      <Button
                        variant="primary"
                        size="small"
                        loading={busy}
                        onClick={() => handleAcceptOffer(req.id, req.activeOfferId)}
                      >
                        Accept Proposal (054 & 057)
                      </Button>
                    )}
                  </div>
                </div>
              )}
            </div>
          ))}

          {requests.length === 0 && (
            <p className="text-xs text-slate-500 text-center py-4">No contractor project requests or proposals yet.</p>
          )}
        </div>
      </Card>

      {/* 5. Active Engagements & Replacement Requests (Item 058) */}
      <Card title="058 | Active Contractor Master Engagements">
        <div className="space-y-4">
          {engagements.map((eng) => (
            <div key={eng.id} className="p-4 rounded-xl border border-emerald-200 bg-emerald-50/30 space-y-2">
              <div className="flex justify-between items-start">
                <div>
                  <span className="text-[10px] font-mono text-emerald-700 block">{eng.engagementCode}</span>
                  <h4 className="font-bold text-slate-900 text-sm">{eng.projectName}</h4>
                  <p className="text-xs text-slate-600">Agreed Scope: {eng.agreedScope}</p>
                </div>
                <span className={`px-2 py-0.5 font-bold text-xs rounded ${statusPillClass(eng.status)}`}>
                  {eng.status}
                </span>
              </div>
            </div>
          ))}

          {engagements.length === 0 && (
            <p className="text-xs text-slate-500 text-center py-4">No active contractor engagements yet.</p>
          )}
        </div>
      </Card>
    </div>
  );
}
