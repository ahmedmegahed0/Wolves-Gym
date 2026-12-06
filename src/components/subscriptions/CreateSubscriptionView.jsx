import React, { useState, useEffect, useMemo } from 'react';
import {
  ArrowRight,
  Search,
  User,
  Crown,
  Dumbbell,
  CreditCard,
  Calendar,
  CheckCircle2,
  Loader2,
  AlertCircle,
  FileText,
  Sparkles,
} from 'lucide-react';
import {
  customerService,
  packageService,
  PACKAGE_TYPES,
} from '../../services/apiClient';
import { trainersService } from '../../services/trainersService';
import { subscriptionsService, PAYMENT_METHODS } from '../../services/subscriptionsService';
import { useToast } from '../../context/ToastContext';
import useDebounce from '../../hooks/useDebounce';

export const CreateSubscriptionView = ({
  initialCustomer = null,
  initialPackage = null,
  onClose,
  onSuccess,
}) => {
  const { success: toastSuccess, error: toastError } = useToast();

  // Customer search & selection
  const [customerSearch, setCustomerSearch] = useState(initialCustomer?.name || '');
  const debouncedCustomerSearch = useDebounce(customerSearch, 350);
  const [customers, setCustomers] = useState([]);
  const [loadingCustomers, setLoadingCustomers] = useState(false);
  const [selectedCustomer, setSelectedCustomer] = useState(initialCustomer);

  // Packages
  const [packages, setPackages] = useState([]);
  const [loadingPackages, setLoadingPackages] = useState(true);
  const [selectedPackage, setSelectedPackage] = useState(initialPackage);

  // Trainers (shown when SharedPrivate = 2)
  const [trainers, setTrainers] = useState([]);
  const [loadingTrainers, setLoadingTrainers] = useState(false);
  const [selectedTrainerId, setSelectedTrainerId] = useState(null);

  // Payment & Notes
  const [paymentMethod, setPaymentMethod] = useState(0);
  const [notes, setNotes] = useState('');
  const [submitting, setSubmitting] = useState(false);

  // Fetch active packages
  useEffect(() => {
    const controller = new AbortController();
    setLoadingPackages(true);
    packageService
      .getPackages({ pageNumber: 1, pageSize: 50, signal: controller.signal })
      .then((res) => {
        const list = Array.isArray(res) ? res : (res?.data ?? res?.items ?? []);
        setPackages(list);
      })
      .catch((err) => {
        if (err.name === 'CanceledError' || err.code === 'ERR_CANCELED') return;
        console.warn('Failed to fetch packages:', err);
      })
      .finally(() => setLoadingPackages(false));
    return () => controller.abort();
  }, []);

  // Fetch customers on search
  useEffect(() => {
    const controller = new AbortController();
    setLoadingCustomers(true);
    customerService
      .getCustomers({
        approvalStatus: 1,
        pageNumber: 1,
        pageSize: 15,
        search: debouncedCustomerSearch.trim(),
        signal: controller.signal,
      })
      .then((res) => {
        const list = Array.isArray(res) ? res : (res?.data ?? res?.items ?? []);
        setCustomers(list);
      })
      .catch((err) => {
        if (err.name === 'CanceledError' || err.code === 'ERR_CANCELED') return;
      })
      .finally(() => setLoadingCustomers(false));
    return () => controller.abort();
  }, [debouncedCustomerSearch]);

  const isSharedPrivate = Boolean(
    selectedPackage && Number(selectedPackage.type) === PACKAGE_TYPES.SHARED_PRIVATE
  );

  // Fetch trainers if SharedPrivate
  useEffect(() => {
    if (!isSharedPrivate) {
      setSelectedTrainerId(null);
      return;
    }
    if (trainers.length > 0) return;
    const controller = new AbortController();
    setLoadingTrainers(true);
    trainersService
      .getAllTrainers({ signal: controller.signal })
      .then((list) => setTrainers(Array.isArray(list) ? list : []))
      .catch(() => {})
      .finally(() => setLoadingTrainers(false));
    return () => controller.abort();
  }, [isSharedPrivate, trainers.length]);

  const selectedTrainer = useMemo(() => {
    if (!selectedTrainerId) return null;
    return trainers.find((t) => Number(t.id || t.trainerId) === Number(selectedTrainerId)) || null;
  }, [selectedTrainerId, trainers]);

  // Expected start & end dates
  const { startDateStr, endDateStr } = useMemo(() => {
    const start = new Date();
    const durationDays = Number(selectedPackage?.duration) || 30;
    const end = new Date(start.getTime() + durationDays * 86400000);
    return {
      startDateStr: start.toLocaleDateString('ar-EG', { year: 'numeric', month: 'short', day: 'numeric' }),
      endDateStr: end.toLocaleDateString('ar-EG', { year: 'numeric', month: 'short', day: 'numeric' }),
    };
  }, [selectedPackage]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!selectedCustomer) {
      toastError('تنبيه', 'يرجى اختيار المشترك أولاً.');
      return;
    }
    if (!selectedPackage) {
      toastError('تنبيه', 'يرجى اختيار الباقة أولاً.');
      return;
    }
    if (isSharedPrivate && !selectedTrainerId) {
      toastError('تنبيه', 'يرجى اختيار الكابتن المتابع لهذه الباقة.');
      return;
    }

    setSubmitting(true);
    try {
      const payload = {
        customerId: Number(selectedCustomer.id),
        packageId: Number(selectedPackage.id),
        trainerId: isSharedPrivate && selectedTrainerId ? Number(selectedTrainerId) : null,
        paymentMethod: Number(paymentMethod),
        notes: notes.trim(),
        customer: selectedCustomer,
        packageItem: selectedPackage,
        trainer: selectedTrainer,
      };

      const res = await subscriptionsService.createSubscription(payload);
      toastSuccess(
        'تم تفعيل الاشتراك بنجاح',
        `تم تسجيل اشتراك "${selectedPackage.name}" للعضو "${selectedCustomer.name}".`
      );
      if (onSuccess) onSuccess(res);
      if (onClose) onClose();
    } catch (err) {
      console.error('Create subscription error:', err);
      toastError(
        'فشل إنشاء الاشتراك',
        err.friendlyMessage || err.response?.data?.detail || 'تعذر تسجيل الاشتراك حالياً.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div dir="rtl" className="space-y-6 font-cairo">
      {/* Top Breadcrumb & Back Bar */}
      <div className="rounded-2xl bg-[#121215] border border-zinc-800 p-5 flex items-center justify-between gap-4">
        <div className="flex items-center gap-3.5">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-xl bg-[#16161a] hover:bg-zinc-800 text-zinc-200 border border-zinc-800 text-xs font-bold flex items-center gap-2 transition-colors cursor-pointer"
          >
            <ArrowRight className="w-4 h-4 text-amber-400" />
            <span>رجوع للقائمة</span>
          </button>
          <div className="h-6 w-px bg-zinc-800 hidden sm:block" />
          <div>
            <div className="flex items-center gap-2 text-xs text-zinc-400">
              <span>الباقات والاشتراكات</span>
              <span>/</span>
              <span className="text-amber-400 font-bold">إنشاء اشتراك جديد</span>
            </div>
            <h3 className="text-base font-black text-white mt-0.5">تسجيل اشتراك جديد وربط الباقة</h3>
          </div>
        </div>
      </div>

      {/* Two-Column Layout (2/3 Main + 1/3 Invoice Summary) */}
      <form onSubmit={handleSubmit} className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Main Column (2/3) */}
        <div className="lg:col-span-2 space-y-6">
          {/* 1. Customer Selection */}
          <div className="rounded-2xl bg-[#121215] border border-zinc-800 p-6 space-y-4">
            <h4 className="text-sm font-black text-white flex items-center gap-2">
              <User className="w-4 h-4 text-amber-400" />
              <span>1. اختيار المشترك</span>
            </h4>

            <div className="relative">
              <Search className="w-4 h-4 text-zinc-500 absolute right-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={customerSearch}
                onChange={(e) => setCustomerSearch(e.target.value)}
                placeholder="ابحث بالاسم، رقم الموبايل، أو كود العضوية..."
                className="w-full pr-10 pl-4 py-2.5 rounded-xl bg-[#16161a] border border-zinc-800 text-sm text-white placeholder-zinc-500 focus:outline-none focus:border-amber-500"
              />
            </div>

            {selectedCustomer && (
              <div className="p-3.5 rounded-xl bg-amber-500/10 border border-amber-500/30 flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <div className="w-9 h-9 rounded-full bg-amber-500 text-zinc-950 font-black flex items-center justify-center">
                    {selectedCustomer.name?.charAt(0).toUpperCase() || 'W'}
                  </div>
                  <div>
                    <p className="text-sm font-bold text-white">{selectedCustomer.name}</p>
                    <p className="text-xs text-amber-300 font-mono" dir="ltr">
                      {selectedCustomer.phoneNumber} {selectedCustomer.code ? `• ${selectedCustomer.code}` : ''}
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setSelectedCustomer(null)}
                  className="text-xs text-zinc-300 hover:text-white underline cursor-pointer"
                >
                  تغيير
                </button>
              </div>
            )}

            {!selectedCustomer && (
              <div className="max-h-52 overflow-y-auto gold-scrollbar divide-y divide-zinc-800/70 rounded-xl border border-zinc-800 bg-[#09090b]">
                {loadingCustomers ? (
                  <div className="p-4 text-center text-xs text-zinc-400 flex items-center justify-center gap-2">
                    <Loader2 className="w-4 h-4 animate-spin text-amber-400" />
                    <span>جاري البحث...</span>
                  </div>
                ) : customers.length === 0 ? (
                  <div className="p-4 text-center text-xs text-zinc-500">لا يوجد أعضاء معتمدون مطابقون</div>
                ) : (
                  customers.map((c) => (
                    <button
                      key={c.id}
                      type="button"
                      onClick={() => setSelectedCustomer(c)}
                      className="w-full text-right px-4 py-3 hover:bg-zinc-900 flex items-center justify-between transition-colors cursor-pointer"
                    >
                      <div>
                        <p className="text-xs font-bold text-white">{c.name}</p>
                        <p className="text-[11px] text-zinc-400 font-mono" dir="ltr">
                          {c.phoneNumber}
                        </p>
                      </div>
                      <span className="text-[11px] font-mono text-amber-400">{c.code || `#${c.id}`}</span>
                    </button>
                  ))
                )}
              </div>
            )}
          </div>

          {/* 2. Package Cards Selection */}
          <div className="rounded-2xl bg-[#121215] border border-zinc-800 p-6 space-y-4">
            <h4 className="text-sm font-black text-white flex items-center gap-2">
              <Crown className="w-4 h-4 text-amber-400" />
              <span>2. اختيار الباقة التدريبية</span>
            </h4>

            {loadingPackages ? (
              <div className="py-8 text-center text-xs text-zinc-400 flex items-center justify-center gap-2">
                <Loader2 className="w-5 h-5 animate-spin text-amber-400" />
                <span>جاري تحميل الباقات المتاحة...</span>
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                {packages.map((pkg) => {
                  const isSelected = Number(selectedPackage?.id) === Number(pkg.id);
                  return (
                    <button
                      key={pkg.id}
                      type="button"
                      onClick={() => setSelectedPackage(pkg)}
                      className={`p-4 rounded-2xl border text-right transition-all cursor-pointer flex flex-col justify-between gap-2 ${
                        isSelected
                          ? 'bg-amber-500/10 border-amber-500 shadow-md shadow-amber-500/10'
                          : 'bg-[#16161a] border-zinc-800 hover:border-zinc-700'
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <span className="text-sm font-black text-white">{pkg.name}</span>
                        <span className="text-sm font-extrabold text-amber-400 font-mono shrink-0">
                          {Number(pkg.price || 0).toLocaleString()} ج.م
                        </span>
                      </div>
                      <div className="flex items-center justify-between text-xs text-zinc-400">
                        <span>المدة: {pkg.duration} يوم</span>
                        {isSelected && (
                          <span className="text-amber-400 font-bold flex items-center gap-1">
                            <CheckCircle2 className="w-3.5 h-3.5" /> محدد
                          </span>
                        )}
                      </div>
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          {/* 3. Conditional Trainer Selection for SharedPrivate */}
          {isSharedPrivate && (
            <div className="rounded-2xl bg-[#121215] border border-purple-500/30 p-6 space-y-4">
              <div className="flex items-center justify-between">
                <h4 className="text-sm font-black text-white flex items-center gap-2">
                  <Dumbbell className="w-4 h-4 text-purple-400" />
                  <span>3. اختيار الكابتن المتابع (مطلوب للباقة المشتركة)</span>
                </h4>
              </div>

              {loadingTrainers ? (
                <div className="text-xs text-zinc-400 flex items-center gap-2">
                  <Loader2 className="w-4 h-4 animate-spin text-amber-400" />
                  <span>جاري تحميل قائمة المدربين...</span>
                </div>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {trainers.map((t) => {
                    const tId = t.id || t.trainerId;
                    const isSelected = Number(selectedTrainerId) === Number(tId);
                    return (
                      <button
                        key={tId}
                        type="button"
                        onClick={() => setSelectedTrainerId(tId)}
                        className={`p-3 rounded-xl border text-right transition-all cursor-pointer flex items-center justify-between ${
                          isSelected
                            ? 'bg-amber-500/10 border-amber-500 text-white'
                            : 'bg-[#16161a] border-zinc-800 text-zinc-300 hover:border-zinc-700'
                        }`}
                      >
                        <span className="text-xs font-bold">{t.name}</span>
                        <span className="text-[11px] text-zinc-400">{t.yearsOfExperience || 0} سنوات</span>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {/* 4. Payment Method & Notes */}
          <div className="rounded-2xl bg-[#121215] border border-zinc-800 p-6 space-y-4">
            <h4 className="text-sm font-black text-white flex items-center gap-2">
              <CreditCard className="w-4 h-4 text-amber-400" />
              <span>طريقة الدفع والملاحظات</span>
            </h4>

            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
              {Object.entries(PAYMENT_METHODS).map(([id, meta]) => {
                const isSelected = Number(paymentMethod) === Number(id);
                return (
                  <button
                    key={id}
                    type="button"
                    onClick={() => setPaymentMethod(Number(id))}
                    className={`p-3 rounded-xl border text-xs font-bold text-right transition-all cursor-pointer ${
                      isSelected
                        ? 'bg-amber-500/10 border-amber-500 text-amber-300'
                        : 'bg-[#16161a] border-zinc-800 text-zinc-400 hover:text-white'
                    }`}
                  >
                    {meta.label}
                  </button>
                );
              })}
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-bold text-zinc-300 flex items-center gap-1.5">
                <FileText className="w-3.5 h-3.5 text-amber-400" />
                <span>ملاحظات إضافية (اختياري)</span>
              </label>
              <textarea
                rows={2}
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="أي ملاحظات تخص الدفع أو تفاصيل الاشتراك..."
                className="w-full px-3.5 py-2.5 rounded-xl bg-[#16161a] border border-zinc-800 text-xs text-white placeholder-zinc-500 focus:outline-none focus:border-amber-500 resize-none"
              />
            </div>
          </div>
        </div>

        {/* Invoice Summary Column (1/3) */}
        <div className="space-y-4">
          <div className="rounded-2xl bg-[#121215] border border-amber-500/30 p-6 space-y-5 sticky top-24">
            <div className="flex items-center gap-2.5 border-b border-zinc-800 pb-4">
              <Sparkles className="w-5 h-5 text-amber-400" />
              <h4 className="text-base font-black text-white">ملخص الفاتورة</h4>
            </div>

            <div className="space-y-3 text-xs">
              <div className="flex items-center justify-between">
                <span className="text-zinc-400">المشترك:</span>
                <span className="font-bold text-white">
                  {selectedCustomer?.name || 'لم يتم الاختيار'}
                </span>
              </div>

              <div className="flex items-center justify-between">
                <span className="text-zinc-400">الباقة المختارة:</span>
                <span className="font-bold text-amber-400">
                  {selectedPackage?.name || 'لم يتم الاختيار'}
                </span>
              </div>

              {isSharedPrivate && (
                <div className="flex items-center justify-between">
                  <span className="text-zinc-400">الكابتن:</span>
                  <span className="font-bold text-white">
                    {selectedTrainer?.name || 'غير محدد'}
                  </span>
                </div>
              )}

              <div className="flex items-center justify-between">
                <span className="text-zinc-400 flex items-center gap-1">
                  <Calendar className="w-3.5 h-3.5" /> تاريخ البداية:
                </span>
                <span className="font-mono text-zinc-200">{startDateStr}</span>
              </div>

              <div className="flex items-center justify-between">
                <span className="text-zinc-400 flex items-center gap-1">
                  <Calendar className="w-3.5 h-3.5" /> تاريخ الانتهاء المتوقع:
                </span>
                <span className="font-mono text-zinc-200">{selectedPackage ? endDateStr : '—'}</span>
              </div>

              <div className="flex items-center justify-between">
                <span className="text-zinc-400">طريقة الدفع:</span>
                <span className="font-bold text-zinc-200">
                  {PAYMENT_METHODS[paymentMethod]?.label || 'نقدي'}
                </span>
              </div>
            </div>

            <div className="pt-4 border-t border-zinc-800 flex items-center justify-between">
              <span className="text-sm font-bold text-zinc-300">الإجمالي النهائي</span>
              <span className="text-2xl font-extrabold text-amber-400 font-mono">
                {selectedPackage ? `${Number(selectedPackage.price || 0).toLocaleString()} ج.م` : '0 ج.م'}
              </span>
            </div>

            {(!selectedCustomer || !selectedPackage || (isSharedPrivate && !selectedTrainerId)) && (
              <div className="p-3 rounded-xl bg-zinc-900 border border-zinc-800 text-[11px] text-zinc-400 flex items-center gap-2">
                <AlertCircle className="w-4 h-4 text-amber-400 shrink-0" />
                <span>اختر المشترك والباقة لاستكمال تفعيل الاشتراك.</span>
              </div>
            )}

            <button
              type="submit"
              disabled={submitting || !selectedCustomer || !selectedPackage || (isSharedPrivate && !selectedTrainerId)}
              className="w-full py-3 rounded-xl bg-amber-500 hover:bg-amber-400 text-zinc-950 text-sm font-bold flex items-center justify-center gap-2 transition-colors cursor-pointer disabled:opacity-50"
            >
              {submitting ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>جاري التفعيل...</span>
                </>
              ) : (
                <>
                  <CheckCircle2 className="w-4 h-4" />
                  <span>تأكيد وتفعيل الاشتراك</span>
                </>
              )}
            </button>
          </div>
        </div>
      </form>
    </div>
  );
};

export default CreateSubscriptionView;
