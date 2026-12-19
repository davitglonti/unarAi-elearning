import React from 'react';
import { AlertCircle, History } from 'lucide-react';
import { AUDIT_ACTION_CONFIG, formatDate } from './companyDashboardUtils';

export default function CompanyAuditLogsTable({ auditError, filteredAuditLogs }) {
  return (
    <div className="space-y-4">
      {auditError && (
        <div className="p-3.5 rounded-xl bg-amber-50 border border-amber-200 text-amber-800 text-xs flex items-center gap-2">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{auditError}</span>
        </div>
      )}

      <div className="overflow-x-auto">
        {filteredAuditLogs.length === 0 ? (
          <div className="py-12 text-center space-y-2">
            <History className="w-10 h-10 text-slate-300 mx-auto" />
            <p className="text-sm font-bold text-unar-navy">აუდიტის ჩანაწერები არ არის</p>
            <p className="text-xs text-unar-gray">
              ორგანიზაციაში განხორციელებული ქმედებები აქ გამოჩნდება.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-[#E2E8F0] text-unar-gray font-bold uppercase tracking-wider text-[10px]">
                  <th className="py-3 px-4">ქმედება</th>
                  <th className="py-3 px-4">სამიზნე ელ-ფოსტა</th>
                  <th className="py-3 px-4">შემსრულებელი</th>
                  <th className="py-3 px-4">დეტალები</th>
                  <th className="py-3 px-4 text-right">თარიღი</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {filteredAuditLogs.map((log) => {
                  const actionMeta = AUDIT_ACTION_CONFIG[log.action] || {
                    label: log.action,
                    badgeClass: 'bg-slate-100 text-slate-700 border-slate-200',
                  };
                  return (
                    <tr key={log.id} className="hover:bg-[#F4F4F6]/70 transition-colors">
                      <td className="py-3.5 px-4">
                        <span
                          className={`inline-flex items-center px-2.5 py-1 rounded-full text-[11px] font-bold border ${actionMeta.badgeClass}`}
                        >
                          {log.action}
                        </span>
                      </td>
                      <td className="py-3.5 px-4 font-semibold text-unar-navy">
                        {log.targetEmail || '—'}
                      </td>
                      <td className="py-3.5 px-4">
                        <div>
                          <p className="font-semibold text-unar-navy">{log.actorName || 'სისტემა'}</p>
                          {log.actorEmail && (
                            <p className="text-[11px] text-unar-gray">{log.actorEmail}</p>
                          )}
                        </div>
                      </td>
                      <td className="py-3.5 px-4 text-slate-600 max-w-md">
                        {log.details || actionMeta.label}
                      </td>
                      <td className="py-3.5 px-4 text-right text-unar-gray whitespace-nowrap">
                        {formatDate(log.createdAt, true)}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
