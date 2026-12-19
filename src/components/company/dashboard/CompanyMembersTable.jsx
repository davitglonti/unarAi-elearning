import React from 'react';
import { Users, Clock, RefreshCw, Send, Trash2 } from 'lucide-react';
import { MEMBER_STATUS_CONFIG, formatDate } from './companyDashboardUtils';

export default function CompanyMembersTable({
  filteredMembers,
  rowActionId,
  onResendInvite,
  onRequestRevoke,
}) {
  return (
    <div className="overflow-x-auto">
      {filteredMembers.length === 0 ? (
        <div className="py-12 text-center space-y-2">
          <Users className="w-10 h-10 text-slate-300 mx-auto" />
          <p className="text-sm font-bold text-unar-navy">წევრები ვერ მოიძებნა</p>
          <p className="text-xs text-unar-gray">
            შეცვალეთ ძებნის პარამეტრები ან მოიწვიეთ ახალი თანამშრომელი ზემოთ მოცემული ფორმით.
          </p>
        </div>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-[#E2E8F0] text-unar-gray font-bold uppercase tracking-wider text-[10px]">
                <th className="py-3 px-4">თანამშრომელი</th>
                <th className="py-3 px-4">როლი</th>
                <th className="py-3 px-4">სტატუსი</th>
                <th className="py-3 px-4">მიმაგრების / ვადის თარიღი</th>
                <th className="py-3 px-4 text-right">მოქმედება</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {filteredMembers.map((member) => {
                const statusMeta = MEMBER_STATUS_CONFIG[member.status] || MEMBER_STATUS_CONFIG.PendingInvite;
                const isEmployee = member.orgRole === 'Employee';
                const isBusy = rowActionId === member.id;

                return (
                  <tr key={member.id} className="hover:bg-[#F4F4F6]/70 transition-colors">
                    <td className="py-3.5 px-4">
                      <div className="min-w-0">
                        <p className="font-bold text-unar-navy truncate">
                          {member.fullName || 'რეგისტრაციის მოლოდინში'}
                        </p>
                        <p className="text-[11px] text-unar-gray truncate">{member.email}</p>
                      </div>
                    </td>

                    <td className="py-3.5 px-4">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span
                          className={`inline-flex items-center px-2.5 py-1 rounded-full text-[11px] font-bold border ${
                            member.orgRole === 'OrgAdmin'
                              ? 'bg-indigo-50 text-indigo-700 border-indigo-200'
                              : 'bg-[#F4F4F6] text-unar-teal border-[#C7C4D8]/60'
                          }`}
                        >
                          {member.orgRole}
                        </span>
                        {!member.consumesSeat && (
                          <span className="px-2 py-0.5 rounded-full bg-slate-100 text-slate-600 text-[10px] font-semibold">
                            No Seat
                          </span>
                        )}
                      </div>
                    </td>

                    <td className="py-3.5 px-4">
                      <div className="space-y-1">
                        <span
                          className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-bold border ${statusMeta.badgeClass}`}
                        >
                          <span className={`w-1.5 h-1.5 rounded-full ${statusMeta.dotClass}`} />
                          <span>
                            {member.status === 'PendingInvite'
                              ? 'Pending Invite'
                              : member.status}
                          </span>
                        </span>

                        {member.status === 'PendingInvite' && member.inviteExpiresAt && (
                          <p className={`text-[10px] font-medium flex items-center gap-1 ${
                            member.isInviteExpired ? 'text-rose-600 font-bold' : 'text-amber-700'
                          }`}>
                            <Clock className="w-3 h-3" />
                            <span>
                              {member.isInviteExpired
                                ? `ვადაგასულია (${formatDate(member.inviteExpiresAt)})`
                                : `ვადა: ${formatDate(member.inviteExpiresAt)}`}
                            </span>
                          </p>
                        )}

                        {member.status === 'Revoked' && member.revokedAt && (
                          <p className="text-[10px] text-slate-500">
                            გაუქმდა: {formatDate(member.revokedAt)}
                          </p>
                        )}
                      </div>
                    </td>

                    <td className="py-3.5 px-4 text-unar-gray">
                      {formatDate(member.assignedAt)}
                    </td>

                    <td className="py-3.5 px-4">
                      <div className="flex items-center justify-end gap-2">
                        {!isEmployee ? (
                          <span className="text-[11px] font-semibold text-slate-400">
                            ადმინისტრატორი
                          </span>
                        ) : member.status === 'Revoked' ? (
                          <span className="text-[11px] font-semibold text-slate-400">
                            გაუქმებულია
                          </span>
                        ) : (
                          <>
                            {member.status === 'PendingInvite' && (
                              <button
                                type="button"
                                disabled={isBusy}
                                onClick={() => onResendInvite(member)}
                                className="px-3 py-1.5 rounded-full bg-amber-50 hover:bg-amber-100 text-amber-800 border border-amber-200 text-[11px] font-bold transition-colors inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                              >
                                {isBusy ? (
                                  <RefreshCw className="w-3 h-3 animate-spin" />
                                ) : (
                                  <Send className="w-3 h-3" />
                                )}
                                <span>ხელახლა გაგზავნა</span>
                              </button>
                            )}

                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() => onRequestRevoke(member)}
                              className="px-3 py-1.5 rounded-full bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 text-[11px] font-bold transition-colors inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                            >
                              <Trash2 className="w-3 h-3" />
                              <span>გაუქმება</span>
                            </button>
                          </>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
