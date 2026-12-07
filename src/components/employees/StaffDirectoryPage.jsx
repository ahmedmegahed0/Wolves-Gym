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
  RotateCcw,
  CheckCircle2,
  Clock,
} from 'lucide-react';
import { usersService } from '../../services/usersService';
import { rolesService } from '../../services/rolesService';
import { getEmployees, getEmployeeRoleInfo } from '../../services/employeesService';
import { trainersService } from '../../services/trainersService';
import { hasCapability } from '../../utils/rolePermissions';
import { useToast } from '../../context/ToastContext';
import { useAuth } from '../../context/AuthContext';
import useDebounce from '../../hooks/useDebounce';
import AddStaffModal from './AddStaffModal';
import StaffDetailsView from './StaffDetailsView';
import ForbiddenState from '../common/ForbiddenState';

export const StaffDirectoryPage = ({ isEmbedded = false, initialTab = 'all' }) => {
  const { error: toastError } = useToast();
  const { user } = useAuth();

  const canReadUsers = hasCapability(user, 'staffDirectory');
  const canReadEmployees = hasCapability(user, 'employees');
  const canReadTrainers = hasCapability(user, 'trainers');
  const canReadRoles = hasCapability(user, 'rolesManagement');
  const canCreateStaff = hasCapability(user, 'usersCreate');

  const [activeTab, setActiveTab] = useState(initialTab); // 'all' | 'employees' | 'trainers' | 'admin-only'

  useEffect(() => {
    if (initialTab) setActiveTab(initialTab);
  }, [initialTab]);

  // Lists per lens
  const [staffList, setStaffList] = useState([]);
  const [employeesList, setEmployeesList] = useState([]);
  const [trainersList, setTrainersList] = useState([]);
  const [availableRoles, setAvailableRoles] = useState([]);

  // Live counts for the 4 tabs
  const [tabCounts, setTabCounts] = useState({
    all: 0,
    employees: 0,
    trainers: 0,
    adminOnly: 0,
  });

  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [isForbidden, setIsForbidden] = useState(false);

  // Contextual Filters
  const [searchQuery, setSearchQuery] = useState('');
  const debouncedSearch = useDebounce(searchQuery, 400);
  const [roleFilter, setRoleFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState('all');
  const [minSalary, setMinSalary] = useState('');
  const [availabilityFilter, setAvailabilityFilter] = useState('all');
  const [minExperience, setMinExperience] = useState('');

  const [pageNumber, setPageNumber] = useState(1);
  const [pageSize] = useState(10);
  const [totalCount, setTotalCount] = useState(0);
  const [totalPages, setTotalPages] = useState(1);

  const [viewMode, setViewMode] = useState('list'); // 'list' | 'add' | 'details'
  const [selectedStaff, setSelectedStaff] = useState(null);

  // Load dynamic roles once (only when user has Roles.Read / Users.Create permission)
  useEffect(() => {
    if (!canReadRoles) return;
    rolesService
      .getRolesList()
      .then((list) => setAvailableRoles(Array.isArray(list) ? list : []))
      .catch(() => {});
  }, [canReadRoles]);

  // Refresh live tab counts (only for permitted endpoints)
  const fetchLiveCounts = useCallback(async () => {
    try {
      const [staffRes, empRes, trnRes] = await Promise.allSettled([
        canReadUsers ? usersService.getStaffUsers({ PageNumber: 1, PageSize: 100 }) : Promise.resolve(null),
        canReadEmployees ? getEmployees({ PageNumber: 1, PageSize: 100 }) : Promise.resolve(null),
        canReadTrainers ? trainersService.getTrainersManagement({ pageNumber: 1, pageSize: 100 }) : Promise.resolve(null),
      ]);

      const allStaff =
        staffRes.status === 'fulfilled' && staffRes.value
          ? (staffRes.value?.data ?? staffRes.value?.items ?? [])
          : [];
      const allEmp =
        empRes.status === 'fulfilled' && empRes.value
          ? (empRes.value?.data ?? empRes.value?.items ?? [])
          : [];
      const allTrn =
        trnRes.status === 'fulfilled' && trnRes.value
          ? (trnRes.value?.data ?? trnRes.value?.items ?? [])
          : [];

      const adminOnlyCount =
        canReadUsers && staffRes.status === 'fulfilled' && staffRes.value
          ? allStaff.filter((u) => !u.employeeProfile && !u.trainerProfile).length
          : null;

      const empTotalCount =
        empRes.status === 'fulfilled' && empRes.value
          ? (empRes.value?.totalCount ?? allEmp.length)
          : 0;

      const allTotalCount =
        canReadUsers && staffRes.status === 'fulfilled' && staffRes.value
          ? (staffRes.value?.totalCount ?? allStaff.length)
          : empTotalCount;

      setTabCounts({
        all: allTotalCount,
        employees: empTotalCount,
        trainers: trnRes.status === 'fulfilled' && trnRes.value ? (trnRes.value?.totalCount ?? allTrn.length) : 0,
        adminOnly: adminOnlyCount,
      });
    } catch {
      // silent fallback
    }
  }, [canReadUsers, canReadEmployees, canReadTrainers]);

  // Load active tab data
  const fetchActiveData = useCallback(
    async (isManual = false, signal = null) => {
      if (isManual) setRefreshing(true);
      else setLoading(true);
      setIsForbidden(false);

      try {
        if (activeTab === 'employees' || (activeTab === 'all' && !canReadUsers)) {
          if (!canReadEmployees) {
            setEmployeesList([]);
            setTotalCount(0);
            setIsForbidden(true);
            return;
          }
          const res = await getEmployees({
            PageNumber: pageNumber,
            PageSize: 50,
            Search: debouncedSearch.trim(),
            IsActive: statusFilter !== 'all' ? statusFilter === 'true' : undefined,
          });
          const rows = Array.isArray(res) ? res : (res?.data ?? res?.items ?? []);
          const resolvedTotal = res?.totalCount ?? rows.length;
          setEmployeesList(rows);
          setTotalCount(resolvedTotal);
          setTotalPages(res?.totalPages || 1);
          setTabCounts((prev) => ({
            ...prev,
            employees: resolvedTotal,
            ...(activeTab === 'all' ? { all: resolvedTotal } : {}),
          }));
        } else if (activeTab === 'trainers') {
          if (!canReadTrainers) {
            setTrainersList([]);
            setTotalCount(0);
            setIsForbidden(true);
            return;
          }
          const res = await trainersService.getTrainersManagement({
            pageNumber,
            pageSize: 50,
            search: debouncedSearch.trim(),
            isActive: statusFilter !== 'all' ? statusFilter : undefined,
            isAvailable: availabilityFilter !== 'all' ? availabilityFilter : undefined,
            signal,
          });
          const rows = Array.isArray(res) ? res : (res?.data ?? res?.items ?? []);
          setTrainersList(rows);
          setTotalCount(res?.totalCount ?? rows.length);
          setTotalPages(1);
        } else {
          if (!canReadUsers) {
            setStaffList([]);
            setTotalCount(0);
            setIsForbidden(true);
            return;
          }
          const res = await usersService.getStaffUsers(
            {
              IsActive: statusFilter !== 'all' ? statusFilter : undefined,
              RoleId: roleFilter !== 'all' ? roleFilter : undefined,
              PageNumber: pageNumber,
              PageSize: activeTab === 'admin-only' ? 100 : pageSize,
              Search: debouncedSearch.trim(),
            },
            { signal }
          );
          const rows = Array.isArray(res) ? res : (res?.data ?? res?.items ?? []);
          setStaffList(rows);
          setTotalCount(res?.totalCount ?? rows.length);
          setTotalPages(res?.totalPages || 1);
        }
      } catch (err) {
        if (err.name === 'CanceledError' || err.code === 'ERR_CANCELED') return;
        if (err.isForbidden || err.response?.status === 403) {
          setIsForbidden(true);
          return;
        }
        console.error('Failed to load staff data:', err);
        toastError('خطأ في التحميل', err.friendlyMessage || 'تعذر جلب بيانات فريق العمل.');
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [activeTab, pageNumber, pageSize, debouncedSearch, roleFilter, statusFilter, availabilityFilter, toastError, canReadUsers, canReadEmployees, canReadTrainers]
  );

  useEffect(() => {
    fetchLiveCounts();
  }, [fetchLiveCounts]);

  useEffect(() => {
    const controller = new AbortController();
    fetchActiveData(false, controller.signal);
    return () => controller.abort();
  }, [fetchActiveData]);

  useEffect(() => {
    setPageNumber(1);
  }, [activeTab, debouncedSearch, roleFilter, statusFilter, availabilityFilter, minSalary, minExperience]);

  const handleResetFilters = () => {
    setSearchQuery('');
    setRoleFilter('all');
    setStatusFilter('all');
    setMinSalary('');
    setAvailabilityFilter('all');
    setMinExperience('');
    setPageNumber(1);
  };

  const hasActiveFilters = Boolean(
    searchQuery ||
      roleFilter !== 'all' ||
      statusFilter !== 'all' ||
      minSalary !== '' ||
      availabilityFilter !== 'all' ||
      minExperience !== ''
  );

  // Filtered rows per active tab
  const filteredRows = useMemo(() => {
    if (activeTab === 'admin-only') {
      return staffList.filter((u) => !u.employeeProfile && !u.trainerProfile);
    }
    if (activeTab === 'employees' || (activeTab === 'all' && !canReadUsers)) {
      if (minSalary === '' || isNaN(Number(minSalary))) return employeesList;
      return employeesList.filter((e) => Number(e.salary || 0) >= Number(minSalary));
    }
    if (activeTab === 'trainers') {
      if (minExperience === '' || isNaN(Number(minExperience))) return trainersList;
      return trainersList.filter(
        (t) => Number(t.yearsOfExperience || 0) >= Number(minExperience)
      );
    }
    return staffList;
  }, [activeTab, staffList, employeesList, trainersList, minSalary, minExperience]);

  // Contextual 4 KPI Cards per active tab
  const kpiCards = useMemo(() => {
    if (activeTab === 'employees') {
      const totalSalaries = filteredRows.reduce((sum, e) => sum + Number(e.salary || 0), 0);
      const avgSalary = filteredRows.length > 0 ? Math.round(totalSalaries / filteredRows.length) : 0;
      const activeEmp = filteredRows.filter((e) => e.isActive).length;
      return [
        {
          label: 'إجمالي الرواتب الشهرية',
          value: `${totalSalaries.toLocaleString()} ج.م`,
          icon: DollarSign,
          accent: 'text-amber-400 bg-amber-500/10 border-amber-500/20',
        },
        {
          label: 'متوسط راتب الموظف',
          value: `${avgSalary.toLocaleString()} ج.م`,
          icon: Briefcase,
          accent: 'text-amber-400 bg-amber-500/10 border-amber-500/20',
        },
        {
          label: 'عدد الموظفين بعقد',
          value: filteredRows.length,
          icon: Users,
          accent: 'text-zinc-200 bg-zinc-800 border-zinc-700',
        },
        {
          label: 'النشطون حالياً',
          value: activeEmp,
          icon: CheckCircle2,
          accent: 'text-emerald-400 bg-emerald-500/10 border-emerald-500/20',
        },
      ];
    }

    if (activeTab === 'trainers') {
      const availableCount = filteredRows.filter((t) => t.isAvailable).length;
      const salariedCount = filteredRows.filter((t) => Number(t.salary || 0) > 0).length;
      const commissionCount = filteredRows.length - salariedCount;
      return [
        {
          label: 'إجمالي المدربين',
          value: filteredRows.length,
          icon: Dumbbell,
          accent: 'text-amber-400 bg-amber-500/10 border-amber-500/20',
        },
        {
          label: 'متاحون للحجز حالياً',
          value: availableCount,
          icon: CheckCircle2,
          accent: 'text-emerald-400 bg-emerald-500/10 border-emerald-500/20',
        },
        {
          label: 'مدربون براتب ثابت',
          value: salariedCount,
          icon: DollarSign,
          accent: 'text-amber-400 bg-amber-500/10 border-amber-500/20',
        },
        {
          label: 'مدربون بالنِسبة',
          value: commissionCount,
          icon: Clock,
          accent: 'text-purple-400 bg-purple-500/10 border-purple-500/20',
        },
      ];
    }

    if (activeTab === 'admin-only') {
      const activeAdmins = filteredRows.filter((u) => u.isActive).length;
      const totalRoles = filteredRows.reduce(
        (sum, u) => sum + (Array.isArray(u.roles) ? u.roles.length : 0),
        0
      );
      return [
        {
          label: 'حسابات إدارية صافية',
          value: filteredRows.length,
          icon: ShieldCheck,
          accent: 'text-purple-400 bg-purple-500/10 border-purple-500/20',
        },
        {
          label: 'التكلفة الثابتة على الرواتب',
          value: '0 ج.م',
          icon: DollarSign,
          accent: 'text-emerald-400 bg-emerald-500/10 border-emerald-500/20',
        },
        {
          label: 'الحسابات النشطة',
          value: activeAdmins,
          icon: CheckCircle2,
          accent: 'text-amber-400 bg-amber-500/10 border-amber-500/20',
        },
        {
          label: 'الأدوار الممنوحة',
          value: totalRoles,
          icon: Users,
          accent: 'text-zinc-200 bg-zinc-800 border-zinc-700',
        },
      ];
    }

    // Default: 'all'
    if (!canReadUsers) {
      const totalEmp = tabCounts.all || employeesList.length;
      const totalSalaries = employeesList.reduce((sum, e) => sum + Number(e.salary || 0), 0);
      return [
        {
          label: 'إجمالي الفريق (الموظفون)',
          value: totalEmp,
          icon: Users,
          accent: 'text-amber-400 bg-amber-500/10 border-amber-500/20',
        },
        {
          label: 'حسابات الداشبورد',
          value: 'غير مصرح',
          icon: ShieldCheck,
          accent: 'text-rose-400 bg-rose-500/10 border-rose-500/20',
        },
        {
          label: 'موظفون براتب',
          value: totalEmp,
          icon: Briefcase,
          accent: 'text-amber-400 bg-amber-500/10 border-amber-500/20',
        },
        {
          label: 'إجمالي الرواتب',
          value: `${totalSalaries.toLocaleString()} ج.م`,
          icon: DollarSign,
          accent: 'text-emerald-400 bg-emerald-500/10 border-emerald-500/20',
        },
      ];
    }

    const adminOnlyCount = staffList.filter((u) => !u.employeeProfile && !u.trainerProfile).length;
    const salariedCount = staffList.filter((u) => Boolean(u.employeeProfile)).length;
    const activeTrainersCount = staffList.filter((u) => Boolean(u.trainerProfile) && u.isActive).length;
    return [
      {
        label: 'إجمالي حسابات الداشبورد',
        value: tabCounts.all || staffList.length,
        icon: Users,
        accent: 'text-amber-400 bg-amber-500/10 border-amber-500/20',
      },
      {
        label: 'إداريون بدون راتب',
        value: tabCounts.adminOnly ?? adminOnlyCount,
        icon: ShieldCheck,
        accent: 'text-purple-400 bg-purple-500/10 border-purple-500/20',
      },
      {
        label: 'موظفون براتب',
        value: tabCounts.employees || salariedCount,
        icon: Briefcase,
        accent: 'text-amber-400 bg-amber-500/10 border-amber-500/20',
      },
      {
        label: 'مدربون نشطون',
        value: activeTrainersCount || tabCounts.trainers,
        icon: Dumbbell,
        accent: 'text-emerald-400 bg-emerald-500/10 border-emerald-500/20',
      },
    ];
  }, [activeTab, filteredRows, staffList, tabCounts]);

  // Open StaffDetailsView by resolving full StaffUser object if coming from employees/trainers tabs
  const handleOpenDetails = async (row) => {
    if (activeTab === 'all' || activeTab === 'admin-only') {
      setSelectedStaff(row);
      setViewMode('details');
      return;
    }

    const targetUserId = row.userId;
    if (targetUserId) {
      setSelectedStaff({
        id: targetUserId,
        name: row.name,
        email: row.email,
        phoneNumber: row.phoneNumber,
        isActive: row.isActive,
        roles: row.roles || [],
        employeeProfile: activeTab === 'employees' ? { id: row.id, salary: row.salary } : null,
        trainerProfile:
          activeTab === 'trainers'
            ? { id: row.id, yearsOfExperience: row.yearsOfExperience, isAvailable: row.isAvailable }
            : null,
      });
      setViewMode('details');
      return;
    }

    // Fallback: match by email from staffList
    const matched = staffList.find(
      (u) => u.email && row.email && u.email.toLowerCase() === row.email.toLowerCase()
    );
    if (matched) {
      setSelectedStaff(matched);
      setViewMode('details');
    } else {
      toastError('تنبيه', 'تعذر فتح تفاصيل العضو، يرجى التبديل إلى تبويب كل الفريق.');
    }
  };

  const tabs = [
    { id: 'all', label: 'كل الفريق', count: tabCounts.all, icon: Users },
    { id: 'employees', label: 'الموظفون والرواتب', count: tabCounts.employees, icon: Briefcase },
    { id: 'trainers', label: 'إدارة المدربين', count: tabCounts.trainers, icon: Dumbbell },
    { id: 'admin-only', label: 'إداريون بدون راتب', count: tabCounts.adminOnly, icon: ShieldCheck },
  ];

  if (viewMode === 'add' && canCreateStaff) {
    return (
      <div className={isEmbedded ? '' : 'max-w-7xl mx-auto p-4 sm:p-6 bg-[#09090b] min-h-screen'}>
        <AddStaffModal
          isFullPage={true}
          isOpen={true}
          onClose={() => setViewMode('list')}
          onSuccess={() => {
            setViewMode('list');
            fetchActiveData(true);
            fetchLiveCounts();
          }}
        />
      </div>
    );
  }

  if (viewMode === 'details' && selectedStaff) {
    return (
      <div className={isEmbedded ? '' : 'max-w-7xl mx-auto p-4 sm:p-6 bg-[#09090b] min-h-screen'}>
        <StaffDetailsView
          isFullPage={true}
          isOpen={true}
          staff={selectedStaff}
          onClose={() => {
            setViewMode('list');
            setSelectedStaff(null);
          }}
          onUpdated={(updated) => {
            setStaffList((prev) =>
              prev.map((item) => (item.id === updated.id ? { ...item, ...updated } : item))
            );
            setSelectedStaff(updated);
            fetchActiveData(true);
            fetchLiveCounts();
          }}
        />
      </div>
    );
  }

  return (
    <div dir="rtl" className={`space-y-6 font-cairo ${isEmbedded ? '' : 'max-w-7xl mx-auto p-4 sm:p-6 bg-[#09090b] min-h-screen'}`}>
      {/* 1. Top Header */}
      <div className="rounded-2xl bg-[#121215] border border-zinc-800 p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-3.5">
          <div className="w-12 h-12 rounded-2xl bg-amber-500/10 border border-amber-500/20 flex items-center justify-center text-amber-400 shrink-0">
            <Users className="w-6 h-6" />
          </div>
          <div>
            <h2 className="text-xl font-black text-white">فريق العمل والصلاحيات</h2>
            <p className="text-xs text-zinc-400 mt-0.5">
              إدارة حسابات الفريق، الصلاحيات، الرواتب الشهرية، وملفات التدريب
            </p>
          </div>
        </div>

        {canCreateStaff && (
          <button
            type="button"
            onClick={() => setViewMode('add')}
            className="px-5 py-2.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-zinc-950 text-xs font-bold flex items-center justify-center gap-2 transition-colors cursor-pointer shrink-0"
          >
            <UserPlus className="w-4 h-4" />
            <span>+ إضافة عضو جديد</span>
          </button>
        )}
      </div>

      {/* 2. Tabs Bar Directly Under Header With Live Counts (standalone mode only) */}
      {!isEmbedded && (
        <div className="flex items-center gap-2 overflow-x-auto gold-scrollbar pb-1">
          {tabs.map((tab) => {
            const Icon = tab.icon;
            const isActive = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`px-4 py-2.5 rounded-2xl border text-xs font-bold flex items-center gap-2 whitespace-nowrap transition-all cursor-pointer ${
                  isActive
                    ? 'bg-[#16161a] border-amber-500 text-amber-400'
                    : 'bg-[#121215] border-zinc-800 text-zinc-400 hover:text-white hover:border-zinc-700'
                }`}
              >
                <Icon className="w-4 h-4" />
                <span>{tab.label}</span>
                <span
                  className={`px-2 py-0.5 rounded-full text-[10px] font-mono ${
                    isActive
                      ? 'bg-amber-500/15 text-amber-300'
                      : 'bg-zinc-900 text-zinc-400'
                  }`}
                >
                  {tab.count}
                </span>
              </button>
            );
          })}
        </div>
      )}

      {/* 3. Contextual 4 KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
        {kpiCards.map((kpi, idx) => {
          const Icon = kpi.icon;
          return (
            <div
              key={idx}
              className="rounded-2xl bg-[#121215] border border-zinc-800 p-5 flex items-center justify-between"
            >
              <div>
                <span className="text-xs text-zinc-400 block">{kpi.label}</span>
                <span className="text-2xl font-extrabold text-white font-mono mt-1.5 block">
                  {kpi.value}
                </span>
              </div>
              <div className={`w-11 h-11 rounded-xl border flex items-center justify-center shrink-0 ${kpi.accent}`}>
                <Icon className="w-5 h-5" />
              </div>
            </div>
          );
        })}
      </div>

      {/* 4. Table Card + Contextual Filters */}
      <div className="rounded-2xl bg-[#121215] border border-zinc-800 overflow-hidden">
        {/* Contextual Filter Bar Inside Table Card */}
        <div className="p-4 border-b border-zinc-800 flex flex-wrap items-center gap-3 bg-[#16161a]/60">
          <div className="relative flex-1 min-w-[220px]">
            <Search className="w-4 h-4 text-zinc-500 absolute right-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="بحث بالاسم أو البريد الإلكتروني..."
              className="w-full pr-10 pl-4 py-2 rounded-xl bg-[#09090b] border border-zinc-800 text-xs text-white placeholder-zinc-500 focus:outline-none focus:border-amber-500"
            />
          </div>

          {(activeTab === 'all' || activeTab === 'admin-only') && (
            <select
              value={roleFilter}
              onChange={(e) => setRoleFilter(e.target.value)}
              className="px-3 py-2 rounded-xl bg-[#09090b] border border-zinc-800 text-xs text-zinc-200 focus:outline-none focus:border-amber-500"
            >
              <option value="all">كل الأدوار</option>
              {availableRoles.map((r) => (
                <option key={r.id} value={r.id}>
                  {r.name}
                </option>
              ))}
            </select>
          )}

          {activeTab === 'employees' && (
            <input
              type="number"
              min="0"
              value={minSalary}
              onChange={(e) => setMinSalary(e.target.value)}
              placeholder="الحد الأدنى للراتب (ج.م)"
              className="w-44 px-3 py-2 rounded-xl bg-[#09090b] border border-zinc-800 text-xs text-white placeholder-zinc-500 font-mono focus:outline-none focus:border-amber-500"
            />
          )}

          {activeTab === 'trainers' && (
            <>
              <select
                value={availabilityFilter}
                onChange={(e) => setAvailabilityFilter(e.target.value)}
                className="px-3 py-2 rounded-xl bg-[#09090b] border border-zinc-800 text-xs text-zinc-200 focus:outline-none focus:border-amber-500"
              >
                <option value="all">كل حالات الإتاحة</option>
                <option value="true">متاح للحجز</option>
                <option value="false">غير متاح</option>
              </select>

              <input
                type="number"
                min="0"
                value={minExperience}
                onChange={(e) => setMinExperience(e.target.value)}
                placeholder="الحد الأدنى للخبرة (سنوات)"
                className="w-44 px-3 py-2 rounded-xl bg-[#09090b] border border-zinc-800 text-xs text-white placeholder-zinc-500 font-mono focus:outline-none focus:border-amber-500"
              />
            </>
          )}

          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="px-3 py-2 rounded-xl bg-[#09090b] border border-zinc-800 text-xs text-zinc-200 focus:outline-none focus:border-amber-500"
          >
            <option value="all">كل الحالات</option>
            <option value="true">نشط</option>
            <option value="false">معطل</option>
          </select>

          {hasActiveFilters && (
            <button
              type="button"
              onClick={handleResetFilters}
              className="px-3 py-2 rounded-xl bg-zinc-900 hover:bg-zinc-800 text-zinc-300 border border-zinc-800 text-xs font-bold flex items-center gap-1.5 cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>إعادة ضبط الفلاتر</span>
            </button>
          )}

          <button
            type="button"
            onClick={() => {
              fetchActiveData(true);
              fetchLiveCounts();
            }}
            disabled={refreshing}
            className="p-2 rounded-xl bg-[#09090b] border border-zinc-800 text-amber-400 hover:bg-zinc-800 cursor-pointer"
            title="تحديث"
          >
            <RefreshCw className={`w-4 h-4 ${refreshing ? 'animate-spin' : ''}`} />
          </button>
        </div>

        {/* Dynamic Table */}
        <div className="overflow-x-auto gold-scrollbar">
          <table className="w-full text-right text-xs text-zinc-300">
            <thead className="bg-[#16161a] text-zinc-400 font-bold border-b border-zinc-800">
              {activeTab === 'employees' || (activeTab === 'all' && !canReadUsers) ? (
                <tr>
                  <th className="py-3.5 px-5">الموظف</th>
                  <th className="py-3.5 px-5">الأدوار</th>
                  <th className="py-3.5 px-5">الراتب الشهري</th>
                  <th className="py-3.5 px-5">رقم الموبايل</th>
                  <th className="py-3.5 px-5 text-center">الحالة</th>
                  <th className="py-3.5 px-5 text-left">إجراء</th>
                </tr>
              ) : activeTab === 'trainers' ? (
                <tr>
                  <th className="py-3.5 px-5">المدرب</th>
                  <th className="py-3.5 px-5">نوع التعاقد</th>
                  <th className="py-3.5 px-5">سنوات الخبرة</th>
                  <th className="py-3.5 px-5 text-center">الإتاحة للحجز</th>
                  <th className="py-3.5 px-5 text-center">الحالة</th>
                  <th className="py-3.5 px-5 text-left">إجراء</th>
                </tr>
              ) : (
                <tr>
                  <th className="py-3.5 px-5">العضو</th>
                  <th className="py-3.5 px-5">الأدوار الممنوحة</th>
                  <th className="py-3.5 px-5">الصفات التشغيلية</th>
                  <th className="py-3.5 px-5">رقم الموبايل</th>
                  <th className="py-3.5 px-5 text-center">الحالة</th>
                  <th className="py-3.5 px-5 text-left">إجراء</th>
                </tr>
              )}
            </thead>

            <tbody className="divide-y divide-zinc-800/70">
              {loading ? (
                <tr>
                  <td colSpan="6" className="py-12 text-center text-zinc-400">
                    <Loader2 className="w-6 h-6 animate-spin text-amber-400 mx-auto mb-2" />
                    <span>جاري تحميل البيانات...</span>
                  </td>
                </tr>
              ) : isForbidden ? (
                <tr>
                  <td colSpan="6" className="p-6">
                    <ForbiddenState />
                  </td>
                </tr>
              ) : filteredRows.length === 0 ? (
                <tr>
                  <td colSpan="6" className="py-12 text-center text-zinc-500">
                    لا توجد نتائج مطابقة للبحث أو الفلاتر الحالية.
                  </td>
                </tr>
              ) : (
                filteredRows.map((row) => {
                  const roles = Array.isArray(row.roles) ? row.roles : [];

                  if (activeTab === 'employees' || (activeTab === 'all' && !canReadUsers)) {
                    return (
                      <tr key={row.id} className="hover:bg-white/[0.02] transition-colors">
                        <td className="py-4 px-5">
                          <div className="flex items-center gap-3">
                            <div className="w-9 h-9 rounded-full bg-amber-500/15 border border-amber-500/30 flex items-center justify-center font-black text-amber-400 shrink-0">
                              {row.name ? row.name.charAt(0).toUpperCase() : 'W'}
                            </div>
                            <div>
                              <p className="font-bold text-white text-sm">{row.name}</p>
                              <p className="text-[11px] text-zinc-400 font-mono" dir="ltr">
                                {row.email}
                              </p>
                            </div>
                          </div>
                        </td>
                        <td className="py-4 px-5">
                          <div className="flex flex-wrap gap-1.5">
                            {roles.map((r, i) => (
                              <span
                                key={r?.id ?? i}
                                className="px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-zinc-800 text-zinc-200 border border-zinc-700"
                              >
                                {getEmployeeRoleInfo(r)?.name || r?.name}
                              </span>
                            ))}
                          </div>
                        </td>
                        <td className="py-4 px-5 font-mono font-bold text-amber-400">
                          {Number(row.salary || 0).toLocaleString()} ج.م
                        </td>
                        <td className="py-4 px-5 font-mono text-zinc-300" dir="ltr">
                          {row.phoneNumber || '—'}
                        </td>
                        <td className="py-4 px-5 text-center">
                          <span
                            className={`px-2.5 py-0.5 rounded-full text-[11px] font-bold border ${
                              row.isActive
                                ? 'bg-emerald-500/10 text-emerald-400 border-emerald-500/20'
                                : 'bg-rose-500/10 text-rose-400 border-rose-500/20'
                            }`}
                          >
                            {row.isActive ? 'نشط' : 'معطل'}
                          </span>
                        </td>
                        <td className="py-4 px-5 text-left">
                          <button
                            type="button"
                            onClick={() => handleOpenDetails(row)}
                            className="px-3.5 py-1.5 rounded-xl bg-[#16161a] hover:bg-amber-500 hover:text-zinc-950 text-amber-400 border border-amber-500/20 text-xs font-bold inline-flex items-center gap-1.5 transition-colors cursor-pointer"
                          >
                            <DollarSign className="w-3.5 h-3.5" />
                            <span>تعديل الراتب</span>
                          </button>
                        </td>
                      </tr>
                    );
                  }

                  if (activeTab === 'trainers') {
                    const hasFixedSalary = Number(row.salary || 0) > 0;
                    return (
                      <tr key={row.id || row.trainerId} className="hover:bg-white/[0.02] transition-colors">
                        <td className="py-4 px-5">
                          <div className="flex items-center gap-3">
                            <div className="w-9 h-9 rounded-full bg-amber-500/15 border border-amber-500/30 flex items-center justify-center font-black text-amber-400 shrink-0">
                              {row.name ? row.name.charAt(0).toUpperCase() : 'W'}
                            </div>
                            <div>
                              <p className="font-bold text-white text-sm">{row.name}</p>
                              <p className="text-[11px] text-zinc-400 font-mono" dir="ltr">
                                {row.email || row.phoneNumber}
                              </p>
                            </div>
                          </div>
                        </td>
                        <td className="py-4 px-5">
                          {hasFixedSalary ? (
                            <span className="px-2.5 py-1 rounded-full text-[11px] font-bold bg-amber-500/10 text-amber-400 border border-amber-500/20">
                              براتب ثابت ({Number(row.salary).toLocaleString()} ج.م)
                            </span>
                          ) : (
                            <span className="px-2.5 py-1 rounded-full text-[11px] font-bold bg-purple-500/10 text-purple-400 border border-purple-500/20">
                              مدرب بالنِسبة
                            </span>
                          )}
                        </td>
                        <td className="py-4 px-5 font-mono text-zinc-200">
                          {row.yearsOfExperience || 0} سنوات
                        </td>
                        <td className="py-4 px-5 text-center">
                          <span
                            className={`px-2.5 py-0.5 rounded-full text-[11px] font-bold border ${
                              row.isAvailable
                                ? 'bg-emerald-500/10 text-emerald-400 border-emerald-500/20'
                                : 'bg-zinc-800 text-zinc-400 border-zinc-700'
                            }`}
                          >
                            {row.isAvailable ? 'متاح للحجز' : 'غير متاح'}
                          </span>
                        </td>
                        <td className="py-4 px-5 text-center">
                          <span
                            className={`px-2.5 py-0.5 rounded-full text-[11px] font-bold border ${
                              row.isActive
                                ? 'bg-emerald-500/10 text-emerald-400 border-emerald-500/20'
                                : 'bg-rose-500/10 text-rose-400 border-rose-500/20'
                            }`}
                          >
                            {row.isActive ? 'نشط' : 'معطل'}
                          </span>
                        </td>
                        <td className="py-4 px-5 text-left">
                          <button
                            type="button"
                            onClick={() => handleOpenDetails(row)}
                            className="px-3.5 py-1.5 rounded-xl bg-[#16161a] hover:bg-amber-500 hover:text-zinc-950 text-amber-400 border border-amber-500/20 text-xs font-bold inline-flex items-center gap-1.5 transition-colors cursor-pointer"
                          >
                            <Dumbbell className="w-3.5 h-3.5" />
                            <span>إدارة المدرب</span>
                          </button>
                        </td>
                      </tr>
                    );
                  }

                  // Default: 'all' & 'admin-only'
                  const emp = row.employeeProfile;
                  const trn = row.trainerProfile;
                  return (
                    <tr key={row.id} className="hover:bg-white/[0.02] transition-colors">
                      <td className="py-4 px-5">
                        <div className="flex items-center gap-3">
                          <div className="w-9 h-9 rounded-full bg-amber-500/15 border border-amber-500/30 flex items-center justify-center font-black text-amber-400 shrink-0">
                            {row.name ? row.name.charAt(0).toUpperCase() : 'W'}
                          </div>
                          <div>
                            <p className="font-bold text-white text-sm">{row.name}</p>
                            <p className="text-[11px] text-zinc-400 font-mono" dir="ltr">
                              {row.email}
                            </p>
                          </div>
                        </div>
                      </td>

                      <td className="py-4 px-5">
                        <div className="flex flex-wrap gap-1.5">
                          {roles.length > 0 ? (
                            roles.map((r, idx) => (
                              <span
                                key={r?.id ?? idx}
                                className="px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-zinc-800/90 text-zinc-200 border border-zinc-700"
                              >
                                {getEmployeeRoleInfo(r)?.name || r?.name}
                              </span>
                            ))
                          ) : (
                            <span className="text-zinc-500">بدون أدوار</span>
                          )}
                        </div>
                      </td>

                      <td className="py-4 px-5">
                        <div className="flex flex-wrap items-center gap-1.5">
                          {!emp && !trn && (
                            <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-purple-500/10 text-purple-400 border border-purple-500/20">
                              إداري بدون راتب
                            </span>
                          )}
                          {emp && (
                            <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-amber-500/10 text-amber-400 border border-amber-500/20">
                              موظف براتب ({Number(emp.salary || 0).toLocaleString()} ج.م)
                            </span>
                          )}
                          {trn && (
                            <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-emerald-500/10 text-emerald-400 border border-emerald-500/20">
                              مدرب ({trn.yearsOfExperience || 0} سنوات)
                            </span>
                          )}
                        </div>
                      </td>

                      <td className="py-4 px-5 font-mono text-zinc-300" dir="ltr">
                        {row.phoneNumber || '—'}
                      </td>

                      <td className="py-4 px-5 text-center">
                        <span
                          className={`px-2.5 py-0.5 rounded-full text-[11px] font-bold border ${
                            row.isActive
                              ? 'bg-emerald-500/10 text-emerald-400 border-emerald-500/20'
                              : 'bg-rose-500/10 text-rose-400 border-rose-500/20'
                          }`}
                        >
                          {row.isActive ? 'نشط' : 'معطل'}
                        </span>
                      </td>

                      <td className="py-4 px-5 text-left">
                        <button
                          type="button"
                          onClick={() => handleOpenDetails(row)}
                          className="px-3.5 py-1.5 rounded-xl bg-[#16161a] hover:bg-amber-500 hover:text-zinc-950 text-amber-400 border border-amber-500/20 text-xs font-bold inline-flex items-center gap-1.5 transition-colors cursor-pointer"
                        >
                          <Eye className="w-3.5 h-3.5" />
                          <span>تفاصيل العضو</span>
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
        {activeTab === 'all' && totalPages > 1 && (
          <div className="flex items-center justify-between px-5 py-3.5 border-t border-zinc-800 bg-[#16161a]/60 text-xs text-zinc-400">
            <span>
              صفحة {pageNumber} من {totalPages} ({totalCount} عضو)
            </span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={pageNumber <= 1}
                onClick={() => setPageNumber((p) => Math.max(1, p - 1))}
                className="p-1.5 rounded-lg bg-[#09090b] border border-zinc-800 disabled:opacity-40 cursor-pointer"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
              <button
                type="button"
                disabled={pageNumber >= totalPages}
                onClick={() => setPageNumber((p) => Math.min(totalPages, p + 1))}
                className="p-1.5 rounded-lg bg-[#09090b] border border-zinc-800 disabled:opacity-40 cursor-pointer"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
            </div>
          </div>
        )}
      </div>

    </div>
  );
};

export default StaffDirectoryPage;
