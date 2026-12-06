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
} from 'lucide-react';
import { usersService } from '../../services/usersService';
import { rolesService } from '../../services/rolesService';
import { getEmployeeRoleInfo } from '../../services/employeesService';
import { translateServerErrorMessage } from '../../services/apiClient';
import { useToast } from '../../context/ToastContext';
import useDebounce from '../../hooks/useDebounce';
import ToggleSwitch from '../common/ToggleSwitch';

export const AddStaffModal = ({ isOpen, onClose, onSuccess }) => {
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
  const [emailStatus, setEmailStatus] = useState('idle'); // 'idle' | 'checking' | 'available' | 'taken'
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [errors, setErrors] = useState({});

  const debouncedEmail = useDebounce(formData.email, 450);

  // Load dynamic roles from GET /roles/list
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

  // Real-time email availability check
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

  // Detect if "Trainer" role is selected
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
    const isTrainer = String(roleObj.name || '').toLowerCase().includes('trainer') ||
      String(roleObj.name || '').toLowerCase().includes('coach');

    setFormData((prev) => {
      const exists = prev.roleIds.includes(idNum);
      const nextRoles = exists
        ? prev.roleIds.filter((id) => id !== idNum)
        : [...prev.roleIds, idNum];

      // Auto-enable Trainer Profile card when Trainer role is selected
      const shouldAutoEnableTrainer = !exists && isTrainer;

      return {
        ...prev,
        roleIds: nextRoles,
        hasTrainerProfile: shouldAutoEnableTrainer ? true : prev.hasTrainerProfile,
      };
    });

    if (errors.roleIds || errors.trainerProfile) {
      setErrors((prev) => ({ ...prev, roleIds: null, trainerProfile: null }));
    }
  };

  const validate = () => {
    const errs = {};
    if (!formData.name.trim() || formData.name.trim().length < 3) {
      errs.name = 'يرجى إدخال الاسم بالكامل (3 أحرف على الأقل)';
    }

    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!formData.email.trim() || !emailRegex.test(formData.email.trim())) {
      errs.email = 'يرجى إدخال بريد إلكتروني صحيح';
    } else if (emailStatus === 'taken') {
      errs.email = 'هذا البريد الإلكتروني مسجل بالفعل';
    }

    if (!formData.phoneNumber.trim() || formData.phoneNumber.trim().length < 10) {
      errs.phoneNumber = 'يرجى إدخال رقم هاتف صحيح (10 أرقام على الأقل)';
    }

    if (!formData.password || formData.password.length < 8) {
      errs.password = 'كلمة المرور يجب أن لا تقل عن 8 أحرف/أرقام';
    }

    if (formData.confirmPassword !== formData.password) {
      errs.confirmPassword = 'كلمتا المرور غير متطابقتين';
    }

    if (!formData.roleIds || formData.roleIds.length === 0) {
      errs.roleIds = 'يرجى اختيار دور واحد على الأقل';
    }

    if (formData.hasEmployeeProfile) {
      if (formData.salary === '' || Number(formData.salary) < 0) {
        errs.salary = 'يرجى إدخال راتب صحيح (0 أو أكثر)';
      }
    }

    if (isTrainerRoleSelected && !formData.hasTrainerProfile) {
      errs.trainerProfile = 'يجب تفعيل كارت ملف التدريب عند اختيار دور Trainer';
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
        'تم إضافة عضو الفريق بنجاح',
        `تم إنشاء حساب "${payload.name}" وربط الصلاحيات والملفات المحددة.`
      );

      if (onSuccess) onSuccess(res);
      onClose();
    } catch (err) {
      console.error('Create staff user error:', err);
      const data = err.response?.data;
      let msg = 'تعذر إنشاء حساب عضو الفريق.';
      if (Array.isArray(data?.errors)) {
        msg = data.errors.map((e) => translateServerErrorMessage(e.description || e)).join(' • ');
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

  return (
    <AnimatePresence>
      <div
        dir="rtl"
        className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-5 bg-black/85 backdrop-blur-md overflow-y-auto font-cairo"
      >
        <motion.div
          initial={{ opacity: 0, scale: 0.95, y: 15 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={{ opacity: 0, scale: 0.95, y: 15 }}
          transition={{ duration: 0.2 }}
          className="relative w-full max-w-2xl bg-[#0c0c0e] border border-white/10 rounded-3xl shadow-2xl overflow-hidden flex flex-col my-auto max-h-[92vh]"
        >
          <div className="absolute top-0 right-0 left-0 h-1 bg-gradient-to-r from-amber-500/0 via-amber-400 to-amber-500/0" />

          {/* Header */}
          <div className="flex items-center justify-between px-6 py-4 border-b border-white/10 bg-[#141417]/70 shrink-0">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-2xl bg-amber-500/10 border border-amber-500/20 flex items-center justify-center text-amber-400">
                <UserPlus className="w-5 h-5" />
              </div>
              <div>
                <h3 className="text-base font-black text-white">إضافة عضو فريق عمل جديد</h3>
                <p className="text-xs text-zinc-400">إنشاء موحد (حساب أساسي + أدوار + صفات تشغيلية اختيارية)</p>
              </div>
            </div>
            <button
              type="button"
              onClick={onClose}
              className="p-2 rounded-xl text-zinc-400 hover:text-white hover:bg-white/5 transition-colors cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          {/* Body */}
          <form onSubmit={handleSubmit} className="p-6 overflow-y-auto gold-scrollbar space-y-5">
            {/* Section 1: Identity & Roles */}
            <div className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                {/* Name */}
                <div className="space-y-1">
                  <label className="text-xs font-bold text-zinc-300 flex items-center gap-1.5">
                    <User className="w-3.5 h-3.5 text-amber-400" />
                    الاسم بالكامل <span className="text-rose-400">*</span>
                  </label>
                  <input
                    type="text"
                    value={formData.name}
                    onChange={(e) => setFormData((p) => ({ ...p, name: e.target.value }))}
                    placeholder="مثال: أحمد محمود"
                    className="w-full px-3.5 py-2.5 rounded-xl bg-[#141417] border border-white/10 text-sm text-white focus:outline-none focus:border-amber-400"
                  />
                  {errors.name && (
                    <p className="text-[11px] text-rose-400 flex items-center gap-1">
                      <AlertCircle className="w-3 h-3" /> {errors.name}
                    </p>
                  )}
                </div>

                {/* Phone */}
                <div className="space-y-1">
                  <label className="text-xs font-bold text-zinc-300 flex items-center gap-1.5">
                    <Phone className="w-3.5 h-3.5 text-amber-400" />
                    رقم الهاتف <span className="text-rose-400">*</span>
                  </label>
                  <input
                    type="tel"
                    dir="ltr"
                    value={formData.phoneNumber}
                    onChange={(e) => setFormData((p) => ({ ...p, phoneNumber: e.target.value }))}
                    placeholder="01012345678"
                    className="w-full px-3.5 py-2.5 rounded-xl bg-[#141417] border border-white/10 text-sm text-white font-mono focus:outline-none focus:border-amber-400"
                  />
                  {errors.phoneNumber && (
                    <p className="text-[11px] text-rose-400 flex items-center gap-1">
                      <AlertCircle className="w-3 h-3" /> {errors.phoneNumber}
                    </p>
                  )}
                </div>
              </div>

              {/* Email with live availability check */}
              <div className="space-y-1">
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
                      <CheckCircle2 className="w-3 h-3" /> متاح للتسجيل
                    </span>
                  )}
                  {emailStatus === 'taken' && (
                    <span className="text-[11px] text-rose-400 flex items-center gap-1">
                      <AlertCircle className="w-3 h-3" /> مسجل مسبقاً
                    </span>
                  )}
                </label>
                <input
                  type="email"
                  dir="ltr"
                  value={formData.email}
                  onChange={(e) => setFormData((p) => ({ ...p, email: e.target.value }))}
                  placeholder="staff@gymify.com"
                  className="w-full px-3.5 py-2.5 rounded-xl bg-[#141417] border border-white/10 text-sm text-white font-mono focus:outline-none focus:border-amber-400"
                />
                {errors.email && (
                  <p className="text-[11px] text-rose-400 flex items-center gap-1">
                    <AlertCircle className="w-3 h-3" /> {errors.email}
                  </p>
                )}
              </div>

              {/* Passwords */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div className="space-y-1">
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
                      className="w-full px-3.5 py-2.5 pr-10 rounded-xl bg-[#141417] border border-white/10 text-sm text-white font-mono focus:outline-none focus:border-amber-400"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((v) => !v)}
                      className="absolute inset-y-0 right-2.5 flex items-center text-zinc-500 hover:text-white cursor-pointer"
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

                <div className="space-y-1">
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
                      className="w-full px-3.5 py-2.5 pr-10 rounded-xl bg-[#141417] border border-white/10 text-sm text-white font-mono focus:outline-none focus:border-amber-400"
                    />
                    <button
                      type="button"
                      onClick={() => setShowConfirmPassword((v) => !v)}
                      className="absolute inset-y-0 right-2.5 flex items-center text-zinc-500 hover:text-white cursor-pointer"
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

              {/* Dynamic Roles Multi-Select */}
              <div className="space-y-1.5">
                <label className="text-xs font-bold text-zinc-300 flex items-center gap-1.5">
                  <ShieldCheck className="w-3.5 h-3.5 text-amber-400" />
                  الأدوار والصلاحيات (`roleIds`) <span className="text-rose-400">*</span>
                </label>
                {rolesLoading ? (
                  <div className="px-4 py-2.5 rounded-xl bg-[#141417] border border-white/10 text-xs text-zinc-400 flex items-center gap-2">
                    <Loader2 className="w-3.5 h-3.5 animate-spin text-amber-400" />
                    <span>جاري تحميل الأدوار...</span>
                  </div>
                ) : (
                  <div className="flex flex-wrap gap-2 p-3 rounded-xl bg-[#141417] border border-white/10">
                    {availableRoles.map((roleObj) => {
                      const isSelected = formData.roleIds.includes(Number(roleObj.id));
                      const info = getEmployeeRoleInfo(roleObj);
                      return (
                        <button
                          key={roleObj.id}
                          type="button"
                          onClick={() => toggleRoleId(roleObj)}
                          className={`px-3 py-1.5 rounded-lg text-xs font-bold border transition-all cursor-pointer ${
                            isSelected
                              ? 'bg-amber-500/20 text-amber-300 border-amber-400 shadow-sm'
                              : 'bg-zinc-900/80 text-zinc-400 border-zinc-800 hover:text-white hover:border-zinc-700'
                          }`}
                        >
                          {info?.name || roleObj.name}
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

              {/* Account Active Toggle */}
              <div className="flex items-center justify-between p-3 rounded-xl bg-[#141417] border border-white/10">
                <div>
                  <span className="text-xs font-bold text-white block">تفعيل الحساب للدخول للنظام</span>
                  <span className="text-[11px] text-zinc-400">يمكن للعضو تسجيل الدخول فور الإنشاء</span>
                </div>
                <ToggleSwitch
                  checked={formData.isActive}
                  onChange={(val) => setFormData((p) => ({ ...p, isActive: val }))}
                />
              </div>
            </div>

            {/* Section 2: Expandable Accordion Cards */}
            <div className="space-y-3 pt-2 border-t border-white/10">
              <p className="text-xs font-black text-amber-400 uppercase tracking-wider">
                الصفات التشغيلية المرفقة (اختياري حسب الدور)
              </p>

              {/* Card 1: Employee Profile */}
              <div className="rounded-2xl bg-[#141417] border border-white/10 overflow-hidden">
                <div className="flex items-center justify-between px-4 py-3">
                  <div className="flex items-center gap-2.5">
                    <div className="w-8 h-8 rounded-xl bg-amber-500/10 border border-amber-500/20 flex items-center justify-center text-amber-400">
                      <Briefcase className="w-4 h-4" />
                    </div>
                    <div>
                      <span className="text-xs font-bold text-white flex items-center gap-2">
                        ملف التوظيف والراتب (Employee Profile)
                        <ChevronDown className={`w-3.5 h-3.5 text-zinc-500 transition-transform ${formData.hasEmployeeProfile ? 'rotate-180 text-amber-400' : ''}`} />
                      </span>
                      <span className="text-[11px] text-zinc-400">فعّله إذا كان العضو يتقاضى راتباً شهرياً ثابتاً</span>
                    </div>
                  </div>
                  <ToggleSwitch
                    checked={formData.hasEmployeeProfile}
                    onChange={(val) => setFormData((p) => ({ ...p, hasEmployeeProfile: val }))}
                  />
                </div>

                {formData.hasEmployeeProfile && (
                  <div className="px-4 pb-4 pt-2 border-t border-white/5 space-y-2">
                    <label className="text-xs font-bold text-zinc-300 flex items-center gap-1.5">
                      <DollarSign className="w-3.5 h-3.5 text-amber-400" />
                      الراتب الشهري (ج.م) <span className="text-rose-400">*</span>
                    </label>
                    <input
                      type="number"
                      min="0"
                      step="100"
                      value={formData.salary}
                      onChange={(e) => setFormData((p) => ({ ...p, salary: e.target.value }))}
                      placeholder="6000"
                      className="w-full px-3.5 py-2.5 rounded-xl bg-black/50 border border-white/10 text-sm text-white font-mono focus:outline-none focus:border-amber-400"
                    />
                    {errors.salary && (
                      <p className="text-[11px] text-rose-400 flex items-center gap-1">
                        <AlertCircle className="w-3 h-3" /> {errors.salary}
                      </p>
                    )}
                  </div>
                )}
              </div>

              {/* Card 2: Trainer Profile */}
              <div className={`rounded-2xl bg-[#141417] border overflow-hidden ${
                errors.trainerProfile ? 'border-rose-500/60' : 'border-white/10'
              }`}>
                <div className="flex items-center justify-between px-4 py-3">
                  <div className="flex items-center gap-2.5">
                    <div className="w-8 h-8 rounded-xl bg-sky-500/10 border border-sky-500/20 flex items-center justify-center text-sky-400">
                      <Dumbbell className="w-4 h-4" />
                    </div>
                    <div>
                      <span className="text-xs font-bold text-white flex items-center gap-2 flex-wrap">
                        ملف التدريب (Trainer Profile)
                        {isTrainerRoleSelected && (
                          <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-500/15 text-amber-300 border border-amber-500/30">
                            مطلوب للرول المختارة
                          </span>
                        )}
                      </span>
                      <span className="text-[11px] text-zinc-400">سنوات الخبرة وإتاحة الحجز للاشتراكات الخاصة</span>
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
                  <div className="px-4 pb-3 text-[11px] text-rose-400 flex items-center gap-1 font-semibold">
                    <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                    <span>{errors.trainerProfile}</span>
                  </div>
                )}

                {formData.hasTrainerProfile && (
                  <div className="px-4 pb-4 pt-2 border-t border-white/5 grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div className="space-y-1">
                      <label className="text-xs font-bold text-zinc-300 flex items-center gap-1.5">
                        <Clock className="w-3.5 h-3.5 text-sky-400" />
                        سنوات الخبرة <span className="text-rose-400">*</span>
                      </label>
                      <input
                        type="number"
                        min="0"
                        value={formData.yearsOfExperience}
                        onChange={(e) => setFormData((p) => ({ ...p, yearsOfExperience: e.target.value }))}
                        placeholder="4"
                        className="w-full px-3.5 py-2.5 rounded-xl bg-black/50 border border-white/10 text-sm text-white font-mono focus:outline-none focus:border-amber-400"
                      />
                      {errors.yearsOfExperience && (
                        <p className="text-[11px] text-rose-400 flex items-center gap-1">
                          <AlertCircle className="w-3 h-3" /> {errors.yearsOfExperience}
                        </p>
                      )}
                    </div>

                    <div className="flex items-center justify-between p-3 rounded-xl bg-black/40 border border-white/10 self-end">
                      <div>
                        <span className="text-xs font-bold text-white block">متاح للحجز</span>
                        <span className="text-[10px] text-zinc-400">يستقبل متدربين جدد</span>
                      </div>
                      <ToggleSwitch
                        checked={formData.isAvailable}
                        onChange={(val) => setFormData((p) => ({ ...p, isAvailable: val }))}
                      />
                    </div>
                  </div>
                )}
              </div>
            </div>

            {/* Footer Actions */}
            <div className="flex items-center justify-end gap-2.5 pt-3 border-t border-white/10">
              <button
                type="button"
                onClick={onClose}
                disabled={submitting}
                className="px-4 py-2.5 rounded-xl bg-zinc-900 hover:bg-zinc-800 text-zinc-300 text-xs font-bold border border-zinc-800 cursor-pointer"
              >
                إلغاء
              </button>
              <button
                type="submit"
                disabled={submitting}
                className="px-6 py-2.5 rounded-xl bg-gradient-to-r from-amber-500 to-yellow-400 hover:from-amber-400 hover:to-yellow-300 text-black text-xs font-black shadow-gold-glow flex items-center gap-2 cursor-pointer disabled:opacity-50"
              >
                {submitting ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    <span>جاري الإنشاء...</span>
                  </>
                ) : (
                  <>
                    <CheckCircle2 className="w-4 h-4" />
                    <span>إنشاء عضو الفريق</span>
                  </>
                )}
              </button>
            </div>
          </form>
        </motion.div>
      </div>
    </AnimatePresence>
  );
};

export default AddStaffModal;
