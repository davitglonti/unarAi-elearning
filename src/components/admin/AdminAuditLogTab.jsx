import React, { useEffect, useState, useCallback } from 'react';
import { ClipboardList, Search, RefreshCw, Download, Loader2 } from 'lucide-react';
import { api } from '../../services/api';
import { downloadCsv } from '../../utils/csvExport';

export function AdminAuditLogTab() {
  const [logs, setLogs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [actionFilter, setActionFilter] = useState('ALL');

  const loadLogs = useCallback(async () => {
    setLoading(true);
    try {
      const data = await api.admin.getAuditLogs({ search, action: actionFilter, limit: 200 });
      setLogs(Array.isArray(data) ? data : []);
    } catch {
      setLogs([]);
    } finally {
      setLoading(false);
    }
  }, [search, actionFilter]);

  useEffect(() => {
    const t = setTimeout(loadLogs, 200);
    return () => clearTimeout(t);
  }, [loadLogs]);

  const handleExportCsv = () => {
    downloadCsv(
      `unarai-audit-log-${new Date().toISOString().slice(0, 10)}`,
      [
        { label: 'თარიღი (UTC)', key: 'createdAt' },
        { label: 'ადმინისტრატორი', key: 'adminEmail' },
        { label: 'მოქმედება', key: 'action' },
        { label: 'ტიპი', key: 'targetType' },
        { label: 'სამიზნე', key: 'targetLabel' },
        { label: 'დეტალები', key: 'details' },
        { label: 'IP', key: 'ipAddress' },
      ],
      logs
    );
  };

  return (
    <div className="bg-white rounded-[28px] p-6 sm:p-8 border border-[#E2E8F0] shadow-sm space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h3 className="font-poppins font-bold text-xl text-[#0B0719] flex items-center gap-2">
            <ClipboardList className="w-5 h-5 text-[#7C3AED]" />
            <span>ადმინისტრატორის მოქმედებების ლოგი (Audit Log)</span>
          </h3>
          <p className="text-xs text-[#464555] mt-1">
            როლების ცვლილებები, ხელით გამოწერები, კურსზე ჩარიცხვები, ანაზღაურებები და სისტემური მოქმედებები.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <div className="relative">
            <Search className="w-4 h-4 text-[#464555] absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="ძებნა ელ-ფოსტით ან დეტალით..."
              className="pl-9 pr-4 py-2 rounded-full border border-[#E2E8F0] text-xs w-56"
            />
          </div>

          <select
            value={actionFilter}
            onChange={(e) => setActionFilter(e.target.value)}
            className="px-3.5 py-2 rounded-full border border-[#E2E8F0] text-xs font-bold bg-white"
          >
            <option value="ALL">ყველა მოქმედება</option>
            <option value="SUBSCRIPTION_GRANTED">გამოწერის გაცემა</option>
            <option value="SUBSCRIPTION_REVOKED">გამოწერის გაუქმება</option>
            <option value="MANUAL_ENROLL">ხელით ჩარიცხვა</option>
            <option value="MANUAL_UNENROLL">წვდომის მოხსნა</option>
            <option value="EMAIL_VERIFIED_MANUALLY">ელ-ფოსტის დადასტურება</option>
            <option value="USER_ROLE_UPDATED">როლის შეცვლა</option>
            <option value="PAYOUT_MARKED_PAID">ანაზღაურება გადახდილია</option>
            <option value="SMTP_TEST_EMAIL_SENT">SMTP ტესტი</option>
          </select>

          <button
            type="button"
            onClick={loadLogs}
            className="px-3 py-2 rounded-full border border-[#E2E8F0] text-xs font-bold flex items-center gap-1.5 cursor-pointer"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
          </button>

          <button
            type="button"
            onClick={handleExportCsv}
            disabled={logs.length === 0}
            className="px-4 py-2 rounded-full bg-[#0B0719] text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
          >
            <Download className="w-3.5 h-3.5" />
            <span>CSV</span>
          </button>
        </div>
      </div>

      {loading ? (
        <div className="py-12 flex items-center justify-center gap-2 text-xs text-[#464555]">
          <Loader2 className="w-4 h-4 animate-spin text-[#7C3AED]" />
          <span>ლოგები იტვირთება...</span>
        </div>
      ) : logs.length === 0 ? (
        <div className="py-12 text-center text-xs text-[#464555]">
          ჩანაწერები ჯერ არ არის.
        </div>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-[#E2E8F0] text-[#464555] font-bold uppercase text-[10px]">
                <th className="py-3 px-4">დრო</th>
                <th className="py-3 px-4">ადმინი</th>
                <th className="py-3 px-4">მოქმედება</th>
                <th className="py-3 px-4">სამიზნე</th>
                <th className="py-3 px-4">დეტალები</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {logs.map((log) => (
                <tr key={log.id} className="hover:bg-[#FAFAFB]">
                  <td className="py-3 px-4 whitespace-nowrap text-[11px] text-[#464555] font-mono">
                    {new Date(log.createdAt).toLocaleString('ka-GE')}
                  </td>
                  <td className="py-3 px-4 font-bold text-[#0B0719]">{log.adminEmail}</td>
                  <td className="py-3 px-4">
                    <span className="px-2.5 py-1 rounded-full bg-violet-50 text-[#6D28D9] border border-violet-200 font-bold text-[10px]">
                      {log.action}
                    </span>
                  </td>
                  <td className="py-3 px-4 font-semibold text-[#0B0719]">
                    {log.targetLabel || log.targetId || log.targetType}
                  </td>
                  <td className="py-3 px-4 text-[#464555] max-w-md truncate" title={log.details || ''}>
                    {log.details || '—'}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
export default AdminAuditLogTab;
