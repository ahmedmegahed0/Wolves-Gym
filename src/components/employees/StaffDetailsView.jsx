import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  X,
  ShieldCheck,
  Briefcase,
  Dumbbell,
  DollarSign,
  Clock,
  Plus,
  Loader2,
  CheckCircle2,
  Mail,
  Phone,
  Save,
  Check,
  ArrowRight,
} from 'lucide-react';
import { usersService } from '../../services/usersService';
import { rolesService } from '../../services/rolesService';
import { updateEmployee, getEmployeeRoleInfo } from '../../services/employeesService';
import { trainersService } from '../../services/trainersService';
import { translateServerErrorMessage } from '../../services/apiClient';
import { hasCapability } from '../../utils/rolePermissions';
import { useToast } from '../../context/ToastContext';
import { useAuth } from '../../context/AuthContext';
import ToggleSwitch from '../common/ToggleSwitch';

export const StaffDetailsView = ({ isOpen = true, isFullPage = false, staff, onClose, onUpdated }) => {
  const { success: toastSuccess, error: toastError } = useToast();
  const { user } = useAuth();
  const canReadUserDetails = hasCapability(user, 'staffDirectory');
  const canReadRoles = hasCapability(user, 'rolesManagement');
  const canEditUserRoles = hasCapability(user, 'rolesManagement');

  const [details, setDetails] = useState(staff || null);
  const [availableRoles, setAvailableRoles] = useState([]);
  const [selectedRoleIds, setSelectedRoleIds] = useState([]);
  const [savingRoles, setSavingRoles] = useState(false);

  const [salaryInput, setSalaryInput] = useState('');
  const [savingEmp, setSavingEmp] = useState(false);

  const [expInput, setExpInput] = useState('');
  const [isAvailableInput, setIsAvailableInput] = useState(true);
  const [savingTrainer, setSavingTrainer] = useState(false);

  const [attachMenuOpen, setAttachMenuOpen] = useState(false);
  const [attachingType, setAttachingType] = useState(null); // null | 'employee' | 'trainer'
  const [newSalary, setNewSalary] = useState('');
  const [newExp, setNewExp] = useState('');
  const [newAvailable, setNewAvailable] = useState(true);
  const [attaching, setAttaching] = useState(false);

  useEffect(() => {
    if (!isOpen || !staff) return;
    setDetails(staff);
    setSelectedRoleIds(
      Array.isArray(staff.roles)
        ? staff.roles.map((r) => Number(r?.id ?? r)).filter((n) => !isNaN(n))
        : []
    );
    setSalaryInput(staff.employeeProfile?.salary ?? '');
    setExpInput(staff.trainerProfile?.yearsOfExperience ?? '');
    setIsAvailableInput(staff.trainerProfile?.isAvailable ?? true);
    setAttachingType(null);
    setAttachMenuOpen(false);

    const controller = new AbortController();
    Promise.allSettled([
      canReadUserDetails ? usersService.getStaffUserById(staff.id, { signal: controller.signal }) : Promise.resolve(null),
      canReadRoles ? rolesService.getRolesList({}, { signal: controller.signal }) : Promise.resolve(null),
    ]).then(([staffRes, rolesRes]) => {
      if (staffRes.status === 'fulfilled' && staffRes.value) {
        const fresh = staffRes.value;
        setDetails(fresh);
        setSelectedRoleIds(
          Array.isArray(fresh.roles)
            ? fresh.roles.map((r) => Number(r?.id ?? r)).filter((n) => !isNaN(n))
            : []
        );
        setSalaryInput(fresh.employeeProfile?.salary ?? '');
        setExpInput(fresh.trainerProfile?.yearsOfExperience ?? '');
        setIsAvailableInput(fresh.trainerProfile?.isAvailable ?? true);
      }
      if (rolesRes.status === 'fulfilled' && Array.isArray(rolesRes.value)) {
        setAvailableRoles(rolesRes.value);
      }
    });

    return () => controller.abort();
  }, [isOpen, staff, canReadUserDetails, canReadRoles]);

  if (!isOpen || !details) return null;

  const hasEmployee = Boolean(details.employeeProfile);
  const hasTrainer = Boolean(details.trainerProfile);

  const toggleRoleId = (id) => {
    const num = Number(id);
    setSelectedRoleIds((prev) =>
      prev.includes(num) ? prev.filter((x) => x !== num) : [...prev, num]
    );
  };

  const handleSaveRoles = async () => {
    if (selectedRoleIds.length === 0) {
      toastError('تنبيه', 'يرجى اختيار دور وظيفي واحد على الأقل.');
      return;
    }
    setSavingRoles(true);
    try {
      await usersService.updateUserRoles(details.id, selectedRoleIds);
      const updatedRoles = availableRoles.filter((r) =>
        selectedRoleIds.includes(Number(r.id))
      );
      const next = { ...details, roles: updatedRoles.length > 0 ? updatedRoles : details.roles };
      setDetails(next);
      toastSuccess('تم الحفظ', 'تم تحديث الأدوار والصلاحيات بنجاح.');
      if (onUpdated) onUpdated(next);
    } catch (err) {
      toastError('فشل حفظ الصلاحيات', err.friendlyMessage || 'تعذر تحديث صلاحيات العضو.');
    } finally {
      setSavingRoles(false);
    }
  };

  const handleUpdateEmployeeProfile = async () => {
    if (!details.employeeProfile?.id) return;
    setSavingEmp(true);
    try {
      await updateEmployee(details.employeeProfile.id, {
        salary: Number(salaryInput) || 0,
      });
      const next = {
        ...details,
        employeeProfile: { ...details.employeeProfile, salary: Number(salaryInput) || 0 },
      };
      setDetails(next);
      toastSuccess('تم التحديث', 'تم تحديث راتب الموظف بنجاح.');
      if (onUpdated) onUpdated(next);
    } catch (err) {
      toastError('فشل التحديث', err.friendlyMessage || 'تعذر تحديث بيانات الراتب.');
    } finally {
      setSavingEmp(false);
    }
  };

  const handleUpdateTrainerProfile = async () => {
    if (!details.trainerProfile?.id) return;
    setSavingTrainer(true);
    try {
      await trainersService.updateTrainer(details.trainerProfile.id, {
        yearsOfExperience: Number(expInput) || 0,
        isAvailable: Boolean(isAvailableInput),
      });
      const next = {
        ...details,
        trainerProfile: {
          ...details.trainerProfile,
          yearsOfExperience: Number(expInput) || 0,
          isAvailable: Boolean(isAvailableInput),
        },
      };
      setDetails(next);
      toastSuccess('تم التحديث', 'تم تحديث بيانات ملف التدريب بنجاح.');
      if (onUpdated) onUpdated(next);
    } catch (err) {
      toastError('فشل التحديث', err.friendlyMessage || 'تعذر تحديث بيانات المدرب.');
    } finally {
      setSavingTrainer(false);
    }
  };

  const handleAttachProfile = async (e) => {
    e.preventDefault();
    setAttaching(true);
    try {
      if (attachingType === 'employee') {
        const res = await usersService.attachEmployeeProfile(details.id, {
          salary: Number(newSalary) || 0,
        });
        const nextEmp = {
          id: res?.employeeId,
          salary: Number(newSalary) || 0,
          createdAt: new Date().toISOString(),
        };
        const next = { ...details, employeeProfile: nextEmp };
        setDetails(next);
        setSalaryInput(nextEmp.salary);
        toastSuccess('تم التفعيل', 'تم تفعيل العضو كموظف براتب بنجاح.');
        if (onUpdated) onUpdated(next);
      } else if (attachingType === 'trainer') {
        const res = await usersService.attachTrainerProfile(details.id, {
          yearsOfExperience: Number(newExp) || 0,
          isAvailable: Boolean(newAvailable),
        });
        const nextTrainer = {
          id: res?.trainerId,
          yearsOfExperience: Number(newExp) || 0,
          isAvailable: Boolean(newAvailable),
          createdAt: new Date().toISOString(),
        };
        const next = { ...details, trainerProfile: nextTrainer };
        setDetails(next);
        setExpInput(nextTrainer.yearsOfExperience);
        setIsAvailableInput(nextTrainer.isAvailable);
        toastSuccess('تم التفعيل', 'تم تفعيل العضو كمدرب بنجاح.');
        if (onUpdated) onUpdated(next);
      }
      setAttachingType(null);
      setAttachMenuOpen(false);
    } catch (err) {
      const msg =
        err.friendlyMessage ||
        translateServerErrorMessage(err.response?.data?.detail || '') ||
        'تعذر تفعيل الصفة التشغيلية.';
      toastError('فشل التفعيل', msg);
    } finally {
      setAttaching(false);
    }
  };

  const detailsContent = (
    <div dir="rtl" className={isFullPage ? 'space-y-6 font-cairo' : 'relative w-full max-w-4xl bg-[#09090b] border border-zinc-800 rounded-2xl shadow-2xl overflow-hidden flex flex-col my-auto max-h-[92vh]'}>
      {isFullPage && (
        <div className="rounded-2xl bg-[#121215] border border-zinc-800 px-5 py-3.5 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-xl bg-[#16161a] hover:bg-zinc-800 text-zinc-200 border border-zinc-800 text-xs font-bold flex items-center gap-2 transition-colors cursor-pointer"
            >
              <ArrowRight className="w-4 h-4 text-amber-400" />
              <span>رجوع لدليل الفريق</span>
            </button>
            <div className="h-5 w-px bg-zinc-800 hidden sm:block" />
            <div className="hidden sm:flex items-center gap-2 text-xs text-zinc-400">
              <span>فريق العمل والصلاحيات</span>
              <span>/</span>
              <span className="text-amber-400 font-bold">{details.name}</span>
            </div>
          </div>
        </div>
      )}

      <div className={isFullPage ? 'rounded-2xl bg-[#09090b] border border-zinc-800 overflow-hidden' : ''}>
        <div className="h-1 w-full bg-gradient-to-r from-amber-500/0 via-amber-400 to-amber-500/0" />

        {/* Member Header Card */}
        <div className="px-6 py-5 bg-[#121215] border-b border-zinc-800 flex flex-col sm:flex-row sm:items-center justify-between gap-4 shrink-0">
            <div className="flex items-center gap-4">
              <div className="w-12 h-12 rounded-full bg-amber-500/15 border-2 border-amber-500/40 flex items-center justify-center text-amber-400 font-black text-lg shrink-0">
                {details.name ? details.name.charAt(0).toUpperCase() : 'W'}
              </div>
              <div>
                <div className="flex items-center gap-2.5 flex-wrap">
                  <h3 className="text-base font-black text-white">{details.name}</h3>
                  <span
                    className={`px-2.5 py-0.5 rounded-full text-[11px] font-bold border ${
                      details.isActive
                        ? 'bg-emerald-500/10 text-emerald-400 border-emerald-500/20'
                        : 'bg-rose-500/10 text-rose-400 border-rose-500/20'
                    }`}
                  >
                    {details.isActive ? 'حساب نشط' : 'حساب معطل'}
                  </span>
                </div>
                <div className="flex flex-wrap items-center gap-4 text-xs text-zinc-400 mt-1">
                  <span className="flex items-center gap-1.5 font-mono" dir="ltr">
                    <Mail className="w-3.5 h-3.5 text-amber-400" />
                    {details.email}
                  </span>
                  {details.phoneNumber && (
                    <span className="flex items-center gap-1.5 font-mono" dir="ltr">
                      <Phone className="w-3.5 h-3.5 text-amber-400" />
                      {details.phoneNumber}
                    </span>
                  )}
                </div>
              </div>
            </div>

            <div className="flex items-center gap-2.5 self-end sm:self-center">
              {(!hasEmployee || !hasTrainer) && (
                <div className="relative">
                  <button
                    type="button"
                    onClick={() => setAttachMenuOpen((v) => !v)}
                    className="px-4 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 text-zinc-950 text-xs font-bold flex items-center gap-1.5 transition-colors cursor-pointer"
                  >
                    <Plus className="w-4 h-4" />
                    <span>إضافة صفة تشغيلية</span>
                  </button>

                  {attachMenuOpen && (
                    <div className="absolute left-0 mt-2 w-56 rounded-2xl bg-[#16161a] border border-zinc-800 shadow-2xl z-30 p-1.5 space-y-1">
                      {!hasEmployee && (
                        <button
                          type="button"
                          onClick={() => {
                            setAttachingType('employee');
                            setAttachMenuOpen(false);
                          }}
                          className="w-full text-right px-3.5 py-2.5 rounded-xl text-xs font-bold text-zinc-200 hover:bg-amber-500/10 hover:text-amber-400 flex items-center gap-2 cursor-pointer"
                        >
                          <Briefcase className="w-4 h-4 text-amber-400" />
                          <span>+ تفعيل كموظف براتب</span>
                        </button>
                      )}
                      {!hasTrainer && (
                        <button
                          type="button"
                          onClick={() => {
                            setAttachingType('trainer');
                            setAttachMenuOpen(false);
                          }}
                          className="w-full text-right px-3.5 py-2.5 rounded-xl text-xs font-bold text-zinc-200 hover:bg-emerald-500/10 hover:text-emerald-400 flex items-center gap-2 cursor-pointer"
                        >
                          <Dumbbell className="w-4 h-4 text-emerald-400" />
                          <span>+ تفعيل كمدرب</span>
                        </button>
                      )}
                    </div>
                  )}
                </div>
              )}

              {!isFullPage && (
                <button
                  type="button"
                  onClick={onClose}
                  className="p-2 rounded-xl text-zinc-400 hover:text-white hover:bg-zinc-800 transition-colors cursor-pointer"
                >
                  <X className="w-5 h-5" />
                </button>
              )}
            </div>
          </div>

          {/* Body Content */}
          <div className={isFullPage ? 'p-6 space-y-5' : 'p-6 overflow-y-auto gold-scrollbar space-y-5'}>
            {/* Inline Activation Bar when "+ إضافة صفة تشغيلية" is chosen */}
            {attachingType && (
              <form
                onSubmit={handleAttachProfile}
                className="p-4 rounded-2xl bg-[#16161a] border border-amber-500/30 flex flex-col sm:flex-row sm:items-end justify-between gap-4"
              >
                {attachingType === 'employee' ? (
                  <div className="flex-1 space-y-1.5">
                    <label className="text-xs font-bold text-amber-400 flex items-center gap-1.5">
                      <Briefcase className="w-3.5 h-3.5" />
                      تفعيل كموظف براتب — أدخل الراتب الشهري (ج.م)
                    </label>
                    <input
                      type="number"
                      min="0"
                      required
                      value={newSalary}
                      onChange={(e) => setNewSalary(e.target.value)}
                      placeholder="6000"
                      className="w-full sm:max-w-xs px-3.5 py-2 rounded-xl bg-[#09090b] border border-zinc-800 text-sm text-white font-mono focus:outline-none focus:border-amber-500"
                    />
                  </div>
                ) : (
                  <div className="flex-1 grid grid-cols-1 sm:grid-cols-2 gap-3 items-end">
                    <div className="space-y-1.5">
                      <label className="text-xs font-bold text-emerald-400 flex items-center gap-1.5">
                        <Dumbbell className="w-3.5 h-3.5" />
                        تفعيل كمدرب — سنوات الخبرة
                      </label>
                      <input
                        type="number"
                        min="0"
                        required
                        value={newExp}
                        onChange={(e) => setNewExp(e.target.value)}
                        placeholder="3"
                        className="w-full px-3.5 py-2 rounded-xl bg-[#09090b] border border-zinc-800 text-sm text-white font-mono focus:outline-none focus:border-amber-500"
                      />
                    </div>
                    <div className="flex items-center justify-between px-3.5 py-2 rounded-xl bg-[#09090b] border border-zinc-800">
                      <span className="text-xs font-bold text-zinc-300">متاح للحجز</span>
                      <ToggleSwitch checked={newAvailable} onChange={setNewAvailable} />
                    </div>
                  </div>
                )}

                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => setAttachingType(null)}
                    className="px-4 py-2 rounded-xl bg-zinc-900 text-zinc-300 text-xs font-bold border border-zinc-800 cursor-pointer"
                  >
                    إلغاء
                  </button>
                  <button
                    type="submit"
                    disabled={attaching}
                    className="px-5 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 text-zinc-950 text-xs font-bold flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                  >
                    {attaching ? <Loader2 className="w-4 h-4 animate-spin" /> : <CheckCircle2 className="w-4 h-4" />}
                    <span>تأكيد التفعيل</span>
                  </button>
                </div>
              </form>
            )}

            {/* Two-Column Split (No Horizontal Tabs) */}
            <div className={`grid grid-cols-1 ${canEditUserRoles ? 'lg:grid-cols-2' : ''} gap-6`}>
              {/* Right Column: Granted Roles & Permissions (only when permitted) */}
              {canEditUserRoles && (
                <div className="rounded-2xl bg-[#121215] border border-zinc-800 p-5 space-y-4 h-fit">
                <div className="flex items-center justify-between border-b border-zinc-800/80 pb-3">
                  <h4 className="text-sm font-black text-white flex items-center gap-2">
                    <ShieldCheck className="w-4 h-4 text-amber-400" />
                    <span>الأدوار والصلاحيات الممنوحة</span>
                  </h4>
                  <span className="text-xs text-zinc-400 font-bold">
                    {selectedRoleIds.length} مختارة
                  </span>
                </div>

                <div className="space-y-2">
                  {availableRoles.map((roleObj) => {
                    const isSelected = selectedRoleIds.includes(Number(roleObj.id));
                    const info = getEmployeeRoleInfo(roleObj);
                    return (
                      <label
                        key={roleObj.id}
                        onClick={() => toggleRoleId(roleObj.id)}
                        className={`flex items-center justify-between p-3 rounded-xl border cursor-pointer transition-all ${
                          isSelected
                            ? 'bg-amber-500/10 border-amber-500/50 text-white'
                            : 'bg-[#16161a] border-zinc-800 text-zinc-400 hover:border-zinc-700 hover:text-zinc-200'
                        }`}
                      >
                        <span className="text-xs font-bold">{info?.name || roleObj.name}</span>
                        <span
                          className={`w-5 h-5 rounded-md flex items-center justify-center border transition-colors ${
                            isSelected
                              ? 'bg-amber-500 border-amber-400 text-zinc-950'
                              : 'bg-[#09090b] border-zinc-700'
                          }`}
                        >
                          {isSelected && <Check className="w-3.5 h-3.5 stroke-[3]" />}
                        </span>
                      </label>
                    );
                  })}
                </div>

                <button
                  type="button"
                  onClick={handleSaveRoles}
                  disabled={savingRoles}
                  className="w-full py-2.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-zinc-950 text-xs font-bold flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50 transition-colors"
                >
                  {savingRoles ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
                  <span>حفظ الأدوار والصلاحيات</span>
                </button>
              </div>
              )}

              {/* Left Column: Active Operational Profiles Only */}
              <div className="space-y-4">
                <h4 className="text-sm font-black text-white flex items-center gap-2 px-1">
                  <Briefcase className="w-4 h-4 text-amber-400" />
                  <span>الملفات التشغيلية النشطة</span>
                </h4>

                {hasEmployee && (
                  <div className="rounded-2xl bg-[#121215] border border-amber-500/20 p-5 space-y-4">
                    <div className="flex items-center justify-between">
                      <span className="text-sm font-bold text-white flex items-center gap-2">
                        <Briefcase className="w-4 h-4 text-amber-400" />
                        <span>ملف الموظف والراتب</span>
                      </span>
                      <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-amber-500/10 text-amber-400 border border-amber-500/20">
                        موظف براتب
                      </span>
                    </div>

                    <div className="flex items-end gap-2.5">
                      <div className="flex-1 space-y-1.5">
                        <label className="text-xs text-zinc-400 flex items-center gap-1">
                          <DollarSign className="w-3.5 h-3.5 text-amber-400" />
                          الراتب الشهري (ج.م)
                        </label>
                        <input
                          type="number"
                          min="0"
                          value={salaryInput}
                          onChange={(e) => setSalaryInput(e.target.value)}
                          className="w-full px-3.5 py-2.5 rounded-xl bg-[#16161a] border border-zinc-800 text-sm text-white font-mono focus:outline-none focus:border-amber-500"
                        />
                      </div>
                      <button
                        type="button"
                        onClick={handleUpdateEmployeeProfile}
                        disabled={savingEmp}
                        className="px-5 py-2.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-zinc-950 text-xs font-bold transition-colors cursor-pointer disabled:opacity-50"
                      >
                        {savingEmp ? <Loader2 className="w-4 h-4 animate-spin" /> : 'حفظ الراتب'}
                      </button>
                    </div>
                  </div>
                )}

                {hasTrainer && (
                  <div className="rounded-2xl bg-[#121215] border border-emerald-500/20 p-5 space-y-4">
                    <div className="flex items-center justify-between">
                      <span className="text-sm font-bold text-white flex items-center gap-2">
                        <Dumbbell className="w-4 h-4 text-emerald-400" />
                        <span>ملف التدريب</span>
                      </span>
                      <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-emerald-500/10 text-emerald-400 border border-emerald-500/20">
                        مدرب معتمد
                      </span>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 items-end">
                      <div className="space-y-1.5">
                        <label className="text-xs text-zinc-400 flex items-center gap-1">
                          <Clock className="w-3.5 h-3.5 text-amber-400" />
                          سنوات الخبرة
                        </label>
                        <input
                          type="number"
                          min="0"
                          value={expInput}
                          onChange={(e) => setExpInput(e.target.value)}
                          className="w-full px-3.5 py-2.5 rounded-xl bg-[#16161a] border border-zinc-800 text-sm text-white font-mono focus:outline-none focus:border-amber-500"
                        />
                      </div>

                      <div className="flex items-center justify-between px-3.5 py-2.5 rounded-xl bg-[#16161a] border border-zinc-800">
                        <span className="text-xs font-bold text-zinc-300">متاح للحجز</span>
                        <ToggleSwitch checked={isAvailableInput} onChange={setIsAvailableInput} />
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={handleUpdateTrainerProfile}
                      disabled={savingTrainer}
                      className="w-full py-2.5 rounded-xl bg-[#16161a] hover:bg-amber-500 hover:text-zinc-950 text-amber-400 border border-amber-500/30 text-xs font-bold transition-colors cursor-pointer disabled:opacity-50"
                    >
                      {savingTrainer ? <Loader2 className="w-4 h-4 animate-spin mx-auto" /> : 'حفظ بيانات التدريب'}
                    </button>
                  </div>
                )}

                {!hasEmployee && !hasTrainer && (
                  <div className="rounded-2xl bg-[#121215] border border-purple-500/20 p-6 text-center space-y-2">
                    <div className="w-11 h-11 rounded-2xl bg-purple-500/10 border border-purple-500/20 text-purple-400 flex items-center justify-center mx-auto">
                      <ShieldCheck className="w-5 h-5" />
                    </div>
                    <p className="text-sm font-bold text-white">حساب إداري فقط</p>
                    <p className="text-xs text-zinc-400 leading-relaxed">
                      هذا الحساب مخصص للإدارة والصلاحيات فقط ولا يرتبط حالياً بملف راتب شهري أو ملف تدريب.
                    </p>
                  </div>
                )}
              </div>
            </div>
          </div>
      </div>
    </div>
  );

  if (isFullPage) {
    return detailsContent;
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
          {detailsContent}
        </motion.div>
      </div>
    </AnimatePresence>
  );
};

export default StaffDetailsView;
