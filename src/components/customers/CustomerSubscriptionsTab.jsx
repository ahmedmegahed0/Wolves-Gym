import React, { useState, useEffect, useCallback } from 'react';
import {
  CreditCard,
  Calendar,
  UserCheck,
  RefreshCw,
  Loader2,
  AlertCircle,
  CheckCircle2,
  Snowflake,
  Clock,
  XCircle,
  ChevronRight,
  ChevronLeft,
} from 'lucide-react';
import { customersService } from '../../services/customersService';

const STATUS_META = {
  0: { label: 'معلق', cls: 'bg-zinc-800/80 text-zinc-300 border-zinc-700', icon: Clock },
  1: { label: 'نشط', cls: 'bg-emerald-500/15 text-emerald-400 border-emerald-500/30', icon: CheckCircle2 },
  2: { label: 'مجمد', cls: 'bg-sky-500/15 text-sky-400 border-sky-500/30', icon: Snowflake },
  3: { label: 'منتهي', cls: 'bg-amber-500/15 text-amber-400 border-amber-500/30', icon: Clock },
  4: { label: 'ملغي', cls: 'bg-rose-500/15 text-rose-400 border-rose-500/30', icon: XCircle },
};

const getStatusMeta = (sub) => {
  if (sub?.isCanceled || sub?.isCancelled) {
    return STATUS_META[4];
  }
  const raw = sub?.status;
  if (typeof raw === 'string') {
    const s = raw.toLowerCase();
    if (s.includes('active')) return STATUS_META[1];
    if (s.includes('froz') || s.includes('freez')) return STATUS_META[2];
    if (s.includes('expir') || s.includes('end')) return STATUS_META[3];
    if (s.includes('cancel')) return STATUS_META[4];
  }
  return STATUS_META[Number(raw)] || STATUS_META[0];
};

const formatDate = (val) => {
  if (!val) return '—';
  try {
    return new Date(val).toLocaleDateString('ar-EG', {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
    });
  } catch {
    return val;
  }
};

