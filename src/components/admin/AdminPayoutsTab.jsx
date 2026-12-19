import React, { useEffect, useState, useCallback } from 'react';
import {
  Wallet,
  Download,
  CheckCircle2,
  Clock,
  Loader2,
  RefreshCw,
  Calendar,
} from 'lucide-react';
import { api } from '../../services/api';
import { notify } from '../common/dialogService';
import { downloadCsv } from '../../utils/csvExport';

function getCurrentMonthStr() {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
}

export function AdminPayoutsTab() {
  const [periodMonth, setPeriodMonth] = useState(getCurrentMonthStr);
  const [summary, setSummary] = useState(null);
  const [loading, setLoading] = useState(true);
  const [payingRow, setPayingRow] = useState(null);
  const [payForm, setPayForm] = useState({ amountGel: '', bankIban: '', transferReference: '', adminNote: '' });
  const [savingPay, setSavingPay] = useState(false);

  const loadPayouts = useCallback(async () => {
    setLoading(true);
    try {
      const data = await api.admin.getMonthlyPayouts(periodMonth);
      setSummary(data);
    } catch (err) {
      notify(err.message || 'ანაზღაურების ჩატვირთვა ვერ მოხერხდა.', 'error');
    } finally {
      setLoading(false);
    }
  }, [periodMonth]);

  useEffect(() => {
    loadPayouts();
  }, [loadPayouts]);

  const openMarkPaid = (row) => {
    setPayingRow(row);
    setPayForm({
      amountGel: String(row.recordedAmountGel ?? row.calculatedAmountGel ?? 0),
      bankIban: row.bankIban || '',
      transferReference: row.transferReference || '',
      adminNote: row.adminNote || '',
    });
  };

  const handleConfirmPaid = async (e) => {
    e.preventDefault();
    if (!payingRow) return;
    setSavingPay(true);
    try {
      await api.admin.markPayoutPaid({
        instructorId: payingRow.instructorId,
        periodMonth,
        amountGel: Number(payForm.amountGel) || 0,
        bankIban: payForm.bankIban.trim() || null,
        transferReference: payForm.transferReference.trim() || null,
        adminNote: payForm.adminNote.trim() || null,
      });
      notify(`${payingRow.instructorName} — მონიშნულია გადახდილად.`, 'success');
      setPayingRow(null);
      await loadPayouts();
    } catch (err) {
      notify(err.message || 'შენახვა ვერ მოხერხდა.', 'error');
    } finally {
      setSavingPay(false);
    }
  };

  const handleExportCsv = () => {
    const rows = summary?.rows || [];
    downloadCsv(
      `unarai-payouts-${periodMonth}`,
      [
        { label: 'პერიოდი', key: 'periodMonth' },
        { label: 'ლექტორი', key: 'instructorName' },
        { label: 'ელ-ფოსტა', key: 'instructorEmail' },
        { label: 'ყურების წუთები', key: 'watchTimeMinutes' },
        { label: 'წილი (%)', key: 'sharePercent' },
        { label: 'თანხა (GEL)', key: 'recordedAmountGel' },
        { label: 'სტატუსი', key: 'status' },
        { label: 'IBAN', key: 'bankIban' },
        { label: 'გადარიცხვის Ref', key: 'transferReference' },
        { label: 'გადახდის თარიღი', value: (r) => (r.paidAt ? new Date(r.paidAt).toISOString() : '') },
      ],
      rows
    );
  };

  const rows = summary?.rows || [];

  return (
    <div className="space-y-6">
      {/* Header + Controls */}
      <div className="bg-white rounded-[28px] p-6 sm:p-8 border border-[#E2E8F0] shadow-sm space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h3 className="font-poppins font-bold text-xl text-[#0B0719] flex items-center gap-2">
              <Wallet className="w-5 h-5 text-[#7C3AED]" />
              <span>ლექტორების თვიური ანაზღაურება (Payouts)</span>
            </h3>
            <p className="text-xs text-[#464555] mt-1">
              ყურების დროის მიხედვით დათვლილი წილები, IBAN ჩანაწერები, გადახდის სტატუსი და ბუღალტერიის CSV ექსპორტი.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <div className="flex items-center gap-2 px-3 py-2 rounded-full border border-[#E2E8F0] bg-[#FAFAFB]">
              <Calendar className="w-4 h-4 text-[#7C3AED]" />
              <input
                type="month"
                value={periodMonth}
                onChange={(e) => setPeriodMonth(e.target.value)}
                className="text-xs font-bold text-[#0B0719] bg-transparent focus:outline-none"
              />
            </div>

            <button
              type="button"
              onClick={loadPayouts}
              className="px-3.5 py-2 rounded-full border border-[#E2E8F0] bg-white hover:bg-[#F4F4F6] text-xs font-bold text-[#0B0719] flex items-center gap-1.5 cursor-pointer"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
              <span>განახლება</span>
            </button>

            <button
              type="button"
              onClick={handleExportCsv}
              disabled={rows.length === 0}
              className="px-4 py-2 rounded-full bg-[#006C49] hover:bg-[#005236] text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
            >
              <Download className="w-3.5 h-3.5" />
              <span>CSV ექსპორტი</span>
            </button>
          </div>
        </div>

        {/* Summary KPI Cards */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div className="p-4 rounded-2xl bg-[#F4F4F6] border border-[#E2E8F0]">
            <p className="text-[11px] font-bold text-[#464555]">საერთო ფონდი ({periodMonth})</p>
            <p className="font-poppins font-black text-2xl text-[#0B0719] mt-1">
              {Number(summary?.totalPoolGel || 0).toFixed(2)} ₾
            </p>
          </div>
          <div className="p-4 rounded-2xl bg-amber-50 border border-amber-200">
            <p className="text-[11px] font-bold text-amber-800">გადასახდელი (Pending)</p>
            <p className="font-poppins font-black text-2xl text-amber-900 mt-1">
              {Number(summary?.totalPendingGel || 0).toFixed(2)} ₾
            </p>
          </div>
          <div className="p-4 rounded-2xl bg-emerald-50 border border-emerald-200">
            <p className="text-[11px] font-bold text-emerald-800">გადახდილი (Paid)</p>
            <p className="font-poppins font-black text-2xl text-emerald-900 mt-1">
              {Number(summary?.totalPaidGel || 0).toFixed(2)} ₾
            </p>
          </div>
        </div>

        {/* Table */}
        {loading ? (
          <div className="py-12 flex items-center justify-center gap-2 text-xs text-[#464555]">
            <Loader2 className="w-4 h-4 animate-spin text-[#7C3AED]" />
            <span>ანაზღაურების მონაცემები იტვირთება...</span>
          </div>
        ) : rows.length === 0 ? (
          <div className="py-12 text-center text-xs text-[#464555]">
            არჩეულ პერიოდში ({periodMonth}) ლექტორების ანაზღაურების ჩანაწერები ჯერ არ არის.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-[#E2E8F0] text-[#464555] font-bold uppercase text-[10px]">
                  <th className="py-3 px-4">ლექტორი</th>
                  <th className="py-3 px-4">ყურება</th>
                  <th className="py-3 px-4">წილი</th>
                  <th className="py-3 px-4">თანხა</th>
                  <th className="py-3 px-4">IBAN / Ref</th>
                  <th className="py-3 px-4">სტატუსი</th>
                  <th className="py-3 px-4 text-right">მოქმედება</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {rows.map((row) => (
                  <tr key={row.instructorId} className="hover:bg-[#FAFAFB]">
                    <td className="py-3.5 px-4">
                      <p className="font-bold text-[#0B0719]">{row.instructorName}</p>
                      <p className="text-[11px] text-[#464555]">{row.instructorEmail}</p>
                    </td>
                    <td className="py-3.5 px-4 font-semibold text-[#0B0719]">
                      {row.watchTimeMinutes} წთ
                    </td>
                    <td className="py-3.5 px-4 font-bold text-[#7C3AED]">
                      {row.sharePercent}%
                    </td>
                    <td className="py-3.5 px-4 font-black text-[#0B0719]">
                      {Number(row.recordedAmountGel || 0).toFixed(2)} ₾
                    </td>
                    <td className="py-3.5 px-4 text-[11px] text-[#464555] font-mono">
                      <div>{row.bankIban || '—'}</div>
                      {row.transferReference && (
                        <div className="text-emerald-700 font-semibold">Ref: {row.transferReference}</div>
                      )}
                    </td>
                    <td className="py-3.5 px-4">
                      {row.status === 'Paid' ? (
                        <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 font-bold text-[11px]">
                          <CheckCircle2 className="w-3 h-3" />
                          <span>გადახდილია</span>
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-amber-50 text-amber-700 border border-amber-200 font-bold text-[11px]">
                          <Clock className="w-3 h-3" />
                          <span>მოლოდინში</span>
                        </span>
                      )}
                    </td>
                    <td className="py-3.5 px-4 text-right">
                      <button
                        type="button"
                        onClick={() => openMarkPaid(row)}
                        className="px-3.5 py-1.5 rounded-xl bg-[#7C3AED] hover:bg-[#6D28D9] text-white font-bold text-[11px] cursor-pointer"
                      >
                        {row.status === 'Paid' ? 'რედაქტირება' : 'გადახდილად მონიშვნა'}
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Mark Paid Modal */}
      {payingRow && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4">
          <form
            onSubmit={handleConfirmPaid}
            className="bg-white rounded-[28px] border border-[#E2E8F0] shadow-2xl w-full max-w-md p-6 space-y-4"
          >
            <h4 className="font-poppins font-bold text-lg text-[#0B0719]">
              ანაზღაურების დადასტურება ({periodMonth})
            </h4>
            <p className="text-xs text-[#464555]">
              {payingRow.instructorName} ({payingRow.instructorEmail})
            </p>

            <div>
              <label className="block text-[11px] font-bold text-[#464555] mb-1">თანხა (₾)</label>
              <input
                type="number"
                step="0.01"
                min="0"
                required
                value={payForm.amountGel}
                onChange={(e) => setPayForm((p) => ({ ...p, amountGel: e.target.value }))}
                className="w-full px-3.5 py-2.5 rounded-xl border border-[#E2E8F0] text-xs font-bold text-[#0B0719]"
              />
            </div>

            <div>
              <label className="block text-[11px] font-bold text-[#464555] mb-1">ლექტორის IBAN</label>
              <input
                type="text"
                placeholder="GE29NB0000000101904917"
                value={payForm.bankIban}
                onChange={(e) => setPayForm((p) => ({ ...p, bankIban: e.target.value }))}
                className="w-full px-3.5 py-2.5 rounded-xl border border-[#E2E8F0] text-xs font-mono text-[#0B0719]"
              />
            </div>

            <div>
              <label className="block text-[11px] font-bold text-[#464555] mb-1">გადარიცხვის ნომერი (Reference)</label>
              <input
                type="text"
                placeholder="მაგ. BOG-2026-1205"
                value={payForm.transferReference}
                onChange={(e) => setPayForm((p) => ({ ...p, transferReference: e.target.value }))}
                className="w-full px-3.5 py-2.5 rounded-xl border border-[#E2E8F0] text-xs text-[#0B0719]"
              />
            </div>

            <div>
              <label className="block text-[11px] font-bold text-[#464555] mb-1">შენიშვნა</label>
              <input
                type="text"
                placeholder="არასავალდებულო..."
                value={payForm.adminNote}
                onChange={(e) => setPayForm((p) => ({ ...p, adminNote: e.target.value }))}
                className="w-full px-3.5 py-2.5 rounded-xl border border-[#E2E8F0] text-xs text-[#0B0719]"
              />
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setPayingRow(null)}
                className="px-4 py-2 rounded-xl bg-[#F4F4F6] text-xs font-bold text-[#0B0719] cursor-pointer"
              >
                გაუქმება
              </button>
              <button
                type="submit"
                disabled={savingPay}
                className="px-5 py-2 rounded-xl bg-[#006C49] hover:bg-[#005236] text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
              >
                {savingPay ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <CheckCircle2 className="w-3.5 h-3.5" />}
                <span>დადასტურება</span>
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
export default AdminPayoutsTab;
