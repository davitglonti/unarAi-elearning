import React, { useState, useEffect, useRef, useCallback } from 'react';
import {
  Bell, BookOpen, RefreshCw, CreditCard, CheckCheck, Sparkles,
  Award, ShieldCheck, UserPlus, Star, Building2, Trash2
} from 'lucide-react';
import { api } from '../../services/api';
import { UnarFox } from '../UnarFox';

function formatRelativeTime(isoDate) {
  if (!isoDate) return '';
  const date = new Date(isoDate);
  if (Number.isNaN(date.getTime())) return '';

  const diffSeconds = Math.max(0, Math.floor((Date.now() - date.getTime()) / 1000));
  if (diffSeconds < 60) return 'ახლახანს';
  const diffMinutes = Math.floor(diffSeconds / 60);
  if (diffMinutes < 60) return `${diffMinutes} წთ წინ`;
  const diffHours = Math.floor(diffMinutes / 60);
  if (diffHours < 24) return `${diffHours} სთ წინ`;
  const diffDays = Math.floor(diffHours / 24);
  if (diffDays < 7) return `${diffDays} დღის წინ`;

  return date.toLocaleDateString('ka-GE', { day: '2-digit', month: 'short' });
}

function getTypeMeta(type) {
  switch (type) {
    case 'CourseAdded':
      return {
        icon: Sparkles,
        iconClass: 'unar-notif-icon-violet',
        label: 'ახალი კურსი',
      };
    case 'CourseUpdated':
      return {
        icon: RefreshCw,
        iconClass: 'unar-notif-icon-sky',
        label: 'განახლება',
      };
    case 'Payment':
      return {
        icon: CreditCard,
        iconClass: 'unar-notif-icon-emerald',
        label: 'გადახდა',
      };
    case 'CertificateIssued':
      return {
        icon: Award,
        iconClass: 'unar-notif-icon-amber',
        label: 'სერტიფიკატი',
      };
    case 'Moderation':
      return {
        icon: ShieldCheck,
        iconClass: 'unar-notif-icon-indigo',
        label: 'მოდერაცია',
      };
    case 'Enrollment':
      return {
        icon: UserPlus,
        iconClass: 'unar-notif-icon-emerald',
        label: 'ჩარიცხვა',
      };
    case 'Review':
      return {
        icon: Star,
        iconClass: 'unar-notif-icon-amber',
        label: 'შეფასება',
      };
    case 'Organization':
    case 'CorporateInquiry':
      return {
        icon: Building2,
        iconClass: 'unar-notif-icon-violet',
        label: 'ორგანიზაცია',
      };
    default:
      return {
        icon: BookOpen,
        iconClass: 'unar-notif-icon-violet',
        label: 'შეტყობინება',
      };
  }
}