export const CustomerSubscriptionsTab = ({ customerId, customerName }) => {
  const [subscriptions, setSubscriptions] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [pageNumber, setPageNumber] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [totalCount, setTotalCount] = useState(0);

  const fetchSubscriptions = useCallback(async (signal) => {
    if (!customerId) return;
    setLoading(true);
    setError('');
    try {
      const res = await customersService.getCustomerSubscriptions(
        customerId,
        {
          status: statusFilter !== '' ? statusFilter : undefined,
          pageNumber,
          pageSize: 10,
        },
        { signal }
      );
      const list = res?.data ?? res?.items ?? [];
      setSubscriptions(Array.isArray(list) ? list : []);
      setTotalPages(res?.totalPages || 1);
      setTotalCount(res?.totalCount ?? list.length ?? 0);
    } catch (err) {
      if (err.name === 'CanceledError' || err.code === 'ERR_CANCELED') return;
      console.error('Failed to load customer subscriptions:', err);
      setError(err.friendlyMessage || 'تعذر تحميل سجل اشتراكات العضو.');
    } finally {
      setLoading(false);
    }
  }, [customerId, statusFilter, pageNumber]);

  useEffect(() => {
    const controller = new AbortController();
    fetchSubscriptions(controller.signal);
    return () => controller.abort();
  }, [fetchSubscriptions]);

  return (
    <div className="space-y-4">
      {/* Header & Filter */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h4 className="text-sm font-black text-white flex items-center gap-2">
            <CreditCard className="w-4 h-4 text-amber-400" />
            <span>سجل اشتراكات {customerName || 'العضو'}</span>
            <span className="px-2 py-0.5 rounded-full text-[11px] bg-zinc-900 border border-zinc-800 text-amber-400 font-mono">
              {totalCount}
            </span>
          </h4>
          <p className="text-xs text-zinc-400 mt-0.5">
            عرض مباشر لجميع اشتراكات العضو وحالاتها من السيرفر.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <select
            value={statusFilter}
            onChange={(e) => {
              setStatusFilter(e.target.value);
              setPageNumber(1);
            }}
            className="bg-zinc-900 text-xs text-zinc-200 border border-zinc-800 rounded-xl px-3 py-2 focus:outline-none focus:border-amber-400"
          >
            <option value="">كل الحالات</option>
            <option value="1">نشط</option>
            <option value="2">مجمد</option>
            <option value="3">منتهي</option>
            <option value="4">ملغي</option>
          </select>

          <button
            type="button"
            onClick={() => fetchSubscriptions()}
            disabled={loading}
            className="p-2 rounded-xl bg-zinc-900 hover:bg-zinc-800 border border-zinc-800 text-zinc-300 hover:text-amber-400 transition-colors cursor-pointer disabled:opacity-50"
            title="تحديث الاشتراكات"
          >
            <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
          </button>
        </div>
      </div>

      {/* Content */}
      {loading ? (
        <div className="py-12 flex flex-col items-center justify-center gap-2 text-zinc-400 text-xs">
          <Loader2 className="w-6 h-6 animate-spin text-amber-400" />
          <span>جاري تحميل سجل الاشتراكات...</span>
        </div>
      ) : error ? (
        <div className="p-4 rounded-2xl bg-rose-500/10 border border-rose-500/30 text-rose-300 text-xs flex items-center gap-2">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{error}</span>
        </div>
      ) : subscriptions.length === 0 ? (
        <div className="py-10 text-center rounded-2xl bg-zinc-900/50 border border-zinc-800/80 text-zinc-400 text-xs">
          لا توجد اشتراكات مسجلة لهذا العضو حالياً.
        </div>
      ) : (
        <div className="space-y-3">
          {subscriptions.map((sub, idx) => {
            const statusMeta = getStatusMeta(sub);
            const StatusIcon = statusMeta.icon;
            const packageName = sub.packageName || sub.package?.name || 'باقة اشتراك';
            const price = sub.price ?? sub.totalPrice ?? sub.paidAmount ?? sub.package?.price;
            const trainerName = sub.trainerName || sub.trainer?.name;

            return (
              <div
                key={sub.id || idx}
                className="p-4 rounded-2xl bg-zinc-900/70 border border-zinc-800 hover:border-amber-500/30 transition-all flex flex-col sm:flex-row sm:items-center justify-between gap-3"
              >
                <div className="space-y-1.5">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="text-sm font-black text-white">{packageName}</span>
                    <span className={`px-2 py-0.5 rounded-lg text-[11px] font-bold border inline-flex items-center gap-1 ${statusMeta.cls}`}>
                      <StatusIcon className="w-3 h-3" />
                      <span>{statusMeta.label}</span>
                    </span>
                    {(sub.isCanceled || sub.isCancelled) && (
                      <span className="text-[11px] text-rose-400 font-semibold">
                        (تم الإلغاء{sub.cancellationReason ? `: ${sub.cancellationReason}` : ''})
                      </span>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center gap-3 text-xs text-zinc-400">
                    <span className="flex items-center gap-1">
                      <Calendar className="w-3.5 h-3.5 text-amber-400/80" />
                      <span>من {formatDate(sub.startDate)} إلى {formatDate(sub.endDate)}</span>
                    </span>
                    {trainerName && (
                      <span className="flex items-center gap-1 text-sky-400">
                        <UserCheck className="w-3.5 h-3.5" />
                        <span>كابتن: {trainerName}</span>
                      </span>
                    )}
                  </div>
                </div>

                {price !== undefined && price !== null && (
                  <div className="text-left sm:text-right shrink-0">
                    <span className="text-[11px] text-zinc-500 block">السعر</span>
                    <span className="text-sm font-black text-amber-400 font-mono">
                      {Number(price).toLocaleString()} ج.م
                    </span>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      {/* Pagination */}
      {totalPages > 1 && (
        <div className="flex items-center justify-between pt-2 text-xs text-zinc-400">
          <span>صفحة {pageNumber} من {totalPages}</span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={pageNumber <= 1}
              onClick={() => setPageNumber((p) => Math.max(1, p - 1))}
              className="p-1.5 rounded-lg bg-zinc-900 border border-zinc-800 disabled:opacity-40 cursor-pointer"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
            <button
              type="button"
              disabled={pageNumber >= totalPages}
              onClick={() => setPageNumber((p) => Math.min(totalPages, p + 1))}
              className="p-1.5 rounded-lg bg-zinc-900 border border-zinc-800 disabled:opacity-40 cursor-pointer"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}
    </div>
  );
};

export default CustomerSubscriptionsTab;
