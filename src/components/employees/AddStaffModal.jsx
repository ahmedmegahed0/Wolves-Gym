import React, { useState, useEffect, useMemo } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  X,
  User,
  Mail,
  Phone,
  Lock,
  Eye,
  EyeOff,
  ShieldCheck,
  Briefcase,
  Dumbbell,
  DollarSign,
  Clock,
  Loader2,
  CheckCircle2,
  AlertCircle,
  ChevronDown,
  UserPlus,
  Check,
  ArrowRight,
} from 'lucide-react';
import { usersService } from '../../services/usersService';
import { rolesService } from '../../services/rolesService';
import { getEmployeeRoleInfo } from '../../services/employeesService';
import { translateServerErrorMessage } from '../../services/apiClient';
import { useToast } from '../../context/ToastContext';
import useDebounce from '../../hooks/useDebounce';
import ToggleSwitch from '../common/ToggleSwitch';

export const AddStaffModal = ({ isOpen = true, isFullPage = false, onClose, onSuccess }) => {
  const { success: toastSuccess, error: toastError } = useToast();

  const [formData, setFormData] = useState({
    name: '',
    email: '',
    phoneNumber: '',
    password: '',
    confirmPassword: '',
    isActive: true,
    roleIds: [],
    hasEmployeeProfile: false,
    salary: '',
    hasTrainerProfile: false,
    yearsOfExperience: '',
    isAvailable: true,
  });

  const [availableRoles, setAvailableRoles] = useState([]);
  const [rolesLoading, setRolesLoading] = useState(false);
  const [emailStatus, setEmailStatus] = useState('idle');
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [errors, setErrors] = useState({});

  const debouncedEmail = useDebounce(formData.email, 450);

  useEffect(() => {
    if (!isOpen) return;
    let mounted = true;
    setRolesLoading(true);
    rolesService
      .getRolesList()
      .then((list) => {
        if (mounted) setAvailableRoles(Array.isArray(list) ? list : []);
      })
      .catch((err) => {
        console.warn('Failed to fetch roles list:', err);
      })
      .finally(() => {
        if (mounted) setRolesLoading(false);
      });
    return () => {
      mounted = false;
    };
  }, [isOpen]);

  useEffect(() => {
    const clean = String(debouncedEmail || '').trim();
    if (!isOpen || !clean || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(clean)) {
      setEmailStatus('idle');
      return;
    }

    const controller = new AbortController();
    setEmailStatus('checking');
    usersService
      .checkEmailAvailability(clean, { signal: controller.signal })
      .then((res) => {
        setEmailStatus(res?.isAvailable ? 'available' : 'taken');
      })
      .catch((err) => {
        if (err.name === 'CanceledError' || err.code === 'ERR_CANCELED') return;
        setEmailStatus('idle');
      });

    return () => controller.abort();
  }, [debouncedEmail, isOpen]);

  const isTrainerRoleSelected = useMemo(() => {
    return formData.roleIds.some((id) => {
      const roleObj = availableRoles.find((r) => Number(r.id) === Number(id));
      const name = String(roleObj?.name || '').toLowerCase();
      return name.includes('trainer') || name.includes('coach');
    });
  }, [formData.roleIds, availableRoles]);

  if (!isOpen) return null;

  const toggleRoleId = (roleObj) => {
    const idNum = Number(roleObj.id);
    const roleLower = String(roleObj.name || '').toLowerCase();
    const isTrainer = roleLower.includes('trainer') || roleLower.includes('coach');

    setFormData((prev) => {
      const exists = prev.roleIds.includes(idNum);
      const nextRoles = exists
        ? prev.roleIds.filter((id) => id !== idNum)
        : [...prev.roleIds, idNum];

      return {
        ...prev,
        roleIds: nextRoles,
        hasTrainerProfile: !exists && isTrainer ? true : prev.hasTrainerProfile,
      };
    });

    if (errors.roleIds || errors.trainerProfile) {
      setErrors((prev) => ({ ...prev, roleIds: null, trainerProfile: null }));
    }
  };

  const validate = () => {
    const errs = {};
    if (!formData.name.trim() || formData.name.trim().length < 3) {
      errs.name = 'يرجى إدخال الاسم الكامل (3 أحرف على الأقل)';
    }

    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!formData.email.trim() || !emailRegex.test(formData.email.trim())) {
      errs.email = 'يرجى إدخال بريد إلكتروني صحيح';
    } else if (emailStatus === 'taken') {
      errs.email = 'هذا البريد الإلكتروني مسجل بالفعل';
    }

    if (!formData.phoneNumber.trim() || formData.phoneNumber.trim().length < 10) {
      errs.phoneNumber = 'يرجى إدخال رقم موبايل صحيح (10 أرقام على الأقل)';
    }

    if (!formData.password || formData.password.length < 8) {
      errs.password = 'كلمة المرور يجب أن لا تقل عن 8 أحرف أو أرقام';
    }

    if (formData.confirmPassword !== formData.password) {
      errs.confirmPassword = 'كلمتا المرور غير متطابقتين';
    }

    if (!formData.roleIds || formData.roleIds.length === 0) {
      errs.roleIds = 'يرجى اختيار دور وظيفي واحد على الأقل';
    }

    if (formData.hasEmployeeProfile) {
      if (formData.salary === '' || Number(formData.salary) < 0) {
        errs.salary = 'يرجى إدخال راتب أساسي صحيح';
      }
    }

    if (isTrainerRoleSelected && !formData.hasTrainerProfile) {
      errs.trainerProfile = 'يجب إبقاء ملف التدريب مفعلاً عند اختيار دور المدرب';
    }

    if (formData.hasTrainerProfile) {
      if (formData.yearsOfExperience === '' || Number(formData.yearsOfExperience) < 0) {
        errs.yearsOfExperience = 'يرجى إدخال سنوات خبرة صحيحة';
      }
    }

    setErrors(errs);
    return Object.keys(errs).length === 0;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!validate()) return;

    setSubmitting(true);
    try {
      const payload = {
        name: formData.name.trim(),
        email: formData.email.trim().toLowerCase(),
        phoneNumber: formData.phoneNumber.trim(),
        password: formData.password,
        confirmPassword: formData.confirmPassword,
        isActive: Boolean(formData.isActive),
        roleIds: formData.roleIds.map(Number),
        employee: formData.hasEmployeeProfile
          ? { salary: Number(formData.salary) || 0 }
          : null,
        trainer: formData.hasTrainerProfile
          ? {
              yearsOfExperience: Number(formData.yearsOfExperience) || 0,
              isAvailable: Boolean(formData.isAvailable),
            }
          : null,
      };

      const res = await usersService.createStaffUser(payload);

      toastSuccess(
        'تمت الإضافة بنجاح',
        `تم إنشاء حساب "${payload.name}" وتفعيل الصلاحيات المحددة.`
      );

      if (onSuccess) onSuccess(res);
      onClose();
    } catch (err) {
      console.error('Create staff user error:', err);
      const data = err.response?.data;
      let msg = 'تعذر إنشاء حساب عضو الفريق.';
      if (Array.isArray(data?.errors)) {
        msg = data.errors.map((item) => translateServerErrorMessage(item.description || item)).join(' • ');
      } else if (data?.errors && typeof data.errors === 'object') {
        msg = Object.values(data.errors).flat().map(translateServerErrorMessage).join(' • ');
      } else if (data?.detail || data?.title) {
        msg = translateServerErrorMessage(data.detail || data.title);
      }
      toastError('فشل إنشاء الحساب', msg);
    } finally {
      setSubmitting(false);
    }
  };

  const formContent = (
    <div dir="rtl" className={isFullPage ? 'space-y-6 font-cairo' : 'relative w-full max-w-4xl bg-[#09090b] border border-zinc-800 rounded-2xl shadow-2xl overflow-hidden flex flex-col my-auto max-h-[92vh]'}>
      {isFullPage ? (
        /* Full-Page Top Breadcrumb & Back Bar */
        <div className="rounded-2xl bg-[#121215] border border-zinc-800 p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-center gap-3.5">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-xl bg-[#16161a] hover:bg-zinc-800 text-zinc-200 border border-zinc-800 text-xs font-bold flex items-center gap-2 transition-colors cursor-pointer"
            >
              <ArrowRight className="w-4 h-4 text-amber-400" />
              <span>رجوع لدليل الفريق</span>
            </button>
            <div className="h-6 w-px bg-zinc-800 hidden sm:block" />
            <div>
              <div className="flex items-center gap-2 text-xs text-zinc-400">
                <span>فريق العمل والصلاحيات</span>
                <span>/</span>
                <span className="text-amber-400 font-bold">إضافة عضو جديد</span>
              </div>
              <h3 className="text-base font-black text-white mt-0.5">إضافة عضو جديد لفريق العمل</h3>
            </div>
          </div>
        </div>
      ) : (
        <>
          <div className="h-1 w-full bg-gradient-to-r from-amber-500/0 via-amber-400 to-amber-500/0" />
          <div className="flex items-center justify-between px-6 py-4 bg-[#121215] border-b border-zinc-800 shrink-0">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-2xl bg-amber-500/10 border border-amber-500/20 flex items-center justify-center text-amber-400">
                <UserPlus className="w-5 h-5" />
              </div>
              <div>
                <h3 className="text-base font-black text-white">إضافة عضو جديد لفريق العمل</h3>
                <p className="text-xs text-zinc-400">أدخل بيانات الحساب واختر الأدوار والملفات التشغيلية المناسبة</p>
              </div>
            </div>
            <button
              type="button"
              onClick={onClose}
              className="p-2 rounded-xl text-zinc-400 hover:text-white hover:bg-zinc-800 transition-colors cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </>
      )}

      {/* Form Body */}
      <form onSubmit={handleSubmit} className={isFullPage ? 'space-y-5' : 'p-6 overflow-y-auto gold-scrollbar space-y-5'}>
            {/* Card 1: Account & Roles (Always Open) */}
            <div className="rounded-2xl bg-[#121215] border border-zinc-800 p-5 space-y-5">
              <div className="flex items-center justify-between border-b border-zinc-800/80 pb-3">
                <div className="flex items-center gap-2.5">
                  <ShieldCheck className="w-4 h-4 text-amber-400" />
                  <h4 className="text-sm font-black text-white">بيانات الحساب والصلاحيات</h4>
                </div>
                <div className="flex items-center gap-2.5">
                  <span className="text-xs text-zinc-400">حالة الحساب</span>
                  <ToggleSwitch
                    checked={formData.isActive}
                    onChange={(val) => setFormData((p) => ({ ...p, isActive: val }))}
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {/* Full Name */}
                <div className="space-y-1.5">
                  <label className="text-xs font-bold text-zinc-300 flex items-center gap-1.5">
                    <User className="w-3.5 h-3.5 text-amber-400" />
                    الاسم الكامل <span className="text-rose-400">*</span>
                  </label>
                  <input
                    type="text"
                    value={formData.name}
                    onChange={(e) => setFormData((p) => ({ ...p, name: e.target.value }))}
                    placeholder="مثال: أحمد محمود"
                    className="w-full px-3.5 py-2.5 rounded-xl bg-[#16161a] border border-zinc-800 text-sm text-white placeholder-zinc-500 focus:outline-none focus:border-amber-500"
                  />
                  {errors.name && (
                    <p className="text-[11px] text-rose-400 flex items-center gap-1">
                      <AlertCircle className="w-3 h-3" /> {errors.name}
                    </p>
                  )}
                </div>

                {/* Phone Number */}
                <div className="space-y-1.5">
                  <label className="text-xs font-bold text-zinc-300 flex items-center gap-1.5">
                    <Phone className="w-3.5 h-3.5 text-amber-400" />
                    رقم الموبايل <span className="text-rose-400">*</span>
                  </label>
                  <input
                    type="tel"
                    dir="ltr"
                    value={formData.phoneNumber}
                    onChange={(e) => setFormData((p) => ({ ...p, phoneNumber: e.target.value }))}
                    placeholder="01012345678"
                    className="w-full px-3.5 py-2.5 rounded-xl bg-[#16161a] border border-zinc-800 text-sm text-white font-mono placeholder-zinc-500 focus:outline-none focus:border-amber-500"
                  />
                  {errors.phoneNumber && (
                    <p className="text-[11px] text-rose-400 flex items-center gap-1">
                      <AlertCircle className="w-3 h-3" /> {errors.phoneNumber}
                    </p>
                  )}
                </div>

                {/* Email */}
                <div className="space-y-1.5 md:col-span-2">
                  <label className="text-xs font-bold text-zinc-300 flex items-center justify-between">
                    <span className="flex items-center gap-1.5">
                      <Mail className="w-3.5 h-3.5 text-amber-400" />
                      البريد الإلكتروني <span className="text-rose-400">*</span>
                    </span>
                    {emailStatus === 'checking' && (
                      <span className="text-[11px] text-zinc-400 flex items-center gap-1">
                        <Loader2 className="w-3 h-3 animate-spin" /> جاري التحقق...
                      </span>
                    )}
                    {emailStatus === 'available' && (
                      <span className="text-[11px] text-emerald-400 flex items-center gap-1">
                        <CheckCircle2 className="w-3 h-3" /> البريد متاح
                      </span>
                    )}
                    {emailStatus === 'taken' && (
                      <span className="text-[11px] text-rose-400 flex items-center gap-1">
                        <AlertCircle className="w-3 h-3" /> البريد مسجل بالفعل
                      </span>
                    )}
                  </label>
                  <input
                    type="email"
                    dir="ltr"
                    value={formData.email}
                    onChange={(e) => setFormData((p) => ({ ...p, email: e.target.value }))}
                    placeholder="member@wolvesgym.com"
                    className="w-full px-3.5 py-2.5 rounded-xl bg-[#16161a] border border-zinc-800 text-sm text-white font-mono placeholder-zinc-500 focus:outline-none focus:border-amber-500"
                  />
                  {errors.email && (
                    <p className="text-[11px] text-rose-400 flex items-center gap-1">
                      <AlertCircle className="w-3 h-3" /> {errors.email}
                    </p>
                  )}
                </div>

                {/* Password */}
                <div className="space-y-1.5">
                  <label className="text-xs font-bold text-zinc-300 flex items-center gap-1.5">
                    <Lock className="w-3.5 h-3.5 text-amber-400" />
                    كلمة المرور <span className="text-rose-400">*</span>
                  </label>
                  <div className="relative">
                    <input
                      type={showPassword ? 'text' : 'password'}
                      dir="ltr"
                      value={formData.password}
                      onChange={(e) => setFormData((p) => ({ ...p, password: e.target.value }))}
                      placeholder="••••••••"
                      className="w-full px-3.5 py-2.5 pr-10 rounded-xl bg-[#16161a] border border-zinc-800 text-sm text-white font-mono focus:outline-none focus:border-amber-500"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((v) => !v)}
                      className="absolute inset-y-0 right-3 flex items-center text-zinc-500 hover:text-white cursor-pointer"
                    >
                      {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                  {errors.password && (
                    <p className="text-[11px] text-rose-400 flex items-center gap-1">
                      <AlertCircle className="w-3 h-3" /> {errors.password}
                    </p>
                  )}
                </div>

                {/* Confirm Password */}
                <div className="space-y-1.5">
                  <label className="text-xs font-bold text-zinc-300 flex items-center gap-1.5">
                    <Lock className="w-3.5 h-3.5 text-amber-400" />
                    تأكيد كلمة المرور <span className="text-rose-400">*</span>
                  </label>
                  <div className="relative">
                    <input
                      type={showConfirmPassword ? 'text' : 'password'}
                      dir="ltr"
                      value={formData.confirmPassword}
                      onChange={(e) => setFormData((p) => ({ ...p, confirmPassword: e.target.value }))}
                      placeholder="••••••••"
                      className="w-full px-3.5 py-2.5 pr-10 rounded-xl bg-[#16161a] border border-zinc-800 text-sm text-white font-mono focus:outline-none focus:border-amber-500"
                    />
                    <button
                      type="button"
                      onClick={() => setShowConfirmPassword((v) => !v)}
                      className="absolute inset-y-0 right-3 flex items-center text-zinc-500 hover:text-white cursor-pointer"
                    >
                      {showConfirmPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                  {errors.confirmPassword && (
                    <p className="text-[11px] text-rose-400 flex items-center gap-1">
                      <AlertCircle className="w-3 h-3" /> {errors.confirmPassword}
                    </p>
                  )}
                </div>
              </div>

              {/* Roles Multi-Select Clickable Cards */}
              <div className="space-y-2 pt-2">
                <label className="text-xs font-bold text-zinc-300 block">
                  الأدوار الوظيفية <span className="text-rose-400">*</span>
                </label>
                {rolesLoading ? (
                  <div className="p-3 rounded-xl bg-[#16161a] border border-zinc-800 text-xs text-zinc-400 flex items-center gap-2">
                    <Loader2 className="w-4 h-4 animate-spin text-amber-400" />
                    <span>جاري تحميل قائمة الأدوار...</span>
                  </div>
                ) : (
                  <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-2.5">
                    {availableRoles.map((roleObj) => {
                      const isSelected = formData.roleIds.includes(Number(roleObj.id));
                      const info = getEmployeeRoleInfo(roleObj);
                      return (
                        <button
                          key={roleObj.id}
                          type="button"
                          onClick={() => toggleRoleId(roleObj)}
                          className={`p-3 rounded-xl border text-right transition-all cursor-pointer flex items-center justify-between gap-2 ${
                            isSelected
                              ? 'bg-amber-500/10 border-amber-500 text-amber-300'
                              : 'bg-[#16161a] border-zinc-800 text-zinc-400 hover:text-white hover:border-zinc-700'
                          }`}
                        >
                          <span className="text-xs font-bold truncate">{info?.name || roleObj.name}</span>
                          <span
                            className={`w-4 h-4 rounded-md flex items-center justify-center shrink-0 border ${
                              isSelected
                                ? 'bg-amber-500 border-amber-400 text-zinc-950'
                                : 'border-zinc-700 bg-zinc-900'
                            }`}
                          >
                            {isSelected && <Check className="w-3 h-3 stroke-[3]" />}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                )}
                {errors.roleIds && (
                  <p className="text-[11px] text-rose-400 flex items-center gap-1">
                    <AlertCircle className="w-3 h-3" /> {errors.roleIds}
                  </p>
                )}
              </div>
            </div>

            {/* Card 2: Employee Profile Accordion */}
            <div
              className={`rounded-2xl bg-[#121215] border transition-colors overflow-hidden ${
                formData.hasEmployeeProfile ? 'border-amber-500/50' : 'border-zinc-800'
              }`}
            >
              <div className="flex items-center justify-between px-5 py-3.5">
                <div className="flex items-center gap-3">
                  <div className="w-9 h-9 rounded-xl bg-amber-500/10 border border-amber-500/20 flex items-center justify-center text-amber-400">
                    <Briefcase className="w-4 h-4" />
                  </div>
                  <div>
                    <span className="text-sm font-bold text-white flex items-center gap-2">
                      ملف التوظيف والراتب
                      <ChevronDown
                        className={`w-4 h-4 text-zinc-500 transition-transform ${
                          formData.hasEmployeeProfile ? 'rotate-180 text-amber-400' : ''
                        }`}
                      />
                    </span>
                    <span className="text-xs text-zinc-400">
                      فعّله إذا كان العضو يتقاضى راتباً شهرياً ثابتاً
                    </span>
                  </div>
                </div>
                <ToggleSwitch
                  checked={formData.hasEmployeeProfile}
                  onChange={(val) => setFormData((p) => ({ ...p, hasEmployeeProfile: val }))}
                />
              </div>

              {formData.hasEmployeeProfile && (
                <div className="px-5 pb-5 pt-3 border-t border-zinc-800/80 space-y-2 bg-[#16161a]/60">
                  <label className="text-xs font-bold text-zinc-300 flex items-center gap-1.5">
                    <DollarSign className="w-3.5 h-3.5 text-amber-400" />
                    الراتب الأساسي (ج.م) <span className="text-rose-400">*</span>
                  </label>
                  <input
                    type="number"
                    min="0"
                    step="100"
                    value={formData.salary}
                    onChange={(e) => setFormData((p) => ({ ...p, salary: e.target.value }))}
                    placeholder="6000"
                    className="w-full sm:max-w-xs px-3.5 py-2.5 rounded-xl bg-[#09090b] border border-zinc-800 text-sm text-white font-mono focus:outline-none focus:border-amber-500"
                  />
                  {errors.salary && (
                    <p className="text-[11px] text-rose-400 flex items-center gap-1">
                      <AlertCircle className="w-3 h-3" /> {errors.salary}
                    </p>
                  )}
                </div>
              )}
            </div>

            {/* Card 3: Trainer Profile Accordion */}
            <div
              className={`rounded-2xl bg-[#121215] border transition-colors overflow-hidden ${
                errors.trainerProfile
                  ? 'border-rose-500/60'
                  : formData.hasTrainerProfile
                    ? 'border-amber-500/50'
                    : 'border-zinc-800'
              }`}
            >
              <div className="flex items-center justify-between px-5 py-3.5">
                <div className="flex items-center gap-3">
                  <div className="w-9 h-9 rounded-xl bg-emerald-500/10 border border-emerald-500/20 flex items-center justify-center text-emerald-400">
                    <Dumbbell className="w-4 h-4" />
                  </div>
                  <div>
                    <span className="text-sm font-bold text-white flex items-center gap-2 flex-wrap">
                      ملف التدريب
                      {isTrainerRoleSelected && (
                        <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-500/10 text-amber-400 border border-amber-500/20">
                          مطلوب لدور المدرب
                        </span>
                      )}
                      <ChevronDown
                        className={`w-4 h-4 text-zinc-500 transition-transform ${
                          formData.hasTrainerProfile ? 'rotate-180 text-amber-400' : ''
                        }`}
                      />
                    </span>
                    <span className="text-xs text-zinc-400">
                      تحديد سنوات الخبرة وحالة الإتاحة لحجز الاشتراكات الخاصة
                    </span>
                  </div>
                </div>
                <ToggleSwitch
                  checked={formData.hasTrainerProfile}
                  onChange={(val) => {
                    setFormData((p) => ({ ...p, hasTrainerProfile: val }));
                    if (errors.trainerProfile) {
                      setErrors((p) => ({ ...p, trainerProfile: null }));
                    }
                  }}
                />
              </div>

              {errors.trainerProfile && (
                <div className="px-5 pb-3 text-xs text-rose-400 flex items-center gap-1.5 font-semibold">
                  <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                  <span>{errors.trainerProfile}</span>
                </div>
              )}

              {formData.hasTrainerProfile && (
                <div className="px-5 pb-5 pt-3 border-t border-zinc-800/80 grid grid-cols-1 sm:grid-cols-2 gap-4 bg-[#16161a]/60">
                  <div className="space-y-1.5">
                    <label className="text-xs font-bold text-zinc-300 flex items-center gap-1.5">
                      <Clock className="w-3.5 h-3.5 text-amber-400" />
                      سنوات الخبرة <span className="text-rose-400">*</span>
                    </label>
                    <input
                      type="number"
                      min="0"
                      value={formData.yearsOfExperience}
                      onChange={(e) => setFormData((p) => ({ ...p, yearsOfExperience: e.target.value }))}
                      placeholder="4"
                      className="w-full px-3.5 py-2.5 rounded-xl bg-[#09090b] border border-zinc-800 text-sm text-white font-mono focus:outline-none focus:border-amber-500"
                    />
                    {errors.yearsOfExperience && (
                      <p className="text-[11px] text-rose-400 flex items-center gap-1">
                        <AlertCircle className="w-3 h-3" /> {errors.yearsOfExperience}
                      </p>
                    )}
                  </div>

                  <div className="flex items-center justify-between p-3.5 rounded-xl bg-[#09090b] border border-zinc-800 self-end">
                    <div>
                      <span className="text-xs font-bold text-white block">متاح للحجز</span>
                      <span className="text-[11px] text-zinc-400">يستقبل متدربين جدد</span>
                    </div>
                    <ToggleSwitch
                      checked={formData.isAvailable}
                      onChange={(val) => setFormData((p) => ({ ...p, isAvailable: val }))}
                    />
                  </div>
                </div>
              )}
            </div>

            {/* Footer */}
            <div className="flex items-center justify-end gap-3 pt-3 border-t border-zinc-800">
              <button
                type="button"
                onClick={onClose}
                disabled={submitting}
                className="px-5 py-2.5 rounded-xl bg-[#16161a] hover:bg-zinc-800 text-zinc-300 text-xs font-bold border border-zinc-800 cursor-pointer"
              >
                إلغاء
              </button>
              <button
                type="submit"
                disabled={submitting}
                className="px-6 py-2.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-zinc-950 text-xs font-bold flex items-center gap-2 cursor-pointer disabled:opacity-50 transition-colors"
              >
                {submitting ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    <span>جاري الحفظ...</span>
                  </>
                ) : (
                  <>
                    <CheckCircle2 className="w-4 h-4" />
                    <span>حفظ وإضافة العضو</span>
                  </>
                )}
              </button>
            </div>
          </form>
    </div>
  );

  if (isFullPage) {
    return formContent;
  }

  return (
    <AnimatePresence>
      <div
        dir="rtl"
        className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-6 bg-black/85 backdrop-blur-md overflow-y-auto font-cairo"
      >
        <motion.div
          initial={{ opacity: 0, scale: 0.96, y: 12 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={{ opacity: 0, scale: 0.96, y: 12 }}
          transition={{ duration: 0.2 }}
          className="w-full max-w-4xl"
        >
          {formContent}
        </motion.div>
      </div>
    </AnimatePresence>
  );
};

export default AddStaffModal;
