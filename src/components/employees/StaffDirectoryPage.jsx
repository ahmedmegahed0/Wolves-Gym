import React, { useState, useEffect, useCallback, useMemo } from 'react';
import {
  Users,
  Briefcase,
  Dumbbell,
  ShieldCheck,
  UserPlus,
  Search,
  RefreshCw,
  Loader2,
  ChevronRight,
  ChevronLeft,
  Eye,
  DollarSign,
} from 'lucide-react';
import { usersService } from '../../services/usersService';
import { rolesService } from '../../services/rolesService';
import { getEmployeeRoleInfo } from '../../services/employeesService';
import { useToast } from '../../context/ToastContext';
import useDebounce from '../../hooks/useDebounce';
import EmployeesManagementPage from './EmployeesManagementPage';
import TrainersAdminManagement from '../trainers/TrainersAdminManagement';
import AddStaffModal from './AddStaffModal';
import StaffDetailsView from './StaffDetailsView';

const LENSES = [
  { id: 'all', label: 'كل الفريق', icon: Users },
  { id: 'employees', label: 'الموظفون والرواتب', icon: Briefcase },
  { id: 'trainers', label: 'إدارة المدربين', icon: Dumbbell },
  { id: 'admin-only', label: 'إداريون بدون راتب', icon: ShieldCheck },
];