export function NotificationBell({ currentUser, setActivePage }) {
  const [open, setOpen] = useState(false);
  const [items, setItems] = useState([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [loading, setLoading] = useState(false);
  const [clearing, setClearing] = useState(false);
  const containerRef = useRef(null);

  const currentUserId = currentUser?.id || null;
  const isAuthenticated = Boolean(currentUserId && api.auth.getToken());

  const fetchNotifications = useCallback(async (showSpinner = false) => {
    if (!isAuthenticated || !currentUserId) {
      setItems([]);
      setUnreadCount(0);
      return;
    }

    if (showSpinner) setLoading(true);
    try {
      const data = await api.notifications.list(30);
      setItems(Array.isArray(data?.items) ? data.items : []);
      setUnreadCount(typeof data?.unreadCount === 'number' ? data.unreadCount : 0);
    } catch {
      // Keep existing state on transient network errors
    } finally {
      if (showSpinner) setLoading(false);
    }
  }, [isAuthenticated, currentUserId]);

  useEffect(() => {
    setItems([]);
    setUnreadCount(0);
    setOpen(false);

    if (!isAuthenticated || !currentUserId) return undefined;

    fetchNotifications(false);

    const intervalId = window.setInterval(() => {
      fetchNotifications(false);
    }, 30000);

    const handleFocus = () => fetchNotifications(false);
    const handleCustomRefresh = () => fetchNotifications(false);

    window.addEventListener('focus', handleFocus);
    window.addEventListener('unar-notifications-refresh', handleCustomRefresh);

    return () => {
      window.clearInterval(intervalId);
      window.removeEventListener('focus', handleFocus);
      window.removeEventListener('unar-notifications-refresh', handleCustomRefresh);
    };
  }, [isAuthenticated, currentUserId, fetchNotifications]);

  useEffect(() => {
    if (!open) return undefined;

    const handleClickOutside = (event) => {
      if (containerRef.current && !containerRef.current.contains(event.target)) {
        setOpen(false);
      }
    };

    const handleEscape = (event) => {
      if (event.key === 'Escape') setOpen(false);
    };

    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('keydown', handleEscape);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleEscape);
    };
  }, [open]);

  const handleToggle = () => {
    const nextOpen = !open;
    setOpen(nextOpen);
    if (nextOpen) {
      fetchNotifications(items.length === 0);
    }
  };

  const handleItemClick = async (item) => {
    if (!item.isRead) {
      setItems((prev) => prev.map((n) => (n.id === item.id ? { ...n, isRead: true } : n)));
      setUnreadCount((prev) => Math.max(0, prev - 1));
      api.notifications.markAsRead(item.id).catch(() => {});
    }

    setOpen(false);

    if (setActivePage) {
      if (item.targetPage === 'course-detail' && item.courseId) {
        setActivePage('course-detail', { id: item.courseId });
      } else if (item.targetPage) {
        setActivePage(item.targetPage);
      }
    }
  };

  const handleMarkAllRead = async () => {
    if (unreadCount === 0) return;
    setItems((prev) => prev.map((n) => ({ ...n, isRead: true })));
    setUnreadCount(0);
    try {
      await api.notifications.markAllAsRead();
    } catch {
      fetchNotifications(false);
    }
  };

  const handleClearAll = async () => {
    if (items.length === 0 || clearing) return;
    setClearing(true);
    const prevItems = items;
    const prevUnread = unreadCount;
    setItems([]);
    setUnreadCount(0);
    try {
      await api.notifications.clearAll();
    } catch {
      setItems(prevItems);
      setUnreadCount(prevUnread);
    } finally {
      setClearing(false);
    }
  };

  return (
    <div className="relative" ref={containerRef}>
      <button
        type="button"
        aria-label="Notifications"
        aria-expanded={open}
        onClick={handleToggle}
        className={`p-2 rounded-xl transition-colors relative cursor-pointer ${
          open
            ? 'bg-violet-500/15 text-[#6C2BFF]'
            : 'text-[#464555] hover:bg-[#EEEEF2] hover:text-[#0B0719]'
        }`}
      >
        <Bell className="w-5 h-5" />
        {unreadCount > 0 && (
          <span
            className="absolute top-1 right-1 min-w-[17px] h-[17px] px-1 rounded-full bg-gradient-to-r from-[#6C2BFF] to-[#9333EA] text-white text-[10px] font-bold flex items-center justify-center leading-none shadow-sm ring-2 ring-white"
          >
            {unreadCount > 9 ? '9+' : unreadCount}
          </span>
        )}
      </button>

      {open && (
        <div className="unar-notif-popover fixed left-3 right-3 top-20 sm:absolute sm:left-auto sm:right-0 sm:top-auto sm:mt-2.5 sm:w-[400px] rounded-2xl z-50 overflow-hidden">
          {/* Header */}
          <div className="unar-notif-header px-4 py-3.5 flex items-center justify-between gap-2">
            <div className="flex items-center gap-2.5">
              <div className="unar-notif-icon-violet w-7 h-7 rounded-lg flex items-center justify-center shrink-0">
                <Bell className="w-3.5 h-3.5" />
              </div>
              <div className="flex items-center gap-2">
                <span className="text-sm font-extrabold tracking-tight text-[#0B0719]">
                  შეტყობინებები
                </span>
                {unreadCount > 0 ? (
                  <span className="px-2 py-0.5 rounded-full bg-violet-100 text-violet-700 text-[10px] font-bold">
                    {unreadCount} ახალი
                  </span>
                ) : items.length > 0 ? (
                  <span className="unar-notif-count px-2 py-0.5 rounded-full text-[10px] font-bold">
                    {items.length}
                  </span>
                ) : null}
              </div>
            </div>

            {unreadCount > 0 && (
              <button
                type="button"
                onClick={handleMarkAllRead}
                className="flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-bold text-[#7C3AED] hover:bg-violet-500/10 transition-colors cursor-pointer"
              >
                <CheckCheck className="w-3.5 h-3.5" />
                <span>ყველას წაკითხვა</span>
              </button>
            )}
          </div>

          {/* List */}
          <div className="max-h-[60vh] sm:max-h-[370px] overflow-y-auto p-2 space-y-1">
            {loading && items.length === 0 ? (
              <div className="py-12 px-4 text-center text-xs text-[#777587]">
                შეტყობინებები იტვირთება...
              </div>
            ) : items.length === 0 ? (
              <div className="py-9 px-4 text-center space-y-2">
                <UnarFox
                  variant="empty"
                  size={104}
                  className="mx-auto max-sm:!w-[84px] max-sm:!h-[84px]"
                />
                <p className="text-xs font-bold text-[#0B0719]">ყველაფერი სუფთაა</p>
                <p className="text-[11px] text-[#777587] max-w-[240px] mx-auto leading-relaxed">
                  ახალი კურსების, განახლებებისა და შეფასებების შეტყობინებები აქ გამოჩნდება.
                </p>
              </div>
            ) : (
              items.slice(0, 20).map((item) => {
                const meta = getTypeMeta(item.type);
                const Icon = meta.icon;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => handleItemClick(item)}
                    className={`unar-notif-item w-full text-left px-3 py-2.5 rounded-xl flex items-start gap-3 transition-all cursor-pointer ${
                      item.isRead ? 'unar-notif-item-read' : 'unar-notif-item-unread'
                    }`}
                  >
                    <div
                      className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 mt-0.5 ${meta.iconClass}`}
                    >
                      <Icon className="w-4 h-4" />
                    </div>

                    <div className="flex-1 min-w-0">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-bold text-[#0B0719] truncate">
                          {item.title}
                        </span>
                        <span className="text-[10px] font-medium text-[#777587] shrink-0">
                          {formatRelativeTime(item.createdAt)}
                        </span>
                      </div>
                      <p className="text-xs text-[#464555] mt-0.5 leading-relaxed line-clamp-2">
                        {item.message}
                      </p>
                    </div>

                    {!item.isRead && (
                      <span className="w-2 h-2 rounded-full bg-[#7C3AED] shrink-0 mt-2 shadow-[0_0_8px_rgba(124,58,237,0.75)]" />
                    )}
                  </button>
                );
              })
            )}
          </div>

          {/* Sticky Bottom Footer with Clear All Button */}
          {items.length > 0 && (
            <div className="unar-notif-footer px-3 py-2.5 flex items-center justify-between gap-2">
              <span className="text-[11px] font-medium text-[#777587] pl-1">
                სულ {items.length} შეტყობინება
              </span>
              <button
                type="button"
                onClick={handleClearAll}
                disabled={clearing}
                className="unar-notif-clear-btn inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer disabled:opacity-50"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>{clearing ? 'სუფთავდება...' : 'გასუფთავება'}</span>
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

export default NotificationBell;
