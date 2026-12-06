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
  Sparkles,
} from 'lucide-react';
import { usersService } from '../../services/usersService';
import { rolesService } from '../../services/rolesService';
import { updateEmployee, getEmployeeRoleInfo } from '../../services/employeesService';
import { trainersService } from '../../services/trainersService';
import { translateServerErrorMessage } from '../../services/apiClient';
import { useToast } from '../../context/ToastContext';
import ToggleSwitch from '../common/ToggleSwitch';

export const StaffDetailsView = ({ isOpen, staff, onClose, onUpdated }) => {
  const { success: toastSuccess, error: toastError } = useToast();

  const [details, setDetails] = useState(staff || null);
  const [availableRoles, setAvailableRoles] = useState([]);
  const [selectedRoleIds, setSelectedRoleIds] = useState([]);
  const [savingRoles, setSavingRoles] = useState(false);

  // Employee inline edit state
  const [salaryInput, setSalaryInput] = useState('');
  const [savingEmp, setSavingEmp] = useState(false);

  // Trainer inline edit state
  const [expInput, setExpInput] = useState('');
  const [isAvailableInput, setIsAvailableInput] = useState(true);
  const [savingTrainer, setSavingTrainer] = useState(false);

  // Attach new operational profile inline drawer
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

    // Refresh full details from GET /Users/staff/{id} and roles from GET /roles/list
    const controller = new AbortController();
    Promise.allSettled([
      usersService.getStaffUserById(staff.id, { signal: controller.signal }),
      rolesService.getRolesList({}, { signal: controller.signal }),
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
  }, [isOpen, staff]);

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
      toastError('تنبيه', 'يجب اختيار دور واحد على الأقل.');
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
      toastSuccess('تم تحديث الأدوار', 'تم حفظ صلاحيات العضو بنجاح.');
      if (onUpdated) onUpdated(next);
    } catch (err) {
      toastError('فشل حفظ الأدوار', err.friendlyMessage || 'تعذر تحديث صلاحيات العضو.');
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
      toastError('فشل التحديث', err.friendlyMessage || 'تعذر تحديث بيانات الموظف.');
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
      toastSuccess('تم التحديث', 'تم تحديث ملف التدريب بنجاح.');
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
        toastSuccess('تم التفعيل', 'تم إرفاق ملف التوظيف والراتب للعضو بنجاح.');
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
        toastSuccess('تم التفعيل', 'تم إرفاق ملف التدريب للعضو بنجاح.');
        if (onUpdated) onUpdated(next);
      }
      setAttachingType(null);
      setAttachMenuOpen(false);
    } catch (err) {
      const msg = err.friendlyMessage || translateServerErrorMessage(err.response?.data?.detail || '') || 'تعذر إرفاق الصفة التشغيلية.';
      toastError('فشل الإرفاق', msg);
    } finally {
      setAttaching(false);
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
          className="relative w-full max-w-4xl bg-[#0c0c0e] border border-white/10 rounded-3xl shadow-2xl overflow-hidden flex flex-col my-auto max-h-[92vh]"
        >
          <div className="absolute top-0 right-0 left-0 h-1 bg-gradient-to-r from-amber-500/0 via-amber-400 to-amber-500/0" />

          {/* Header */}
          <div className="flex items-center justify-between px-6 py-4 border-b border-white/10 bg-[#141417]/70 shrink-0">
            <div className="flex items-center gap-3.5">
              <div className="w-11 h-11 rounded-2xl bg-amber-500/15 border border-amber-500/30 flex items-center justify-center text-amber-400 font-black text-lg">
                {details.name ? details.name.charAt(0).toUpperCase() : 'W'}
              </div>
              <div>
                <h3 className="text-base font-black text-white">{details.name}</h3>
                <div className="flex flex-wrap items-center gap-3 text-xs text-zinc-400 mt-0.5">
                  <span className="flex items-center gap-1 font-mono" dir="ltr">
                    <Mail className="w-3 h-3 text-amber-400" /> {details.email}
                  </span>
                  {details.phoneNumber && (
                    <span className="flex items-center gap-1 font-mono" dir="ltr">
                      <Phone className="w-3 h-3 text-amber-400" /> {details.phoneNumber}
                    </span>
                  )}
                </div>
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

          {/* Two-Column Body */}
          <div className="p-6 overflow-y-auto gold-scrollbar grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* Column 1: Roles Management */}
            <div className="space-y-4 p-5 rounded-2xl bg-[#141417] border border-white/10 h-fit">
              <div className="flex items-center justify-between">
                <h4 className="text-sm font-black text-white flex items-center gap-2">
                  <ShieldCheck className="w-4 h-4 text-amber-400" />
                  <span>الأدوار والصلاحيات</span>
                </h4>
                <span className="text-[11px] text-zinc-400 font-mono">PUT /Users/{details.id}/roles</span>
              </div>

              <div className="flex flex-wrap gap-2">
                {availableRoles.map((roleObj) => {
                  const isSelected = selectedRoleIds.includes(Number(roleObj.id));
                  const info = getEmployeeRoleInfo(roleObj);
                  return (
                    <button
                      key={roleObj.id}
                      type="button"
                      onClick={() => toggleRoleId(roleObj.id)}
                      className={`px-3 py-1.5 rounded-xl text-xs font-bold border transition-all cursor-pointer ${
                        isSelected
                          ? 'bg-amber-500/20 text-amber-300 border-amber-400'
                          : 'bg-zinc-900 text-zinc-400 border-zinc-800 hover:text-white'
                      }`}
                    >
                      {info?.name || roleObj.name}
                    </button>
                  );
                })}
              </div>

              <button
                type="button"
                onClick={handleSaveRoles}
                disabled={savingRoles}
                className="w-full py-2.5 rounded-xl bg-gradient-to-r from-amber-500 to-yellow-400 hover:from-amber-400 hover:to-yellow-300 text-black text-xs font-black flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
              >
                {savingRoles ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
                <span>حفظ الصلاحيات</span>
              </button>
            </div>

            {/* Column 2: Active Profiles Stack & Upgrade */}
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <h4 className="text-sm font-black text-white flex items-center gap-2">
                  <Sparkles className="w-4 h-4 text-amber-400" />
                  <span>الملفات التشغيلية النشطة</span>
                </h4>

                {(!hasEmployee || !hasTrainer) && (
                  <div className="relative">
                    <button
                      type="button"
                      onClick={() => setAttachMenuOpen((v) => !v)}
                      className="px-3 py-1.5 rounded-xl bg-amber-500/15 hover:bg-amber-500/25 text-amber-300 border border-amber-500/30 text-xs font-bold flex items-center gap-1.5 cursor-pointer"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      <span>إضافة صفة تشغيلية</span>
                    </button>

                    {attachMenuOpen && (
                      <div className="absolute left-0 mt-2 w-52 rounded-xl bg-[#18181c] border border-white/15 shadow-2xl z-20 p-1.5 space-y-1">
                        {!hasEmployee && (
                          <button
                            type="button"
                            onClick={() => {
                              setAttachingType('employee');
                              setAttachMenuOpen(false);
                            }}
                            className="w-full text-right px-3 py-2 rounded-lg text-xs font-bold text-zinc-200 hover:bg-amber-500/15 hover:text-amber-300 flex items-center gap-2 cursor-pointer"
                          >
                            <Briefcase className="w-3.5 h-3.5 text-amber-400" />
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
                            className="w-full text-right px-3 py-2 rounded-lg text-xs font-bold text-zinc-200 hover:bg-sky-500/15 hover:text-sky-300 flex items-center gap-2 cursor-pointer"
                          >
                            <Dumbbell className="w-3.5 h-3.5 text-sky-400" />
                            <span>+ تفعيل كمدرب</span>
                          </button>
                        )}
                      </div>
                    )}
                  </div>
                )}
              </div>

              {/* Inline Attach Drawer */}
              {attachingType && (
                <form
                  onSubmit={handleAttachProfile}
                  className="p-4 rounded-2xl bg-amber-500/5 border border-amber-500/30 space-y-3"
                >
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-black text-amber-300">
                      {attachingType === 'employee' ? 'تفعيل ملف الموظف (الراتب)' : 'تفعيل ملف المدرب'}
                    </span>
                    <button
                      type="button"
                      onClick={() => setAttachingType(null)}
                      className="text-zinc-400 hover:text-white cursor-pointer"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>

                  {attachingType === 'employee' ? (
                    <div className="space-y-1">
                      <label className="text-xs text-zinc-300">الراتب الشهري (ج.م)</label>
                      <input
                        type="number"
                        min="0"
                        required
                        value={newSalary}
                        onChange={(e) => setNewSalary(e.target.value)}
                        placeholder="6000"
                        className="w-full px-3 py-2 rounded-xl bg-black/50 border border-white/10 text-sm text-white font-mono"
                      />
                    </div>
                  ) : (
                    <div className="space-y-3">
                      <div className="space-y-1">
                        <label className="text-xs text-zinc-300">سنوات الخبرة</label>
                        <input
                          type="number"
                          min="0"
                          required
                          value={newExp}
                          onChange={(e) => setNewExp(e.target.value)}
                          placeholder="3"
                          className="w-full px-3 py-2 rounded-xl bg-black/50 border border-white/10 text-sm text-white font-mono"
                        />
                      </div>
                      <div className="flex items-center justify-between">
                        <span className="text-xs text-zinc-300">متاح للحجز</span>
                        <ToggleSwitch checked={newAvailable} onChange={setNewAvailable} />
                      </div>
                    </div>
                  )}

                  <button
                    type="submit"
                    disabled={attaching}
                    className="w-full py-2 rounded-xl bg-amber-500 hover:bg-amber-400 text-black text-xs font-black flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
                  >
                    {attaching ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <CheckCircle2 className="w-3.5 h-3.5" />}
                    <span>تأكيد الإرفاق والتفعيل</span>
                  </button>
                </form>
              )}

              {/* Active Employee Profile Card */}
              {hasEmployee && (
                <div className="p-4 rounded-2xl bg-[#141417] border border-white/10 space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-black text-white flex items-center gap-2">
                      <Briefcase className="w-4 h-4 text-amber-400" />
                      <span>ملف الموظف (#{details.employeeProfile.id})</span>
                    </span>
                    <span className="text-[11px] text-emerald-400 font-bold">مفعّل</span>
                  </div>

                  <div className="flex items-end gap-2">
                    <div className="flex-1 space-y-1">
                      <label className="text-[11px] text-zinc-400 flex items-center gap-1">
                        <DollarSign className="w-3 h-3 text-amber-400" /> الراتب الشهري (ج.م)
                      </label>
                      <input
                        type="number"
                        min="0"
                        value={salaryInput}
                        onChange={(e) => setSalaryInput(e.target.value)}
                        className="w-full px-3 py-2 rounded-xl bg-black/50 border border-white/10 text-sm text-white font-mono"
                      />
                    </div>
                    <button
                      type="button"
                      onClick={handleUpdateEmployeeProfile}
                      disabled={savingEmp}
                      className="px-4 py-2 rounded-xl bg-zinc-800 hover:bg-amber-500 hover:text-black text-white text-xs font-bold transition-colors cursor-pointer disabled:opacity-50"
                    >
                      {savingEmp ? <Loader2 className="w-4 h-4 animate-spin" /> : 'حفظ'}
                    </button>
                  </div>
                </div>
              )}

              {/* Active Trainer Profile Card */}
              {hasTrainer && (
                <div className="p-4 rounded-2xl bg-[#141417] border border-white/10 space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-black text-white flex items-center gap-2">
                      <Dumbbell className="w-4 h-4 text-sky-400" />
                      <span>ملف التدريب (#{details.trainerProfile.id})</span>
                    </span>
                    <span className="text-[11px] text-sky-400 font-bold">مفعّل</span>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 items-center">
                    <div className="space-y-1">
                      <label className="text-[11px] text-zinc-400 flex items-center gap-1">
                        <Clock className="w-3 h-3 text-sky-400" /> سنوات الخبرة
                      </label>
                      <input
                        type="number"
                        min="0"
                        value={expInput}
                        onChange={(e) => setExpInput(e.target.value)}
                        className="w-full px-3 py-2 rounded-xl bg-black/50 border border-white/10 text-sm text-white font-mono"
                      />
                    </div>
                    <div className="flex items-center justify-between p-2.5 rounded-xl bg-black/40 border border-white/10 mt-3 sm:mt-4">
                      <span className="text-xs text-zinc-300">متاح للحجز</span>
                      <ToggleSwitch checked={isAvailableInput} onChange={setIsAvailableInput} />
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={handleUpdateTrainerProfile}
                    disabled={savingTrainer}
                    className="w-full py-2 rounded-xl bg-zinc-800 hover:bg-sky-500 hover:text-black text-white text-xs font-bold transition-colors cursor-pointer disabled:opacity-50"
                  >
                    {savingTrainer ? <Loader2 className="w-4 h-4 animate-spin mx-auto" /> : 'حفظ تعديلات ملف التدريب'}
                  </button>
                </div>
              )}

              {/* Clean Admin-Only Empty State */}
              {!hasEmployee && !hasTrainer && (
                <div className="p-6 rounded-2xl bg-[#141417]/60 border border-zinc-800 text-center space-y-1.5">
                  <ShieldCheck className="w-7 h-7 text-amber-400 mx-auto" />
                  <p className="text-xs font-bold text-white">حساب إداري فقط</p>
                  <p className="text-[11px] text-zinc-400">
                    هذا العضو لا يرتبط بملف راتب أو ملف تدريب حالياً. يمكنك ترقيته من زر "+ إضافة صفة تشغيلية" بالأعلى.
                  </p>
                </div>
              )}
            </div>
          </div>
        </motion.div>
      </div>
    </AnimatePresence>
  );
};

export default StaffDetailsView;
