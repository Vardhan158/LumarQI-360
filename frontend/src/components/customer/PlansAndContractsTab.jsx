import { useState } from 'react';
import { Card } from '../Card';
import { Button } from '../Button';
import { InputField } from '../InputField';
import { CustomerConsultationWorkspace } from '../CustomerConsultationWorkspace';
import { CustomerMaterialProcurementWorkspace } from '../CustomerMaterialProcurementWorkspace';
import { CustomerConstructionWorkspace } from '../CustomerConstructionWorkspace';
import { CustomerQualityWorkspace } from '../CustomerQualityWorkspace';

export function PlansAndContractsTab({
  project,
  onApproveDrawing,
  onSubmitRFI,
  onSignContract,
  onApproveVariation,
}) {
  const [subTabMode, setSubTabMode] = useState('consultation'); // 'consultation' | 'boq_contract' | 'procurement' | 'construction' | 'quality'
  const [signing, setSigning] = useState(false);

  const handleContractSign = async () => {
    setSigning(true);
    try {
      await onSignContract(project._id);
    } finally {
      setSigning(false);
    }
  };

  if (!project) return null;

  const boqTotal = project.boq?.reduce((sum, item) => sum + item.amount, 0) || 0;

  return (
    <div className="space-y-6">
      <div className="bg-white p-6 rounded-xl border border-slate-200 shadow-xs">
        <h2 className="text-xl font-extrabold text-slate-900">Project Design, Contracts & Construction Workspace</h2>
        <p className="text-sm text-slate-500 mt-1">
          Review consultation feasibility, design packages, master contracts, BOQ, purchase orders, deliveries, material substitutions, construction progress, and quality inspection tracking.
        </p>
      </div>

      {/* Sub-tab Navigation */}
      <div className="flex gap-2 border-b border-slate-200 pb-2 overflow-x-auto">
        <button
          type="button"
          onClick={() => setSubTabMode('consultation')}
          className={`px-4 py-2 text-sm font-bold rounded-lg whitespace-nowrap ${
            subTabMode === 'consultation' ? 'bg-blue-600 text-white' : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
          }`}
        >
          Consultation & Design
        </button>
        <button
          type="button"
          onClick={() => setSubTabMode('boq_contract')}
          className={`px-4 py-2 text-sm font-bold rounded-lg whitespace-nowrap ${
            subTabMode === 'boq_contract' ? 'bg-blue-600 text-white' : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
          }`}
        >
          BOQ & Contracts
        </button>
        <button
          type="button"
          onClick={() => setSubTabMode('procurement')}
          className={`px-4 py-2 text-sm font-bold rounded-lg whitespace-nowrap ${
            subTabMode === 'procurement' ? 'bg-blue-600 text-white' : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
          }`}
        >
          Material Procurement
        </button>
        <button
          type="button"
          onClick={() => setSubTabMode('construction')}
          className={`px-4 py-2 text-sm font-bold rounded-lg whitespace-nowrap ${
            subTabMode === 'construction' ? 'bg-blue-600 text-white' : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
          }`}
        >
          Construction Progress
        </button>
        <button
          type="button"
          onClick={() => setSubTabMode('quality')}
          className={`px-4 py-2 text-sm font-bold rounded-lg whitespace-nowrap ${
            subTabMode === 'quality' ? 'bg-blue-600 text-white' : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
          }`}
        >
          Quality Inspection
        </button>
      </div>

      {/* Consultation & Design Workspace */}
      {subTabMode === 'consultation' && (
        <CustomerConsultationWorkspace project={project} />
      )}

      {/* Bill of Quantities (BOQ) & Contracts */}
      {subTabMode === 'boq_contract' && (
        <>
          <Card title="Checkpoint 09 | Estimation, BOQ & Cost Category Breakdown">
            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3 text-xs mb-6">
              {[
                ['Architectural fees', 'Design & Consultation'],
                ['Approval expenses', 'Regulatory & Municipal Fees'],
                ['Structural work', 'Foundation & Civil Structure'],
                ['Labour', 'Construction Workforce'],
                ['Materials', 'Material Procurement'],
                ['Electrical', 'Conduits & Wiring'],
                ['Plumbing', 'Sanitation & Water Lines'],
                ['Interior work', 'Fit-out & Woodwork'],
                ['Equipment', 'Heavy Machinery & Scaffolding'],
                ['Transportation', 'Logistics & Haulage'],
                ['Taxes', 'Statutory GST (18%)'],
                ['Contingency', 'Approved Unforeseen Buffer'],
              ].map(([cat, desc]) => (
                <div key={cat} className="p-3 bg-slate-50 border border-slate-200 rounded-lg space-y-0.5">
                  <span className="font-bold text-slate-900 block truncate">{cat}</span>
                  <span className="text-[10px] text-slate-500 block truncate">{desc}</span>
                </div>
              ))}
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="bg-slate-50 border-b border-slate-200 text-slate-600">
                    <th className="p-2.5">Item Description</th>
                    <th className="p-2.5">Quotation Ref</th>
                    <th className="p-2.5">Category</th>
                    <th className="p-2.5">Qty / Unit</th>
                    <th className="p-2.5">Unit Rate</th>
                    <th className="p-2.5">Statutory Tax</th>
                    <th className="p-2.5">Contingency</th>
                    <th className="p-2.5 font-bold">Total Estimated Cost</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {project.boq?.map((item) => {
                    const rate = Number(item.unitRate || 0);
                    const qty = Number(item.quantity || 1);
                    const subtotal = rate * qty;
                    const tax = subtotal * 0.18;
                    const total = subtotal + tax;
                    return (
                      <tr key={item.id}>
                        <td className="p-2.5 text-slate-900 font-semibold">{item.description}</td>
                        <td className="p-2.5 text-slate-500 font-mono text-[11px]">{item.quotationRef || 'QUO-2026-001'}</td>
                        <td className="p-2.5 text-slate-500">{item.category}</td>
                        <td className="p-2.5 text-slate-700">{item.quantity} {item.unit}</td>
                        <td className="p-2.5 text-slate-700">₹{rate.toLocaleString('en-IN')}</td>
                        <td className="p-2.5 text-slate-500">₹{tax.toLocaleString('en-IN')} (18%)</td>
                        <td className="p-2.5 text-slate-500">Included</td>
                        <td className="p-2.5 font-extrabold text-slate-900">₹{(item.amount || total).toLocaleString('en-IN')}</td>
                      </tr>
                    );
                  })}
                </tbody>
                <tfoot>
                  <tr className="border-t-2 border-slate-300 font-bold text-slate-900">
                    <td colSpan="7" className="p-3 text-right">Total Itemized Estimation Amount:</td>
                    <td className="p-3 text-sm text-blue-600 font-extrabold">₹{boqTotal.toLocaleString('en-IN')}</td>
                  </tr>
                </tfoot>
              </table>
            </div>
          </Card>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <Card title="Master Construction Agreement Sign-off">
              <p className="text-xs text-slate-500 mb-3">Execution agreement between R01 Customer and General Contractor.</p>
              <div className="p-3.5 bg-slate-50 border border-slate-200 rounded-lg text-xs space-y-1 mb-4 text-slate-700">
                <p><strong>Contract Value:</strong> ${project.totalBudget?.toLocaleString()} {project.currency}</p>
                <p><strong>Escrow Terms:</strong> Payment by milestone completion verified by QA inspector.</p>
                <p><strong>Status:</strong> {project.contractSigned ? `Digitally Signed on ${new Date(project.contractSignedAt).toLocaleDateString()}` : 'Pending Signature'}</p>
              </div>

              {!project.contractSigned ? (
                <Button variant="primary" loading={signing} onClick={handleContractSign} fullWidth>
                  ✍️ Digitally Execute & Approve Contract
                </Button>
              ) : (
                <div className="p-3 bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-semibold rounded-lg">
                  ✓ Contract executed with legally binding cryptographic signature.
                </div>
              )}
            </Card>

            <Card title="Variation Orders & Scope Changes">
              <div className="space-y-3">
                {project.variationOrders?.map((vo) => (
                  <div key={vo.id} className="p-3.5 bg-slate-50 border border-slate-200 rounded-lg text-xs space-y-2">
                    <div className="flex justify-between font-bold text-slate-900">
                      <span>{vo.title}</span>
                      <span className="text-blue-600">${vo.amount?.toLocaleString()}</span>
                    </div>
                    <p className="text-slate-600">{vo.description}</p>
                    <div className="flex justify-between items-center pt-2 border-t border-slate-200">
                      <span className={`px-2 py-0.5 rounded font-semibold ${vo.status === 'approved' ? 'bg-emerald-100 text-emerald-800' : 'bg-amber-100 text-amber-800'}`}>
                        {vo.status}
                      </span>
                      {vo.status === 'pending' && (
                        <Button size="small" onClick={() => onApproveVariation(project._id, vo.id, 'approved')}>
                          Approve Variation
                        </Button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </Card>
          </div>
        </>
      )}

      {/* M08 Material Procurement Workspace */}
      {subTabMode === 'procurement' && (
        <CustomerMaterialProcurementWorkspace project={project} />
      )}

      {/* M09 Construction Progress Workspace */}
      {subTabMode === 'construction' && (
        <CustomerConstructionWorkspace project={project} />
      )}

      {/* M10 Quality Inspection Workspace */}
      {subTabMode === 'quality' && (
        <CustomerQualityWorkspace project={project} />
      )}
    </div>
  );
}
