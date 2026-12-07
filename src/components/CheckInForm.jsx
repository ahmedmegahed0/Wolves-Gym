import React, { useState, useEffect, useMemo } from 'react';
import { motion } from 'framer-motion';
import { 
  LogIn, 
  LogOut,
  QrCode, 
  KeyRound, 
  CheckCircle2, 
  AlertCircle, 
  Loader2, 
  Zap,
  Grid,
  RotateCcw,
  Sparkles
} from 'lucide-react';
import confetti from 'canvas-confetti';
import { attendanceService, lockerService, customerService } from '../services/apiClient';
import { hasCapability } from '../utils/rolePermissions';
import { useToast } from '../context/ToastContext';
import { useAuth } from '../context/AuthContext';

import LockerModal from './LockerModal';

export const CheckInForm = ({ onCheckInSuccess, activeAttendances = [], onCheckOutSuccess }) => {
  const { success: toastSuccess, error: toastError } = useToast();
  const { user } = useAuth();

  const canAccessLockers = hasCapability(user, 'lockers');

  const [code, setCode] = useState('');
  const [lockerId, setLockerId] = useState('');
  const [loading, setLoading] = useState(false);
  const [checkingOutQuick, setCheckingOutQuick] = useState(false);
  const [isSuccess, setIsSuccess] = useState(false);
  const [errors, setErrors] = useState({});
  const [submitError, setSubmitError] = useState(null);
  const [isLockerModalOpen, setIsLockerModalOpen] = useState(false);

  // Active lockers for fast dropdown selection (Requirement 5)
  const [activeLockers, setActiveLockers] = useState([]);
  const [loadingLockers, setLoadingLockers] = useState(false);

  // Live member preview & candidate list (from GET /customers?Search=...&PageSize=20)
  const [matchedCustomerPreview, setMatchedCustomerPreview] = useState(null);
  const [candidateCustomers, setCandidateCustomers] = useState([]);
  const [searchingCustomer, setSearchingCustomer] = useState(false);

  // Debounced lookup for member preview by Search query (no GET /customers/{id} 404)
  useEffect(() => {
    const trimmed = (code || '').trim();
    if (!trimmed || trimmed.length < 1) {
      setMatchedCustomerPreview(null);
      setCandidateCustomers([]);
      return;
    }

    const timer = setTimeout(async () => {
      setSearchingCustomer(true);
      try {
        const res = await customerService.getCustomers({ search: trimmed, pageSize: 20 });
        const list = Array.isArray(res?.items) ? res.items : (Array.isArray(res?.data) ? res.data : []);
        const exactMatch = list.find(
          (c) => String(c.code || '').trim().toLowerCase() === trimmed.toLowerCase()
        );

        if (exactMatch) {
          setMatchedCustomerPreview(exactMatch);
          setCandidateCustomers([]);
        } else if (list.length === 1) {
          setMatchedCustomerPreview(list[0]);
          setCandidateCustomers([]);
        } else if (list.length > 1) {
          setMatchedCustomerPreview(null);
          setCandidateCustomers(list);
        } else {
          setMatchedCustomerPreview(null);
          setCandidateCustomers([]);
        }
      } catch {
        setMatchedCustomerPreview(null);
        setCandidateCustomers([]);
      } finally {
        setSearchingCustomer(false);
      }
    }, 350);

    return () => clearTimeout(timer);
  }, [code]);

  const fetchActiveLockers = async () => {
    if (!canAccessLockers) return;
    setLoadingLockers(true);
    try {
      const data = await lockerService.getLockers(true);
      setActiveLockers(Array.isArray(data) ? data : []);
    } catch (e) {
      if (e.isForbidden || e.response?.status === 403) return;
      console.warn('Failed to fetch active lockers for check-in:', e);
    } finally {
      setLoadingLockers(false);
    }
  };

  useEffect(() => {
    if (canAccessLockers) {
      fetchActiveLockers();
    } else {
      setActiveLockers([]);
      setLockerId('');
    }
  }, [canAccessLockers]);

  // Form validation
  const validate = () => {
    const errs = {};
    if (!code || !code.trim()) {
      errs.code = 'برجاء إدخال كود العضو أو مسح الباركود';
    } else if (code.trim().length < 2) {
      errs.code = 'الكود لازم يكون حرفين على الأقل';
    }

    if (canAccessLockers) {
      if (lockerId === '' || lockerId === null || lockerId === undefined) {
        errs.lockerId = 'برجاء تحديد رقم لوكر للعضو';
      } else if (isNaN(Number(lockerId)) || Number(lockerId) <= 0) {
        errs.lockerId = 'رقم اللوكر لازم يكون رقم صحيح وموجب';
      }
    }

    setErrors(errs);
    return Object.keys(errs).length === 0;
  };

  // Smart Guard: check if the typed/matched member is already checked in
  const alreadyInGymMatch = useMemo(() => {
    if (!Array.isArray(activeAttendances) || activeAttendances.length === 0) return null;
    const trimmed = (code || '').trim().toLowerCase();
    const cleaned = trimmed.replace(/^id-/i, '');
    const previewCode = String(matchedCustomerPreview?.code || '').trim().toLowerCase();
    const previewId = String(matchedCustomerPreview?.id || matchedCustomerPreview?.customerId || '').trim();
    const previewPhone = String(matchedCustomerPreview?.phoneNumber || '').trim();

    if (!trimmed && !previewCode && !previewId) return null;

    return activeAttendances.find((m) => {
      const mCode = String(m.code || m.customerCode || '').trim().toLowerCase();
      const mId = String(m.customerId || m.id || '').trim();
      const mPhone = String(m.phoneNumber || '').trim();
      return (
        (trimmed && (mCode === trimmed || mCode === cleaned || mId === cleaned || mPhone === trimmed)) ||
        (previewCode && mCode === previewCode) ||
        (previewId && mId === previewId) ||
        (previewPhone && mPhone === previewPhone)
      );
    }) || null;
  }, [activeAttendances, code, matchedCustomerPreview]);

  const handleQuickCheckOut = async () => {
    if (!alreadyInGymMatch) return;
    const checkOutCode =
      alreadyInGymMatch.code ||
      alreadyInGymMatch.customerCode ||
      matchedCustomerPreview?.code ||
      code.trim();
    if (!checkOutCode) return;

    setCheckingOutQuick(true);
    setSubmitError(null);
    try {
      await attendanceService.checkOut({ code: String(checkOutCode).trim() });
      toastSuccess(
        'تم تسجيل الخروج بنجاح',
        `تم إنهاء جلسة (${alreadyInGymMatch.memberName || matchedCustomerPreview?.name || checkOutCode}). يمكنك الآن تسجيل دخوله من جديد.`
      );
      if (onCheckOutSuccess) {
        onCheckOutSuccess({
          code: String(checkOutCode).toUpperCase(),
          memberName: alreadyInGymMatch.memberName || matchedCustomerPreview?.name,
          timestamp: new Date().toISOString(),
          type: 'check-out',
        });
      }
      setCode('');
      setLockerId('');
      setMatchedCustomerPreview(null);
      if (canAccessLockers) fetchActiveLockers();
    } catch (err) {
      const msg =
        err?.response?.data?.message ||
        err?.response?.data?.title ||
        err?.friendlyMessage ||
        'تعذر تسجيل الخروج السريع.';
      setSubmitError(msg);
      toastError('فشل تسجيل الخروج', msg);
    } finally {
      setCheckingOutQuick(false);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSubmitError(null);
    if (alreadyInGymMatch) {
      const msg = 'هذا العضو متواجد في الجيم حالياً. يرجى تسجيل خروجه أولاً.';
      setSubmitError(msg);
      toastError('العضو مسجل دخول بالفعل', msg);
      return;
    }
    if (!validate()) return;

    setLoading(true);
    try {
      // Find selected locker object by ID first, then fallback to match by number
      const selectedLockerObj = activeLockers.find(
        (l) => String(l.id) === String(lockerId)
      ) || activeLockers.find(
        (l) => String(l.number) === String(lockerId) || String(l.lockerNumber) === String(lockerId)
      );
      
      const targetLockerId = selectedLockerObj ? Number(selectedLockerObj.id) : Number(lockerId);
      const displayLockerNumber = selectedLockerObj ? (selectedLockerObj.number || selectedLockerObj.lockerNumber || targetLockerId) : targetLockerId;

      // 1. Resolve member via GET /customers?Search={code}&PageSize=20 (no GET /customers/{id})
      let finalCode = code.trim();
      let matchedCustomer = matchedCustomerPreview;

      if (!matchedCustomer) {
        const custRes = await customerService.getCustomers({ search: finalCode, pageSize: 20 });
        const list = Array.isArray(custRes?.items)
          ? custRes.items
          : (Array.isArray(custRes?.data) ? custRes.data : []);

        const exactMatch = list.find(
          (c) => String(c.code || '').trim().toLowerCase() === finalCode.toLowerCase()
        );

        if (exactMatch) {
          matchedCustomer = exactMatch;
        } else if (list.length === 1) {
          matchedCustomer = list[0];
        } else if (list.length > 1) {
          setCandidateCustomers(list);
          const msg = 'تم العثور على أكثر من عضو مطابق، يرجى اختيار العضو من القائمة.';
          setSubmitError(msg);
          toastError('اختر العضو', msg);
          setLoading(false);
          return;
        } else {
          setSubmitError('الكود غير موجود');
          toastError('الكود غير موجود', `لم يتم العثور على عضو بكود "${finalCode}".`);
          setLoading(false);
          return;
        }
      }

      // 2. Validate member status & match exact code
      if (matchedCustomer) {
        if (matchedCustomer.approvalStatus === 0 || matchedCustomer.approvalStatus === 'Pending') {
          toastError(
            'العضو معلق وغير معتمد',
            `الكابتن (${matchedCustomer.name || 'العضو'}) في انتظار الموافقة (Pending Approval). يرجى اعتماده أولاً من قائمة الأعضاء لتسجيل دخوله.`
          );
          setLoading(false);
          return;
        }

        if (matchedCustomer.isActive === false) {
          toastError(
            'حساب العضو غير نشط',
            `حساب الكابتن (${matchedCustomer.name || 'العضو'}) موقوف أو غير نشط في النظام.`
          );
          setLoading(false);
          return;
        }

        // Use registered code if exists, otherwise use phone number or id without updating DB
        if (matchedCustomer.code && String(matchedCustomer.code).trim() && !/^ID-\d+$/i.test(String(matchedCustomer.code).trim())) {
          finalCode = String(matchedCustomer.code).trim();
        } else {
          finalCode = String(matchedCustomer.phoneNumber || matchedCustomer.id);
        }
      }

      // CheckIn payload matching CheckInRequest schema (omit lockerId when user lacks Lockers permission)
      const payload = canAccessLockers
        ? { code: finalCode, lockerId: Number(targetLockerId) }
        : { code: finalCode };

      console.log('Check-in Payload:', payload);

      const response = await attendanceService.checkIn(payload);

      // Trigger Confetti in gold/amber tones
      confetti({
        particleCount: 65,
        spread: 70,
        origin: { y: 0.8 },
        colors: ['#F59E0B', '#FBBF24', '#FDE68A', '#D97706', '#FFFFFF']
      });

      setIsSuccess(true);
      toastSuccess(
        'تم تسجيل الدخول بنجاح.. عاش يا وحش!',
        canAccessLockers
          ? `تم تسليم اللوكر رقم #${displayLockerNumber} للكابتن (${(matchedCustomer?.name || finalCode).toUpperCase()}). تمرين موفق!`
          : `تم تسجيل حضور الكابتن (${(matchedCustomer?.name || finalCode).toUpperCase()}) بنجاح. تمرين موفق!`
      );

      if (onCheckInSuccess) {
        onCheckInSuccess({
          code: finalCode.toUpperCase(),
          memberName: matchedCustomer?.name,
          ...(canAccessLockers ? { lockerId: Number(targetLockerId), lockerNumber: displayLockerNumber } : {}),
          timestamp: new Date().toISOString(),
          type: 'check-in',
        });
      }

      // Reset form and refresh available lockers list after success
      setTimeout(() => {
        setCode('');
        setLockerId('');
        setMatchedCustomerPreview(null);
        setIsSuccess(false);
        if (canAccessLockers) {
          fetchActiveLockers();
        }
      }, 2000);
    } catch (err) {
      const serverMessage =
        err?.response?.data?.message ||
        err?.response?.data?.title ||
        (typeof err?.response?.data === 'string' ? err.response.data : null) ||
        Object.values(err?.response?.data?.errors || {}).flat()[0] ||
        err?.friendlyMessage ||
        'تعذر تسجيل الدخول، تأكد من حالة اشتراك العضو أو عدم وجود جلسة نشطة له حالياً.';

      setSubmitError(serverMessage);
      toastError('فشل تسجيل الدخول', serverMessage);
    } finally {
      setLoading(false);
    }

  };

  return (
    <>
      <div className="wolf-glass rounded-3xl p-4 sm:p-6 lg:p-7 relative overflow-hidden border border-amber-500/20 shadow-[0_15px_40px_-10px_rgba(0,0,0,0.85)] flex flex-col justify-between">
        {/* Subtle Gold Accent Line */}
        <div className="absolute top-0 right-0 left-0 h-1 bg-gradient-to-r from-amber-600 via-yellow-400 to-amber-700 opacity-90" />

        {/* Header */}
        <div>
          <div className="flex items-center justify-between mb-4">
            <div className="flex items-center gap-2.5">
              <div className="p-2 rounded-xl bg-zinc-900 border border-white/10 text-amber-400">
                <LogIn className="w-4 h-4" />
              </div>
              <div>
                <h3 className="text-sm sm:text-base font-bold text-white tracking-tight flex items-center gap-1.5">
                  تسجيل الدخول
                  <span className="text-[9px] font-mono uppercase bg-white/5 text-zinc-400 border border-white/10 px-1.5 py-0.5 rounded font-semibold">
                    CHECK-IN
                  </span>
                </h3>
                <p className="text-[11px] text-zinc-400">
                  مسح الباركود وتسليم اللوكر
                </p>
              </div>
            </div>
            
            {/* Quick reset */}
            {(code || lockerId) && (
              <button
                type="button"
                onClick={() => {
                  setCode('');
                  setLockerId('');
                  setErrors({});
                }}
                className="text-zinc-500 hover:text-zinc-300 p-1.5 rounded-lg hover:bg-zinc-900 transition-colors cursor-pointer"
                title="تفريغ الحقول"
              >
                <RotateCcw className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          {/* Form */}
          <form onSubmit={handleSubmit} className="space-y-3.5">
            {/* 1. Member Code Field (AutoFocus for barcode scanners) */}
            <div>
              <label className="text-xs font-semibold text-zinc-300 block mb-1">
                كود العضو:
              </label>

              <div className="relative">
                <div className="absolute inset-y-0 right-0 pr-3 flex items-center pointer-events-none text-zinc-500">
                  <QrCode className="w-4 h-4 text-amber-500/70" />
                </div>
                <input
                  type="text"
                  autoFocus
                  value={code}
                  onChange={(e) => {
                    setCode(e.target.value);
                    if (errors.code) setErrors((prev) => ({ ...prev, code: null }));
                    if (submitError) setSubmitError(null);
                  }}
                  placeholder="امسح الباركود أو أدخل الكود (مثال: ID-2)..."
                  className={`w-full bg-[#0e0e11] text-white placeholder-zinc-500 text-xs sm:text-sm rounded-xl pr-9 pl-3.5 py-2.5 border font-mono transition-colors focus:outline-none ${
                    errors.code
                      ? 'border-rose-500/80 focus:border-rose-400'
                      : 'border-white/10 focus:border-amber-500/50 focus:bg-black/80'
                  }`}
                  disabled={loading}
                />
              </div>

              {/* Live Member Preview Card */}
              {searchingCustomer && (
                <div className="mt-1.5 flex items-center gap-1.5 text-[11px] text-zinc-500 font-mono">
                  <Loader2 className="w-3 h-3 animate-spin text-amber-500" />
                  <span>جاري البحث عن العضو...</span>
                </div>
              )}

              {matchedCustomerPreview && !searchingCustomer && (
                <div className="mt-2 p-2 sm:p-2.5 rounded-xl bg-zinc-900/90 border border-amber-500/30 flex items-center justify-between text-xs transition-all shadow-[0_4px_12px_rgba(0,0,0,0.5)]">
                  <div className="flex items-center gap-2">
                    <div className={`w-2 h-2 rounded-full ${
                      matchedCustomerPreview.approvalStatus === 1 && matchedCustomerPreview.isActive !== false
                        ? 'bg-emerald-400 animate-pulse'
                        : 'bg-amber-400'
                    }`} />
                    <div>
                      <div className="font-bold text-white flex items-center gap-1.5">
                        <span>{matchedCustomerPreview.name}</span>
                        {matchedCustomerPreview.code && !/^ID-\d+$/i.test(String(matchedCustomerPreview.code).trim()) && (
                          <span className="text-[10px] text-zinc-400 font-mono">
                            ({matchedCustomerPreview.code})
                          </span>
                        )}
                      </div>
                      {matchedCustomerPreview.phoneNumber && (
                        <div className="text-[10px] text-zinc-400 font-mono" dir="ltr">
                          {matchedCustomerPreview.phoneNumber}
                        </div>
                      )}
                    </div>
                  </div>
                  <span className={`text-[10px] px-2 py-0.5 rounded-md font-bold ${
                    matchedCustomerPreview.approvalStatus === 1 && matchedCustomerPreview.isActive !== false
                      ? 'bg-emerald-500/15 text-emerald-400 border border-emerald-500/30'
                      : matchedCustomerPreview.approvalStatus === 0
                      ? 'bg-amber-500/15 text-amber-400 border border-amber-500/30'
                      : 'bg-rose-500/15 text-rose-400 border border-rose-500/30'
                  }`}>
                    {matchedCustomerPreview.approvalStatus === 1 && matchedCustomerPreview.isActive !== false
                      ? 'معتمد ✓'
                      : matchedCustomerPreview.approvalStatus === 0
                      ? 'معلق (Pending)'
                      : 'غير نشط'}
                  </span>
                </div>
              )}

              {candidateCustomers.length > 1 && !matchedCustomerPreview && !searchingCustomer && (
                <div className="mt-2 p-2.5 rounded-xl bg-zinc-900/95 border border-amber-500/30 space-y-1.5">
                  <span className="text-[11px] font-bold text-amber-400 block">
                    أكثر من نتيجة مطابقة — اختر العضو:
                  </span>
                  <div className="max-h-36 overflow-y-auto space-y-1">
                    {candidateCustomers.map((cand) => (
                      <button
                        key={cand.id || cand.customerId || cand.code}
                        type="button"
                        onClick={() => {
                          setMatchedCustomerPreview(cand);
                          setCandidateCustomers([]);
                          if (cand.code) setCode(String(cand.code));
                          if (submitError) setSubmitError(null);
                        }}
                        className="w-full text-right px-2.5 py-1.5 rounded-lg bg-[#09090b] hover:bg-amber-500/15 border border-zinc-800 hover:border-amber-500/40 text-xs flex items-center justify-between transition-colors cursor-pointer"
                      >
                        <span className="font-bold text-white">{cand.name}</span>
                        <span className="text-[11px] text-amber-400 font-mono">
                          {cand.code || cand.phoneNumber || `#${cand.id}`}
                        </span>
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {errors.code && (
                <p className="text-[11px] text-rose-400 mt-1 flex items-center gap-1">
                  <AlertCircle className="w-3 h-3" />
                  {errors.code}
                </p>
              )}

              {/* Smart Guard: Already Checked-In Warning + Quick Check-Out */}
              {alreadyInGymMatch && (
                <div className="mt-2 p-3 rounded-xl bg-amber-500/10 border border-amber-500/40 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 text-xs">
                  <div className="flex items-center gap-2 text-amber-300 font-bold">
                    <AlertCircle className="w-4 h-4 text-amber-400 shrink-0" />
                    <span>هذا العضو متواجد في الجيم حالياً</span>
                  </div>
                  <button
                    type="button"
                    onClick={handleQuickCheckOut}
                    disabled={checkingOutQuick}
                    className="px-3 py-1.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-zinc-950 font-black text-[11px] flex items-center justify-center gap-1.5 transition-colors cursor-pointer disabled:opacity-50 shrink-0"
                  >
                    {checkingOutQuick ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    ) : (
                      <LogOut className="w-3.5 h-3.5" />
                    )}
                    <span>تسجيل خروج الآن</span>
                  </button>
                </div>
              )}

              {/* Inline API Error Banner */}
              {submitError && (
                <div className="mt-2 p-3 rounded-xl bg-rose-500/10 border border-rose-500/35 flex items-start gap-2 text-xs text-rose-300">
                  <AlertCircle className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" />
                  <span className="font-semibold leading-relaxed">{submitError}</span>
                </div>
              )}
            </div>

            {/* 2. Smart Locker Selection (Only Available Lockers when permitted) */}
            {canAccessLockers && (
              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="text-xs font-semibold text-zinc-300">
                    اللوكر المتاح:
                  </label>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setIsLockerModalOpen(true)}
                      className="text-[11px] text-amber-400 hover:text-amber-300 flex items-center gap-1 cursor-pointer transition-colors"
                      title="فتح مخطط اللوكرات التفاعلي"
                    >
                      <Grid className="w-3 h-3" />
                      <span>مخطط اللوكرات</span>
                    </button>
                    <span className="text-[10px] text-zinc-500 font-mono">
                      {loadingLockers ? 'جاري الفحص...' : `${activeLockers.filter(l => l.isAvailable).length} متاح`}
                    </span>
                  </div>
                </div>

                <div className="relative">
                  <div className="absolute inset-y-0 right-0 pr-3 flex items-center pointer-events-none text-zinc-500">
                    <KeyRound className="w-4 h-4 text-amber-500/70" />
                  </div>
                  <select
                    value={lockerId}
                    onChange={(e) => {
                      setLockerId(e.target.value);
                      if (errors.lockerId) setErrors((prev) => ({ ...prev, lockerId: null }));
                    }}
                    disabled={loading || loadingLockers}
                    className={`w-full bg-[#0e0e11] text-zinc-200 text-xs sm:text-sm rounded-xl pr-9 pl-3 py-2.5 border font-mono transition-colors focus:outline-none cursor-pointer ${
                      errors.lockerId
                        ? 'border-rose-500/80 focus:border-rose-400'
                        : 'border-white/10 focus:border-amber-500/50'
                    }`}
                  >
                    <option value="">-- اختر لوكر متاح --</option>
                    {activeLockers
                      .filter((locker) => locker.isAvailable)
                      .map((locker) => (
                        <option key={locker.id} value={locker.id} className="bg-[#121216] text-white">
                          لوكر #{locker.number || locker.lockerNumber} (متاح)
                        </option>
                      ))}

                    {activeLockers.filter((l) => l.isAvailable).length === 0 && !loadingLockers && (
                      <option value="" disabled className="bg-[#121216] text-zinc-500">
                        لا توجد لوكرات متاحة حالياً
                      </option>
                    )}
                  </select>
                </div>

                {errors.lockerId && (
                  <p className="text-[11px] text-rose-400 mt-1 flex items-center gap-1">
                    <AlertCircle className="w-3 h-3" />
                    {errors.lockerId}
                  </p>
                )}
              </div>
            )}

            {/* Action CTA Button */}
            <div className="pt-1.5">
              <button
                type="submit"
                disabled={loading}
                className={`w-full py-2.5 sm:py-3 px-4 rounded-xl font-bold text-xs sm:text-sm transition-all flex items-center justify-center gap-2 cursor-pointer ${
                  isSuccess
                    ? 'bg-emerald-500 text-black'
                    : 'bg-gradient-to-r from-amber-600/90 to-yellow-600/90 hover:from-amber-500 hover:to-yellow-500 text-black font-semibold'
                } disabled:opacity-50 disabled:pointer-events-none active:scale-[0.99]`}
              >
                {loading ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin text-black" />
                    <span>جاري التأكيد...</span>
                  </>
                ) : isSuccess ? (
                  <>
                    <CheckCircle2 className="w-4 h-4 text-black" />
                    <span>تم الدخول بنجاح</span>
                  </>
                ) : (
                  <>
                    <Zap className="w-3.5 h-3.5 fill-black" />
                    <span>تسجيل دخول وتسليم لوكر</span>
                  </>
                )}
              </button>
            </div>
          </form>
        </div>


      </div>

      {/* Visual Locker Selection Modal */}
      {canAccessLockers && (
        <LockerModal
          isOpen={isLockerModalOpen}
          onClose={() => setIsLockerModalOpen(false)}
          selectedLockerId={Number(lockerId)}
          initialLockers={activeLockers}
          onSelectLocker={(id) => {
            setLockerId(id);
            if (errors.lockerId) setErrors((prev) => ({ ...prev, lockerId: null }));
          }}
        />
      )}
    </>
  );
};

export default CheckInForm;