export const StaffDirectoryPage = ({ isEmbedded = false }) => {
  const { error: toastError } = useToast();

  const [activeLens, setActiveLens] = useState('all');
  const [staffList, setStaffList] = useState([]);
  const [availableRoles, setAvailableRoles] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const [searchQuery, setSearchQuery] = useState('');
  const debouncedSearch = useDebounce(searchQuery, 400);
  const [isActiveFilter, setIsActiveFilter] = useState('all');
  const [roleFilter, setRoleFilter] = useState('all');
  const [pageNumber, setPageNumber] = useState(1);
  const [pageSize] = useState(10);
  const [totalCount, setTotalCount] = useState(0);
  const [totalPages, setTotalPages] = useState(1);

  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [selectedStaff, setSelectedStaff] = useState(null);

  useEffect(() => {
    rolesService
      .getRolesList()
      .then((list) => setAvailableRoles(Array.isArray(list) ? list : []))
      .catch(() => {});
  }, []);

  const fetchStaff = useCallback(
    async (isManual = false, signal = null) => {
      if (activeLens === 'employees' || activeLens === 'trainers') return;
      if (isManual) setRefreshing(true);
      else setLoading(true);

      try {
        const res = await usersService.getStaffUsers(
          {
            IsActive: isActiveFilter !== 'all' ? isActiveFilter : undefined,
            RoleId: roleFilter !== 'all' ? roleFilter : undefined,
            PageNumber: pageNumber,
            PageSize: activeLens === 'admin-only' ? 50 : pageSize,
            Search: debouncedSearch.trim(),
          },
          { signal }
        );

        const rows = res?.data ?? res?.items ?? [];
        setStaffList(Array.isArray(rows) ? rows : []);
        setTotalCount(res?.totalCount ?? rows.length ?? 0);
        setTotalPages(res?.totalPages || 1);
      } catch (err) {
        if (err.name === 'CanceledError' || err.code === 'ERR_CANCELED') return;
        console.error('Failed to fetch staff directory:', err);
        toastError('خطأ في التحميل', err.friendlyMessage || 'تعذر جلب دليل فريق العمل.');
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [activeLens, isActiveFilter, roleFilter, pageNumber, pageSize, debouncedSearch, toastError]
  );

  useEffect(() => {
    const controller = new AbortController();
    fetchStaff(false, controller.signal);
    return () => controller.abort();
  }, [fetchStaff]);

  useEffect(() => {
    setPageNumber(1);
  }, [debouncedSearch, isActiveFilter, roleFilter, activeLens]);

  const displayedStaff = useMemo(() => {
    if (activeLens === 'admin-only') {
      return staffList.filter((u) => !u.employeeProfile && !u.trainerProfile);
    }
    return staffList;
  }, [staffList, activeLens]);

  return (
    <div dir="rtl" className={`space-y-6 font-cairo ${isEmbedded ? '' : 'max-w-7xl mx-auto p-4 sm:p-6'}`}>
      {/* Top Header */}
      <div className="relative overflow-hidden rounded-3xl bg-[#0c0c0e] border border-white/10 p-6 shadow-2xl">
        <div className="absolute top-0 right-0 left-0 h-1 bg-gradient-to-r from-amber-500/0 via-amber-400 to-amber-500/0" />
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="flex items-center gap-3.5">
            <div className="w-12 h-12 rounded-2xl bg-amber-500/15 border border-amber-500/30 flex items-center justify-center text-amber-400">
              <Users className="w-6 h-6" />
            </div>
            <div>
              <h2 className="text-xl font-black text-white">الدليل الموحد لفريق العمل</h2>
              <p className="text-xs text-zinc-400 mt-0.5">
                إدارة موحدة للحسابات، الصلاحيات، ملفات الرواتب، وملفات التدريب
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => setIsAddModalOpen(true)}
            className="px-5 py-2.5 rounded-xl bg-gradient-to-r from-amber-500 to-yellow-400 hover:from-amber-400 hover:to-yellow-300 text-black text-xs font-black shadow-gold-glow flex items-center justify-center gap-2 cursor-pointer transition-transform hover:scale-[1.02]"
          >
            <UserPlus className="w-4 h-4" />
            <span>إضافة عضو فريق جديد</span>
          </button>
        </div>

        {/* Resource Lenses Tabs */}
        <div className="flex items-center gap-2 overflow-x-auto gold-scrollbar mt-5 pt-4 border-t border-white/10">
          {LENSES.map((lens) => {
            const Icon = lens.icon;
            const isActive = activeLens === lens.id;
            return (
              <button
                key={lens.id}
                type="button"
                onClick={() => setActiveLens(lens.id)}
                className={`px-4 py-2.5 rounded-xl text-xs font-bold flex items-center gap-2 whitespace-nowrap transition-all cursor-pointer ${
                  isActive
                    ? 'bg-gradient-to-r from-amber-500 to-yellow-500 text-black shadow-gold-glow font-black'
                    : 'bg-zinc-900/80 text-zinc-400 hover:text-white border border-zinc-800'
                }`}
              >
                <Icon className={`w-4 h-4 ${isActive ? 'text-black' : 'text-amber-400'}`} />
                <span>{lens.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Lens Content */}
      {activeLens === 'employees' ? (
        <EmployeesManagementPage isEmbedded={true} />
      ) : activeLens === 'trainers' ? (
        <TrainersAdminManagement />
      ) : (
        <div className="space-y-4">
          {/* Filters Bar */}
          <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 p-4 rounded-2xl bg-[#0c0c0e] border border-white/10">
            <div className="relative flex-1">
              <Search className="w-4 h-4 text-zinc-500 absolute right-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="بحث بالاسم، البريد الإلكتروني، أو رقم الهاتف..."
                className="w-full pr-10 pl-4 py-2.5 rounded-xl bg-[#141417] border border-white/10 text-xs text-white focus:outline-none focus:border-amber-400"
              />
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <select
                value={roleFilter}
                onChange={(e) => setRoleFilter(e.target.value)}
                className="px-3 py-2.5 rounded-xl bg-[#141417] border border-white/10 text-xs text-zinc-200 focus:outline-none focus:border-amber-400"
              >
                <option value="all">كل الأدوار</option>
                {availableRoles.map((r) => (
                  <option key={r.id} value={r.id}>
                    {r.name}
                  </option>
                ))}
              </select>

              <select
                value={isActiveFilter}
                onChange={(e) => setIsActiveFilter(e.target.value)}
                className="px-3 py-2.5 rounded-xl bg-[#141417] border border-white/10 text-xs text-zinc-200 focus:outline-none focus:border-amber-400"
              >
                <option value="all">كل الحالات</option>
                <option value="true">مفعل</option>
                <option value="false">معطل</option>
              </select>

              <button
                type="button"
                onClick={() => fetchStaff(true)}
                disabled={refreshing}
                className="p-2.5 rounded-xl bg-[#141417] border border-white/10 text-amber-400 hover:bg-zinc-800 cursor-pointer"
                title="تحديث"
              >
                <RefreshCw className={`w-4 h-4 ${refreshing ? 'animate-spin' : ''}`} />
              </button>
            </div>
          </div>

          {/* Unified Staff Table */}
          <div className="rounded-3xl bg-[#0c0c0e] border border-white/10 overflow-hidden shadow-2xl">
            <div className="overflow-x-auto gold-scrollbar">
              <table className="w-full text-right text-xs text-zinc-300">
                <thead className="bg-[#141417] text-zinc-400 font-bold border-b border-white/10">
                  <tr>
                    <th className="py-3.5 px-5">العضو</th>
                    <th className="py-3.5 px-5">الأدوار والصلاحيات</th>
                    <th className="py-3.5 px-5">التركيب التشغيلي (Composition)</th>
                    <th className="py-3.5 px-5">الهاتف</th>
                    <th className="py-3.5 px-5 text-center">الحالة</th>
                    <th className="py-3.5 px-5 text-left">إدارة</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/5">
                  {loading ? (
                    <tr>
                      <td colSpan="6" className="py-12 text-center text-zinc-400">
                        <Loader2 className="w-6 h-6 animate-spin text-amber-400 mx-auto mb-2" />
                        <span>جاري تحميل دليل الفريق...</span>
                      </td>
                    </tr>
                  ) : displayedStaff.length === 0 ? (
                    <tr>
                      <td colSpan="6" className="py-12 text-center text-zinc-500">
                        لا يوجد أعضاء مطابقين للبحث أو الفلتر الحالي.
                      </td>
                    </tr>
                  ) : (
                    displayedStaff.map((member) => {
                      const roles = Array.isArray(member.roles) ? member.roles : [];
                      const emp = member.employeeProfile;
                      const trn = member.trainerProfile;

                      return (
                        <tr key={member.id} className="hover:bg-white/[0.02] transition-colors">
                          <td className="py-4 px-5">
                            <div className="flex items-center gap-3">
                              <div className="w-9 h-9 rounded-xl bg-[#141417] border border-white/10 flex items-center justify-center font-black text-amber-400">
                                {member.name ? member.name.charAt(0).toUpperCase() : 'W'}
                              </div>
                              <div>
                                <p className="font-bold text-white text-sm">{member.name}</p>
                                <p className="text-[11px] text-zinc-400 font-mono" dir="ltr">
                                  {member.email}
                                </p>
                              </div>
                            </div>
                          </td>

                          <td className="py-4 px-5">
                            <div className="flex flex-wrap gap-1.5">
                              {roles.length > 0 ? (
                                roles.map((r, idx) => {
                                  const info = getEmployeeRoleInfo(r);
                                  return (
                                    <span
                                      key={r?.id ?? idx}
                                      className={`px-2 py-0.5 rounded-full text-[11px] font-bold border ${info?.badge || 'bg-zinc-800 text-zinc-300 border-zinc-700'}`}
                                    >
                                      {info?.name || r?.name}
                                    </span>
                                  );
                                })
                              ) : (
                                <span className="text-zinc-500">بدون أدوار</span>
                              )}
                            </div>
                          </td>

                          <td className="py-4 px-5">
                            <div className="flex flex-wrap items-center gap-1.5">
                              {!emp && !trn && (
                                <span className="px-2.5 py-1 rounded-lg bg-zinc-900 border border-zinc-800 text-zinc-300 text-[11px] font-bold">
                                  حساب إداري فقط
                                </span>
                              )}
                              {emp && (
                                <span className="px-2.5 py-1 rounded-lg bg-amber-500/10 border border-amber-500/25 text-amber-300 text-[11px] font-bold inline-flex items-center gap-1">
                                  <DollarSign className="w-3 h-3" />
                                  <span>موظف ({Number(emp.salary || 0).toLocaleString()} ج.م)</span>
                                </span>
                              )}
                              {trn && (
                                <span className="px-2.5 py-1 rounded-lg bg-sky-500/10 border border-sky-500/25 text-sky-300 text-[11px] font-bold inline-flex items-center gap-1">
                                  <Dumbbell className="w-3 h-3" />
                                  <span>مدرب ({trn.yearsOfExperience || 0} س)</span>
                                </span>
                              )}
                            </div>
                          </td>

                          <td className="py-4 px-5 font-mono text-zinc-300" dir="ltr">
                            {member.phoneNumber || '—'}
                          </td>

                          <td className="py-4 px-5 text-center">
                            <span
                              className={`px-2.5 py-1 rounded-full text-[11px] font-bold border ${
                                member.isActive
                                  ? 'bg-emerald-500/10 text-emerald-400 border-emerald-500/20'
                                  : 'bg-rose-500/10 text-rose-400 border-rose-500/20'
                              }`}
                            >
                              {member.isActive ? 'مفعل' : 'معطل'}
                            </span>
                          </td>

                          <td className="py-4 px-5 text-left">
                            <button
                              type="button"
                              onClick={() => setSelectedStaff(member)}
                              className="px-3 py-1.5 rounded-xl bg-zinc-900 hover:bg-amber-500 hover:text-black text-amber-400 border border-zinc-800 text-xs font-bold inline-flex items-center gap-1.5 transition-colors cursor-pointer"
                            >
                              <Eye className="w-3.5 h-3.5" />
                              <span>تفاصيل وترقية</span>
                            </button>
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>

            {/* Pagination */}
            {activeLens === 'all' && totalPages > 1 && (
              <div className="flex items-center justify-between px-5 py-3.5 border-t border-white/10 bg-[#141417]/60 text-xs text-zinc-400">
                <span>
                  صفحة {pageNumber} من {totalPages} ({totalCount} عضو)
                </span>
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
        </div>
      )}

      {/* Modals */}
      <AddStaffModal
        isOpen={isAddModalOpen}
        onClose={() => setIsAddModalOpen(false)}
        onSuccess={() => fetchStaff(true)}
      />

      <StaffDetailsView
        isOpen={Boolean(selectedStaff)}
        staff={selectedStaff}
        onClose={() => setSelectedStaff(null)}
        onUpdated={(updated) => {
          setStaffList((prev) =>
            prev.map((item) => (item.id === updated.id ? { ...item, ...updated } : item))
          );
          setSelectedStaff(updated);
        }}
      />
    </div>
  );
};

export default StaffDirectoryPage;
