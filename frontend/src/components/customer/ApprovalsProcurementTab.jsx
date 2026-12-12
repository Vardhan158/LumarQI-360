import { Card } from '../Card';
import { Button } from '../Button';

export function ApprovalsProcurementTab({ project, onApproveMaterial }) {
  if (!project) return null;

  return (
    <div className="space-y-6">
      <div className="bg-white p-6 rounded-xl border border-slate-200 shadow-xs">
        <h2 className="text-xl font-extrabold text-slate-900">M07 & M08 • Approvals & Material Procurement</h2>
        <p className="text-sm text-slate-500 mt-1">
          Monitor municipal permit clearances and approve material requisition purchase orders.
        </p>
      </div>

      {/* M07 Government Approvals */}
      <Card title="M07 | Government Building Permits & Municipal Clearances">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {project.permits?.map((p) => (
            <div key={p.id} className="p-4 bg-white border border-slate-200 rounded-xl space-y-3 shadow-xs">
              <div className="flex items-center gap-3">
                <div className="text-2xl bg-slate-100 p-2.5 rounded-lg">🏛️</div>
                <div>
                  <h4 className="font-bold text-slate-900 text-sm">{p.permitName}</h4>
                  <span className="text-xs text-slate-500">Authority: {p.authorityName}</span>
                </div>
              </div>

              <div className="text-xs space-y-1 text-slate-600 bg-slate-50 p-2.5 rounded-md">
                <p><strong>Permit No:</strong> {p.permitNumber || 'Pending Issuance'}</p>
                <p><strong>Submission:</strong> {p.submissionDate}</p>
                {p.approvalDate && <p><strong>Approval Date:</strong> {p.approvalDate}</p>}
              </div>

              <div>
                <span className={`inline-block w-full text-center px-2.5 py-1.5 rounded-md text-xs font-bold ${
                  p.status === 'approved'
                    ? 'bg-emerald-100 text-emerald-800'
                    : p.status === 'stop_work'
                    ? 'bg-red-100 text-red-800'
                    : 'bg-amber-100 text-amber-800'
                }`}>
                  {p.status === 'approved' ? '✓ Permit Issued & Valid' : p.status === 'stop_work' ? '⚠️ STOP-WORK ORDER HOLD' : 'In Review'}
                </span>
              </div>
            </div>
          ))}
        </div>
      </Card>

      {/* M08 Material Procurement */}
      <Card title="M08 | Material Requisitions, POs & Delivery Receipts">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-sm">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-slate-600">
                <th className="p-3">Item Name</th>
                <th className="p-3">Category</th>
                <th className="p-3">Quantity</th>
                <th className="p-3">Est. Cost ($)</th>
                <th className="p-3">Status</th>
                <th className="p-3">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {project.materialRequisitions?.map((m) => (
                <tr key={m.id}>
                  <td className="p-3 font-semibold text-slate-900">{m.itemName}</td>
                  <td className="p-3 text-slate-500">{m.category}</td>
                  <td className="p-3 text-slate-700">{m.quantity} {m.unit}</td>
                  <td className="p-3 font-medium text-slate-900">${m.estimatedCost?.toLocaleString()}</td>
                  <td className="p-3">
                    <span className={`px-2 py-0.5 text-xs font-semibold rounded ${
                      m.status === 'delivered'
                        ? 'bg-emerald-100 text-emerald-800'
                        : m.status === 'approved'
                        ? 'bg-blue-100 text-blue-800'
                        : 'bg-amber-100 text-amber-800'
                    }`}>
                      {m.status}
                    </span>
                  </td>
                  <td className="p-3">
                    {m.status === 'requested' ? (
                      <Button size="small" onClick={() => onApproveMaterial(project._id, m.id)}>
                        Approve Requisition
                      </Button>
                    ) : (
                      <span className="text-xs text-slate-400 font-medium">✓ Cleared</span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>
    </div>
  );
}
