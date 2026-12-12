import { useCallback, useEffect, useState } from 'react';
import { materialProcurementService } from '../services/materialProcurementService';
import { Button } from './Button';
import { Card } from './Card';

function statusPillClass(status) {
  switch (status) {
    case 'approved':
    case 'fully_delivered':
    case 'accepted':
    case 'quality_accepted':
    case 'closed':
      return 'pill-green';
    case 'issued':
    case 'partially_delivered':
    case 'dispatched':
    case 'pending':
    case 'acknowledged':
    case 'received':
      return 'pill-blue';
    case 'correction_requested':
    case 'delay_reported':
    case 'held':
    case 'damaged':
    case 'requested':
    case 'partially_received':
      return 'pill-amber';
    case 'rejected':
    case 'cancelled':
      return 'pill-red';
    default:
      return 'pill-slate';
  }
}

export function CustomerMaterialProcurementWorkspace({ project }) {
  const [requirements, setRequirements] = useState([]);
  const [purchaseOrders, setPurchaseOrders] = useState([]);
  const [deliveries, setDeliveries] = useState([]);
  const [inspections, setInspections] = useState([]);
  const [replacements, setReplacements] = useState([]);
  const [substitutions, setSubstitutions] = useState([]);
  const [costSummary, setCostSummary] = useState(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [feedback, setFeedback] = useState('');
  const [rejectionReason, setRejectionReason] = useState('');
  const [rejectingProposalId, setRejectingProposalId] = useState(null);

  const refreshAll = useCallback(async () => {
    if (!project?._id) return;
    setErrorMsg('');
    try {
      const [reqRes, poRes, delRes, inspRes, repRes, subRes, costRes] = await Promise.all([
        materialProcurementService.getMaterialRequirements(project._id),
        materialProcurementService.listPurchaseOrders(project._id),
        materialProcurementService.listDeliveries(project._id),
        materialProcurementService.listInspections(project._id),
        materialProcurementService.listReplacements(project._id),
        materialProcurementService.listSubstitutions(project._id),
        materialProcurementService.getMaterialCostSummary(project._id),
      ]);
      setRequirements(reqRes.data || []);
      setPurchaseOrders(poRes.data || []);
      setDeliveries(delRes.data || []);
      setInspections(inspRes.data || []);
      setReplacements(repRes.data || []);
      setSubstitutions(subRes.data || []);
      setCostSummary(costRes.data || null);
    } catch (err) {
      setErrorMsg(err.message || 'Failed to load procurement workspace.');
    } finally {
      setLoading(false);
    }
  }, [project?._id]);

  useEffect(() => {
    refreshAll();
  }, [refreshAll]);

  const handleApproveSubstitution = async (proposalId) => {
    setBusy(true);
    setFeedback('');
    setErrorMsg('');
    try {
      await materialProcurementService.approveSubstitution(proposalId);
      setFeedback('Material substitution proposal approved.');
      await refreshAll();
    } catch (err) {
      setErrorMsg(err.message || 'Could not approve substitution proposal.');
    } finally {
      setBusy(false);
    }
  };

  const handleRejectSubstitution = async (e) => {
    e.preventDefault();
    if (!rejectingProposalId || !rejectionReason.trim()) return;
    setBusy(true);
    setFeedback('');
    setErrorMsg('');
    try {
      await materialProcurementService.rejectSubstitution(rejectingProposalId, rejectionReason);
      setFeedback('Material substitution proposal rejected.');
      setRejectingProposalId(null);
      setRejectionReason('');
      await refreshAll();
    } catch (err) {
      setErrorMsg(err.message || 'Could not reject substitution proposal.');
    } finally {
      setBusy(false);
    }
  };

  if (loading) {
    return <div className="p-6 text-slate-500 text-sm">Loading material procurement workspace...</div>;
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

      {/* 106 Material Cost Summary */}
      {costSummary && (
        <Card title="106 | Material Procurement Cost Summary">
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4 text-xs">
            <div className="p-3 bg-slate-50 border border-slate-200 rounded-lg">
              <span className="text-slate-500 block">Approved Material Budget</span>
              <span className="font-extrabold text-slate-900 text-sm">{costSummary.currency} {costSummary.approvedMaterialBudget?.toLocaleString()}</span>
            </div>
            <div className="p-3 bg-slate-50 border border-slate-200 rounded-lg">
              <span className="text-slate-500 block">Committed Procurement Cost</span>
              <span className="font-extrabold text-slate-900 text-sm">{costSummary.currency} {costSummary.committedProcurementCost?.toLocaleString()}</span>
            </div>
            <div className="p-3 bg-slate-50 border border-slate-200 rounded-lg">
              <span className="text-slate-500 block">Approved Cost Variations</span>
              <span className="font-extrabold text-slate-900 text-sm">{costSummary.currency} {costSummary.approvedCostVariations?.toLocaleString()}</span>
            </div>
            <div className="p-3 bg-slate-50 border border-slate-200 rounded-lg">
              <span className="text-slate-500 block">Actual Verified Expenditure</span>
              <span className="font-extrabold text-slate-900 text-sm">
                {costSummary.actualVerifiedExpenditure !== null
                  ? `${costSummary.currency} ${costSummary.actualVerifiedExpenditure?.toLocaleString()}`
                  : 'Not available'}
              </span>
            </div>
          </div>
        </Card>
      )}

      {/* 099 Approved Material Requirements */}
      <Card title="099 | Approved Material Requirements (BOQ & Revisions)">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-slate-600">
                <th className="p-2.5">Material Name</th>
                <th className="p-2.5">Category</th>
                <th className="p-2.5">Specification</th>
                <th className="p-2.5">Quantity</th>
                <th className="p-2.5">UOM</th>
                <th className="p-2.5">Requirement Source</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {requirements.map((req) => (
                <tr key={req.id}>
                  <td className="p-2.5 font-bold text-slate-900">{req.materialName}</td>
                  <td className="p-2.5 text-slate-500">{req.category}</td>
                  <td className="p-2.5 text-slate-600">{req.specification}</td>
                  <td className="p-2.5 text-slate-900 font-medium">{req.requiredQuantity}</td>
                  <td className="p-2.5 text-slate-500">{req.uom}</td>
                  <td className="p-2.5">
                    <span className={`px-2 py-0.5 rounded font-bold text-[10px] ${req.isRevision ? 'bg-amber-100 text-amber-800' : 'bg-blue-100 text-blue-800'}`}>
                      {req.isRevision ? 'Approved Change Order' : 'Approved BOQ v1'}
                    </span>
                  </td>
                </tr>
              ))}
              {requirements.length === 0 && (
                <tr>
                  <td colSpan="6" className="p-4 text-center text-slate-500">No material requirements found.</td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </Card>

      {/* 100, 101, 102, 103 Purchase Orders & Deliveries */}
      <Card title="100–103 | Purchase Orders, Supplier Info & Partial Delivery Progress">
        <div className="space-y-4">
          {purchaseOrders.map((po) => (
            <div key={po.id} className="p-4 rounded-xl border border-slate-200 bg-white space-y-3 text-xs">
              <div className="flex justify-between items-start">
                <div>
                  <span className="text-[10px] font-mono text-slate-400 block">{po.poReferenceCode}</span>
                  <h4 className="font-bold text-slate-900 text-sm">{po.materialName} ({po.category})</h4>
                  <p className="text-slate-500">Supplier: <strong>{po.supplierName}</strong> • Specification: {po.specification}</p>
                </div>
                <span className={`px-2.5 py-1 font-bold text-xs rounded ${statusPillClass(po.status)}`}>
                  {po.status.replace('_', ' ').toUpperCase()}
                </span>
              </div>

              {/* Quantity & Progress */}
              <div className="grid grid-cols-3 gap-2 p-2.5 bg-slate-50 rounded-lg text-center text-[11px]">
                <div>
                  <span className="text-slate-400 block">Ordered</span>
                  <span className="font-bold text-slate-800">{po.orderedQuantity} {po.unit}</span>
                </div>
                <div>
                  <span className="text-slate-400 block">Delivered</span>
                  <span className="font-bold text-emerald-700">{po.totalDeliveredQuantity} {po.unit}</span>
                </div>
                <div>
                  <span className="text-slate-400 block">Remaining</span>
                  <span className="font-bold text-amber-700">{po.remainingQuantity} {po.unit}</span>
                </div>
              </div>
            </div>
          ))}
          {purchaseOrders.length === 0 && (
            <p className="text-xs text-slate-500 text-center py-4">No purchase orders created yet.</p>
          )}
        </div>
      </Card>

      {/* 104 Quality Inspection Results */}
      <Card title="104 | Material Quality Inspection Results">
        <div className="space-y-3">
          {inspections.map((insp) => (
            <div key={insp.id} className="p-3.5 bg-slate-50 rounded-lg border border-slate-200 text-xs flex justify-between items-center">
              <div>
                <span className="font-mono text-[10px] text-slate-400 block">{insp.inspectionCode}</span>
                <span className="font-bold text-slate-900">Inspector: {insp.inspectorName}</span>
                <p className="text-slate-600">
                  Accepted: <strong className="text-emerald-700">{insp.acceptedQuantity}</strong> • Rejected: <strong className="text-red-700">{insp.rejectedQuantity}</strong> • Damaged: <strong className="text-amber-700">{insp.damagedQuantity}</strong>
                </p>
                {insp.rejectionReason && (
                  <p className="text-red-700 mt-1">Rejection Reason: {insp.rejectionReason}</p>
                )}
              </div>
              <span className={`px-2.5 py-1 font-bold text-[10px] rounded ${statusPillClass(insp.inspectionStatus)}`}>
                {insp.inspectionStatus.toUpperCase()}
              </span>
            </div>
          ))}
          {inspections.length === 0 && (
            <p className="text-xs text-slate-500 text-center py-4">No quality inspection reports recorded yet.</p>
          )}
        </div>
      </Card>

      {/* 105 Material Replacement Tracking */}
      <Card title="105 | Material Replacement Tracking (Rejected / Damaged Items)">
        <div className="space-y-3">
          {replacements.map((rep) => (
            <div key={rep.id} className="p-3.5 bg-slate-50 rounded-lg border border-slate-200 text-xs space-y-2">
              <div className="flex justify-between items-start">
                <div>
                  <span className="font-mono text-[10px] text-slate-400 block">{rep.replacementReferenceCode}</span>
                  <span className="font-bold text-slate-900">Supplier: {rep.supplierName}</span>
                  <p className="text-slate-600">
                    Rejected/Damaged Qty: <strong>{rep.rejectedOrDamagedQuantity}</strong> • Outstanding Replacement: <strong className="text-amber-700">{rep.outstandingReplacementQuantity}</strong>
                  </p>
                  <p className="text-slate-500">Reason: {rep.replacementReason}</p>
                </div>
                <span className={`px-2.5 py-1 font-bold text-[10px] rounded ${statusPillClass(rep.status)}`}>
                  {rep.status.replace('_', ' ').toUpperCase()}
                </span>
              </div>
            </div>
          ))}
          {replacements.length === 0 && (
            <p className="text-xs text-slate-500 text-center py-4">No material replacement tracking records required.</p>
          )}
        </div>
      </Card>

      {/* 107 & 108 Material Substitutions & Customer Decision Gate */}
      <Card title="107–108 | Material Substitution Proposals & Customer Decision Gate">
        <div className="space-y-4">
          {substitutions.map((sub) => (
            <div key={sub.id} className="p-4 bg-white border border-slate-200 rounded-xl space-y-3 text-xs">
              <div className="flex justify-between items-start">
                <div>
                  <span className="font-mono text-[10px] text-slate-400 block">{sub.proposalCode}</span>
                  <h4 className="font-bold text-slate-900 text-sm">Proposed Material Substitution</h4>
                  <p className="text-slate-600"><strong>Original Spec:</strong> {sub.originalSpecification}</p>
                  <p className="text-slate-900"><strong>Proposed Spec:</strong> {sub.proposedSpecification}</p>
                  <p className="text-slate-500">Reason: {sub.reason}</p>
                </div>
                <span className={`px-2.5 py-1 font-bold text-xs rounded ${statusPillClass(sub.status)}`}>
                  {sub.status.toUpperCase()}
                </span>
              </div>

              <div className="p-2.5 bg-slate-50 rounded-lg text-[11px] grid grid-cols-2 gap-2">
                <div>Customer Approval: <strong className="capitalize">{sub.customerApprovalStatus}</strong></div>
                <div>Technical Approval: <strong className="capitalize">{sub.technicalApprovalStatus}</strong></div>
              </div>

              {sub.customerApprovalStatus === 'pending' && (
                <div className="flex gap-2 pt-2 border-t border-slate-100">
                  <Button size="small" variant="primary" loading={busy} onClick={() => handleApproveSubstitution(sub.id)}>
                    ✓ Approve Material Substitution (108)
                  </Button>
                  <Button size="small" variant="outline" onClick={() => setRejectingProposalId(sub.id)}>
                    ✕ Reject Substitution
                  </Button>
                </div>
              )}
            </div>
          ))}

          {substitutions.length === 0 && (
            <p className="text-xs text-slate-500 text-center py-4">No material substitution proposals pending review.</p>
          )}
        </div>
      </Card>

      {/* Rejection Form Modal */}
      {rejectingProposalId && (
        <Card title="Reject Material Substitution Proposal">
          <form onSubmit={handleRejectSubstitution} className="space-y-3 text-xs">
            <div>
              <label className="font-bold text-slate-800 block mb-1">Reason for Rejection (Required)</label>
              <textarea
                value={rejectionReason}
                onChange={(e) => setRejectionReason(e.target.value)}
                required
                rows={3}
                className="w-full p-2 border border-slate-300 rounded-md text-xs focus:ring-2 focus:ring-blue-500"
                placeholder="Explain why this material substitution proposal is rejected..."
              />
            </div>
            <div className="flex justify-end gap-2">
              <Button size="small" variant="outline" type="button" onClick={() => setRejectingProposalId(null)}>
                Cancel
              </Button>
              <Button size="small" variant="primary" type="submit" loading={busy}>
                Confirm Rejection (108)
              </Button>
            </div>
          </form>
        </Card>
      )}
    </div>
  );
}
