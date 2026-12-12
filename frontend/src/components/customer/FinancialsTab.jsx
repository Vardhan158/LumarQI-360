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
        <h2 className="text-xl font-extrabold text-slate-900">M12 • Payment, Escrow Billing & Invoices</h2>
        <p className="text-sm text-slate-500 mt-1">
          Reconcile financial billing events, release milestone escrow funds, and view archived tax receipts.
        </p>
      </div>

      {paymentError && (
        <div className="p-3 bg-amber-50 border border-amber-200 text-amber-800 text-sm rounded-lg" role="alert">
          {paymentError}
        </div>
      )}

      {/* Financial Summary */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-xs flex items-center gap-4">
          <div className="text-3xl bg-slate-50 p-3 rounded-xl border border-slate-100">💼</div>
          <div>
            <span className="text-xs font-semibold uppercase tracking-wider text-slate-400">Initial Estimated Budget</span>
            <div className="text-xl font-extrabold text-slate-900">{money(project.totalBudget, project.currency)}</div>
          </div>
        </div>

        <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-xs flex items-center gap-4">
          <div className="text-3xl bg-slate-50 p-3 rounded-xl border border-slate-100">✅</div>
          <div>
            <span className="text-xs font-semibold uppercase tracking-wider text-slate-400">Approved Project Cost</span>
            <div className="text-xl font-extrabold text-slate-900">{approvedCost == null ? 'Not approved' : money(approvedCost, project.currency)}</div>
          </div>
        </div>

        <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-xs flex items-center gap-4">
          <div className="text-3xl bg-slate-50 p-3 rounded-xl border border-slate-100">⏳</div>
          <div>
            <span className="text-xs font-semibold uppercase tracking-wider text-slate-400">Confirmed Expenditure</span>
            <div className="text-xl font-extrabold text-emerald-600">{moneyByCurrency(paidByCurrency)}</div>
          </div>
        </div>
        <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-xs flex items-center gap-4"><div className="text-3xl bg-slate-50 p-3 rounded-xl border border-slate-100">⌛</div><div><span className="text-xs font-semibold uppercase tracking-wider text-slate-400">Outstanding Invoices</span><div className="text-xl font-extrabold text-amber-600">{moneyByCurrency(outstandingByCurrency)}</div></div></div>
      </div>

      {/* Milestone Payment Table */}
      <Card title="Milestone Payment Schedule & Escrow Releases">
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
