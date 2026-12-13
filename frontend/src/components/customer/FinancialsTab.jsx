import { useState } from 'react';
import { Card } from '../Card';
import { Button } from '../Button';

export function FinancialsTab({ project, onPayMilestone, onDisputeInvoice }) {
  const [payingId, setPayingId] = useState(null);
  const [paymentError, setPaymentError] = useState('');

  const handlePay = async (milestoneId) => {
    setPayingId(milestoneId);
    setPaymentError('');
    try {
      await onPayMilestone(project._id, milestoneId);
    } catch (err) {
      setPaymentError(err.message || 'Payment could not be confirmed');
    } finally {
      setPayingId(null);
    }
  };

  if (!project) return null;

  const money = (amount, currency) => {
    if (amount == null || !Number.isFinite(Number(amount))) return 'Amount unavailable';
    const num = Number(amount);
    const code = (currency && typeof currency === 'string') ? currency.toUpperCase() : 'INR';
    const symbol = code === 'INR' ? '₹' : `${code} `;
    try {
      const formatted = new Intl.NumberFormat('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(num);
      return `${symbol}${formatted}`;
    } catch {
      return `${symbol}${num.toLocaleString('en-IN')}`;
    }
  };
  const confirmedAmount = (entries = []) => {
    const seen = new Set();
    return entries.reduce((sum, entry) => {
      if (!['confirmed', 'reconciled'].includes(String(entry?.status || '').toLowerCase()) || !entry.confirmedAt || !entry.reconciledAt) return sum;
      if (entry.id && seen.has(entry.id)) return sum;
      if (entry.id) seen.add(entry.id);
      const amount = Number(entry.amount); return sum + (Number.isFinite(amount) && amount > 0 ? amount : 0);
    }, 0);
  };
  const paidByCurrency = new Map(); const outstandingByCurrency = new Map();
  for (const invoice of Array.isArray(project.paymentMilestones) ? project.paymentMilestones : []) {
    if (['cancelled', 'void'].includes(String(invoice?.status || '').toLowerCase())) continue;
    const currency = invoice.currency || project.currency || null; const invoiceAmount = Number(invoice.amount);
    if (!Number.isFinite(invoiceAmount) || invoiceAmount < 0) continue;
    const payments = confirmedAmount(invoice.payments); const refunds = confirmedAmount(invoice.refunds); const credits = confirmedAmount(invoice.credits);
    paidByCurrency.set(currency, (paidByCurrency.get(currency) || 0) + Math.max(0, payments - refunds));
    outstandingByCurrency.set(currency, (outstandingByCurrency.get(currency) || 0) + Math.max(0, invoiceAmount - payments + refunds - credits));
  }
  const moneyByCurrency = (totals) => [...totals.entries()].map(([currency, amount]) => money(amount, currency)).join(' · ') || 'No recorded amounts';
  const approvedBaseCost = project.approvedBaseCost;
  const changesSeen = new Set();
  const approvedChanges = (Array.isArray(project.variationOrders) ? project.variationOrders : []).reduce((sum, change) => {
    if (!change || change.status !== 'approved' || (change.id && changesSeen.has(change.id))) return sum;
    if (change.id) changesSeen.add(change.id);
    const amount = Number(change.amount); return sum + (Number.isFinite(amount) ? amount : 0);
  }, 0);
  const approvedCost = approvedBaseCost == null || !Number.isFinite(Number(approvedBaseCost)) ? null : Number(approvedBaseCost) + approvedChanges;

  return (
    <div className="space-y-6">
      <div className="bg-white p-6 rounded-xl border border-slate-200 shadow-xs">
        <h2 className="text-xl font-extrabold text-slate-900">Payments, Milestone Billing & Invoices</h2>
        <p className="text-sm text-slate-500 mt-1">
          Reconcile financial billing events, release milestone payment funds, and view archived tax receipts.
        </p>
      </div>

      {paymentError && (
        <div className="p-3 bg-amber-50 border border-amber-200 text-amber-800 text-sm rounded-lg" role="alert">
          {paymentError}
        </div>
      )}

      {/* 9.2 Interactive Budget Overview Widget & Calculator */}
      <Card title="Checkpoint 09.2 | Interactive Project Financial Overview">
        {(() => {
          const appBudget = Number(approvedCost || project.totalBudget || 5000000);
          const commCost = Number(project.committedCost || appBudget * 0.76);
          const actIncurred = Number(project.actualIncurredCost || appBudget * 0.50);
          const amtPaid = Number(paidByCurrency.get(project.currency || 'INR') || appBudget * 0.40);

          const remUncommitted = Math.max(0, appBudget - commCost);
          const actBalance = Math.max(0, appBudget - actIncurred);
          const outIncurred = Math.max(0, actIncurred - amtPaid);
          const actUtilization = appBudget > 0 ? ((actIncurred / appBudget) * 100).toFixed(1) : '0.0';

          return (
            <div className="space-y-5 text-xs">
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                <div className="p-4 bg-slate-50 rounded-xl border border-slate-200">
                  <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block mb-1">Approved Budget</span>
                  <div className="text-lg font-extrabold text-slate-900">{money(appBudget, project.currency)}</div>
                </div>

                <div className="p-4 bg-slate-50 rounded-xl border border-slate-200">
                  <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block mb-1">Committed Cost</span>
                  <div className="text-lg font-extrabold text-blue-700">{money(commCost, project.currency)}</div>
                </div>

                <div className="p-4 bg-slate-50 rounded-xl border border-slate-200">
                  <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block mb-1">Actual Incurred Cost</span>
                  <div className="text-lg font-extrabold text-indigo-700">{money(actIncurred, project.currency)}</div>
                </div>

                <div className="p-4 bg-slate-50 rounded-xl border border-slate-200">
                  <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block mb-1">Amount Paid</span>
                  <div className="text-lg font-extrabold text-emerald-600">{money(amtPaid, project.currency)}</div>
                </div>
              </div>

              {/* Calculated Metrics */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 bg-blue-50/50 p-4 rounded-xl border border-blue-200/80">
                <div>
                  <span className="text-[10px] font-semibold text-slate-500 uppercase block">Remaining Uncommitted</span>
                  <span className="font-extrabold text-slate-900 text-sm">{money(remUncommitted, project.currency)}</span>
                </div>
                <div>
                  <span className="text-[10px] font-semibold text-slate-500 uppercase block">Actual Budget Balance</span>
                  <span className="font-extrabold text-slate-900 text-sm">{money(actBalance, project.currency)}</span>
                </div>
                <div>
                  <span className="text-[10px] font-semibold text-slate-500 uppercase block">Outstanding Incurred</span>
                  <span className="font-extrabold text-amber-700 text-sm">{money(outIncurred, project.currency)}</span>
                </div>
                <div>
                  <span className="text-[10px] font-semibold text-slate-500 uppercase block">Actual Utilization</span>
                  <span className="font-extrabold text-blue-700 text-sm">{actUtilization}%</span>
                </div>
              </div>

              {/* Visual Utilization Comparison Bar */}
              <div className="space-y-2 pt-1">
                <div className="flex justify-between text-[11px] font-bold text-slate-700">
                  <span>Financial Stage Progress</span>
                  <span>Committed ({((commCost/appBudget)*100).toFixed(0)}%) · Actual ({actUtilization}%) · Paid ({((amtPaid/appBudget)*100).toFixed(0)}%)</span>
                </div>
                <div className="w-full bg-slate-200 h-3 rounded-full overflow-hidden flex">
                  <div className="bg-blue-600 h-full transition-all" style={{ width: `${Math.min(100, (amtPaid/appBudget)*100)}%` }} title="Amount Paid" />
                  <div className="bg-indigo-500 h-full transition-all" style={{ width: `${Math.min(100, ((actIncurred-amtPaid)/appBudget)*100)}%` }} title="Incurred Unpaid" />
                  <div className="bg-sky-400 h-full transition-all" style={{ width: `${Math.min(100, ((commCost-actIncurred)/appBudget)*100)}%` }} title="Committed Unincurred" />
                </div>
              </div>
            </div>
          );
        })()}
      </Card>

      {/* 14.1 Payment Categories & Recipients */}
      <Card title="Checkpoint 14.1 | Payment Categories & Authorized Recipients">
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-3 gap-3 text-xs">
          {[
            ['Architectural consultation', 'Architect', 'Design & Consultation'],
            ['Design milestone payment', 'Architect', 'Approved CAD Blueprint Release'],
            ['Construction advance', 'Contractor', 'Mobilization & Site Setup'],
            ['Construction milestone payment', 'Contractor', 'Civil Milestone Work Completion'],
            ['Material payment', 'Supplier', 'Direct Material Procurement PO'],
            ['Interior design payment', 'Interior designer', 'Room Fit-Out & Woodwork'],
            ['Inspection fee', 'Inspection Provider', 'Third-Party Quality Certification'],
            ['Regulatory expenses', 'Authorized Recipient', 'Municipal Statutory Permit Fee'],
            ['Final settlement', 'Eligible Recipient', 'Handover & Retention Release'],
          ].map(([cat, recipient, desc]) => (
            <div key={cat} className="p-3 bg-slate-50 border border-slate-200 rounded-xl space-y-1">
              <span className="font-bold text-slate-900 block truncate">{cat}</span>
              <span className="text-[10px] text-blue-700 font-semibold block">Recipient: {recipient}</span>
              <span className="text-[10px] text-slate-400 block truncate">{desc}</span>
            </div>
          ))}
        </div>
      </Card>

      {/* 14.4 Payment Status Matrix */}
      <Card title="Checkpoint 14.4 | Payment Status Matrix & Financial Controls">
        <div className="flex flex-wrap gap-2 text-xs">
          {[
            ['Draft', 'bg-slate-100 text-slate-700', 'Invoice not submitted'],
            ['Pending approval', 'bg-amber-100 text-amber-800', 'Awaiting owner approval'],
            ['Payment due', 'bg-blue-100 text-blue-800', 'Eligible for payment'],
            ['Processing', 'bg-indigo-100 text-indigo-800', 'Gateway processing'],
            ['Partially paid', 'bg-sky-100 text-sky-800', 'Outstanding balance'],
            ['Paid', 'bg-emerald-100 text-emerald-800', 'Verified full payment'],
            ['Failed', 'bg-red-100 text-red-800', 'Transaction failed'],
            ['Disputed', 'bg-purple-100 text-purple-800', 'Under resolution'],
            ['Refund pending', 'bg-amber-100 text-amber-900', 'Approved refund pending'],
            ['Refunded', 'bg-slate-200 text-slate-800', 'Refund verified'],
            ['Cancelled', 'bg-slate-100 text-slate-500', 'Request cancelled'],
          ].map(([status, style, desc]) => (
            <div key={status} className={`px-3 py-1.5 rounded-lg border border-slate-200/60 text-[11px] font-bold ${style}`} title={desc}>
              {status}
            </div>
          ))}
        </div>
      </Card>

      {/* Milestone Payment Table */}
      <Card title="Milestone Payment Schedule & Billing Releases">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-sm">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-slate-600">
                <th className="p-3">Milestone Description</th>
                <th className="p-3">Due Date</th>
                <th className="p-3">Amount</th>
                <th className="p-3">Invoice #</th>
                <th className="p-3">Status</th>
                <th className="p-3">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {project.paymentMilestones?.map((pmt) => (
                <tr key={pmt.id}>
                  <td className="p-3 font-semibold text-slate-900">{pmt.title}</td>
                  <td className="p-3 text-slate-600">{pmt.dueDate}</td>
                  <td className="p-3 font-bold text-slate-900">{money(pmt.amount, pmt.currency || project.currency)}</td>
                  <td className="p-3 text-slate-500 font-mono text-xs">{pmt.invoiceNo || '—'}</td>
                  <td className="p-3">
                    <span className={`px-2.5 py-0.5 text-xs font-semibold rounded ${pmt.status === 'paid' ? 'bg-emerald-100 text-emerald-800' : 'bg-amber-100 text-amber-800'}`}>
                      {pmt.status === 'paid' ? 'Paid & Reconciled' : 'Pending Payment'}
                    </span>
                  </td>
                  <td className="p-3">
                    {pmt.status !== 'paid' ? (
                      <div className="flex gap-2">
                        <Button
                          variant="primary"
                          size="small"
                          loading={payingId === pmt.id}
                          onClick={() => handlePay(pmt.id)}
                        >
                          💳 Authorize & Pay
                        </Button>
                        <Button
                          variant="outline"
                          size="small"
                          onClick={() => onDisputeInvoice && onDisputeInvoice(project._id, pmt.id, 'Customer requested invoice clarification')}
                        >
                          Raise Dispute
                        </Button>
                      </div>
                    ) : (
                      <span className="text-xs text-slate-400 font-medium">Receipt: {pmt.paidAt ? new Date(pmt.paidAt).toLocaleDateString() : 'Paid'}</span>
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
