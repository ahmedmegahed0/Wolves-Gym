import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import {
  LayoutDashboard,
  Users,
  Target,
  Key,
  LogOut,
  Star,
  Clock,
  DollarSign,
  RefreshCw,
  Award,
} from 'lucide-react';
import wolfLogo from '../../assets/logo.png';
import { trainersService } from '../../services/trainersService';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import ToggleSwitch from '../common/ToggleSwitch';
import TrainerCustomersList from './TrainerCustomersList';
import TrainerKpiReports from './TrainerKpiReports';
import ChangePasswordModal from '../auth/ChangePasswordModal';

export const TrainerMeDashboard = () => {
  const navigate = useNavigate();
  const {
    user,
    logout,
    isChangePasswordModalOpen,
    setIsChangePasswordModalOpen,
  } = useAuth();
  const { error: toastError, success: toastSuccess } = useToast();

  const [profile, setProfile] = useState(null);
  const [clientsCount, setClientsCount] = useState(0);
  const [recentClients, setRecentClients] = useState([]);
  const [overallKpiAvg, setOverallKpiAvg] = useState(null);
  const [topKpis, setTopKpis] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [togglingAvailability, setTogglingAvailability] = useState(false);

  const [activeTab, setActiveTab] = useState('overview'); // 'overview' | 'clients' | 'kpis'

  const fetchDashboardData = useCallback(
    async (isManual = false) => {
      if (isManual) setRefreshing(true);
      else setLoading(true);

      try {
        const me = await trainersService.getTrainerMe();
        setProfile(me);

        const tId = me?.id || me?.trainerId;
        if (tId) {
          const [clientsRes, kpisRes] = await Promise.allSettled([
            trainersService.getTrainerCustomers(tId, { pageNumber: 1, pageSize: 5 }),
            trainersService.getTrainerKpiEvaluations(tId, { pageNumber: 1, pageSize: 5 }),
          ]);

          if (clientsRes.status === 'fulfilled') {
            const list = clientsRes.value?.data ?? clientsRes.value?.items ?? [];
            setRecentClients(Array.isArray(list) ? list.slice(0, 5) : []);
            setClientsCount(clientsRes.value?.totalCount ?? list.length ?? 0);
          }
          if (kpisRes.status === 'fulfilled') {
            const avg = kpisRes.value?.meta?.overallAverage ?? kpisRes.value?.overallAverage;
            setOverallKpiAvg(avg !== undefined && avg !== null ? Number(avg) : null);
            const kpiRows = kpisRes.value?.data ?? kpisRes.value?.kpis ?? [];
            const sorted = Array.isArray(kpiRows)
              ? [...kpiRows].sort((a, b) => Number(b.averageScore || 0) - Number(a.averageScore || 0)).slice(0, 3)
              : [];
            setTopKpis(sorted);
          }
        }
      } catch (err) {
        console.warn('Failed to load trainer dashboard:', err);
        toastError('تعذر تحميل بيانات الكابتن', err.friendlyMessage || 'يرجى المحاولة مرة أخرى.');
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [toastError]
  );

  useEffect(() => {
    fetchDashboardData();
  }, [fetchDashboardData]);

  const trainerId = profile?.id || profile?.trainerId;
  const trainerName = profile?.name || user?.name || 'كابتن كتيبة الذئاب';
  const isAvailable = Boolean(profile?.isAvailable ?? true);
  const years = profile?.yearsOfExperience ?? 0;
  const salary = Number(profile?.salary || 0);
  const trainerCode = profile?.code || (trainerId ? `TRN-${trainerId}` : '—');

  const handleToggleAvailability = async (nextVal) => {
    if (!trainerId) return;
    setTogglingAvailability(true);
    const prev = isAvailable;
    setProfile((p) => (p ? { ...p, isAvailable: nextVal } : p));

    try {
      await trainersService.updateTrainer(trainerId, { isAvailable: nextVal });
      toastSuccess(
        nextVal ? 'أنت الآن متاح للحجز' : 'تم إيقاف استقبال الحجوزات',
        nextVal
          ? 'يمكن للإدارة ربط متدربين جدد باشتراكاتك الخاصة.'
          : 'تم تحديث حالتك إلى غير متاح مؤقتاً.'
      );
    } catch (err) {
      setProfile((p) => (p ? { ...p, isAvailable: prev } : p));
      toastError('فشل التحديث', err.friendlyMessage || 'تعذر تغيير حالة الإتاحة.');
    } finally {
      setTogglingAvailability(false);
    }
  };

  const navItems = useMemo(
    () => [
      { id: 'overview', label: 'لوحة القيادة', icon: LayoutDashboard },
      { id: 'clients', label: 'متدربو الكابتن', icon: Users, badge: clientsCount > 0 ? clientsCount : null },
      { id: 'kpis', label: 'تقييمات الأداء', icon: Target },
    ],
    [clientsCount]
  );

  // Circular gauge math
  const hasKpiScore = overallKpiAvg !== null && overallKpiAvg > 0 && topKpis.length > 0;
  const scoreNum = hasKpiScore ? Math.min(5, Math.max(0, overallKpiAvg)) : 0;
  const radius = 42;
  const circumference = 2 * Math.PI * radius;
  const strokeDashoffset = circumference - (scoreNum / 5) * circumference;

  return (
    <div dir="rtl" className="min-h-screen bg-[#09090b] text-zinc-100 font-cairo flex flex-col">
      {/* Sticky Modern Top Navbar */}
      <header className="sticky top-0 z-30 bg-[#111114]/90 backdrop-blur-md border-b border-zinc-800/80 px-4 sm:px-6 py-3.5">
        <div className="max-w-7xl mx-auto flex flex-wrap items-center justify-between gap-4">
          {/* Right: Brand + Trainer Badge & Name/Code */}
          <div className="flex items-center gap-3.5">
            <button
              type="button"
              onClick={() => navigate('/')}
              className="flex items-center gap-2.5 cursor-pointer group"
              title="الصفحة الرئيسية"
            >
              <img
                src={wolfLogo}
                alt="WOLVES"
                className="w-10 h-10 rounded-xl object-contain bg-black border border-amber-500/30 p-1 group-hover:border-amber-400 transition-colors"
              />
            </button>
            <div className="flex flex-col">
              <div className="flex items-center gap-2">
                <span className="text-sm font-black text-white tracking-wide">WOLVES</span>
                <span className="text-[10px] font-bold text-amber-400 bg-amber-500/10 border border-amber-500/20 px-2 py-0.5 rounded-full">
                  بوابة الكابتن
                </span>
              </div>
              <div className="flex items-center gap-2 text-xs text-zinc-400 mt-0.5">
                <span className="font-bold text-zinc-200">{trainerName}</span>
                <span className="text-zinc-600">•</span>
                <span className="font-mono text-amber-400">{trainerCode}</span>
              </div>
            </div>
          </div>

          {/* Center: Segmented Pill Navigation (Desktop) */}
          <nav className="hidden md:inline-flex items-center gap-1.5 p-1 bg-[#09090b] border border-zinc-800/90 rounded-2xl">
            {navItems.map((item) => {
              const Icon = item.icon;
              const isSelected = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setActiveTab(item.id)}
                  className={`flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer whitespace-nowrap ${
                    isSelected
                      ? 'bg-amber-500 text-zinc-950 shadow-md shadow-amber-500/20'
                      : 'text-zinc-400 hover:text-zinc-100 hover:bg-zinc-800/60'
                  }`}
                >
                  <Icon className="w-4 h-4" />
                  <span>{item.label}</span>
                  {item.badge !== null && item.badge !== undefined && (
                    <span
                      className={`px-1.5 py-0.5 rounded-full text-[10px] font-mono ${
                        isSelected ? 'bg-black/20 text-zinc-950' : 'bg-zinc-800 text-amber-400'
                      }`}
                    >
                      {item.badge}
                    </span>
                  )}
                </button>
              );
            })}
          </nav>

          {/* Left: Quick Controls */}
          <div className="flex items-center gap-2 sm:gap-2.5">
            <div className="flex items-center gap-2 px-3 py-1.5 rounded-xl bg-[#09090b] border border-zinc-800/80">
              <span className="text-[11px] font-bold text-zinc-300 hidden sm:inline">متاح للحجز</span>
              <ToggleSwitch
                checked={isAvailable}
                onChange={handleToggleAvailability}
                disabled={togglingAvailability || loading}
                loading={togglingAvailability}
              />
            </div>

            <button
              type="button"
              onClick={() => fetchDashboardData(true)}
              disabled={refreshing}
              className="p-2.5 rounded-xl bg-[#09090b] border border-zinc-800/80 text-zinc-400 hover:text-amber-400 transition-colors cursor-pointer"
              title="تحديث البيانات"
            >
              <RefreshCw className={`w-4 h-4 ${refreshing ? 'animate-spin' : ''}`} />
            </button>

            <button
              type="button"
              onClick={() => setIsChangePasswordModalOpen(true)}
              className="p-2.5 rounded-xl bg-[#09090b] border border-zinc-800/80 text-zinc-400 hover:text-amber-400 transition-colors cursor-pointer"
              title="تغيير كلمة المرور"
            >
              <Key className="w-4 h-4" />
            </button>

            <button
              type="button"
              onClick={logout}
              className="p-2.5 rounded-xl bg-[#09090b] border border-zinc-800/80 text-rose-400 hover:bg-rose-500/10 transition-colors cursor-pointer"
              title="تسجيل الخروج"
            >
              <LogOut className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Mobile Segmented Pill Navigation */}
        <div className="md:hidden mt-3 w-full grid grid-cols-3 gap-1 p-1 bg-[#09090b] border border-zinc-800/90 rounded-2xl">
          {navItems.map((item) => {
            const Icon = item.icon;
            const isSelected = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveTab(item.id)}
                className={`flex items-center justify-center text-center gap-1.5 px-2 py-2 text-xs rounded-xl font-bold transition-all cursor-pointer min-w-0 ${
                  isSelected
                    ? 'bg-amber-500 text-zinc-950 shadow-md shadow-amber-500/20'
                    : 'text-zinc-400 hover:text-zinc-100'
                }`}
              >
                <Icon className="w-3.5 h-3.5 shrink-0" />
                <span className="truncate">{item.label}</span>
              </button>
            );
          })}
        </div>
      </header>

      {/* Main Content Container */}
      <main className="w-full max-w-7xl mx-auto px-4 sm:px-6 py-6 space-y-6 flex-1 overflow-x-hidden">
        {loading ? (
          <div className="space-y-6 animate-pulse">
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
              {[1, 2, 3, 4].map((i) => (
                <div key={i} className="h-24 rounded-2xl bg-[#121215] border border-zinc-800/80" />
              ))}
            </div>
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
              <div className="lg:col-span-7 h-72 rounded-2xl bg-[#121215] border border-zinc-800/80" />
              <div className="lg:col-span-5 h-72 rounded-2xl bg-[#121215] border border-zinc-800/80" />
            </div>
          </div>
        ) : (
          <AnimatePresence mode="wait">
            {/* TAB 1: OVERVIEW (4 KPIs + Asymmetric 2-Column Grid) */}
            {activeTab === 'overview' && (
              <motion.div
                key="trainer-overview"
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -10 }}
                transition={{ duration: 0.2 }}
                className="space-y-6"
              >
                {/* 4 Compact KPI Cards */}
                <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
                  <div className="p-5 rounded-2xl bg-[#121215] border border-zinc-800/80 hover:border-amber-500/30 transition-all flex items-center justify-between">
                    <div>
                      <span className="text-xs text-zinc-400 block">المتدربون النشطون</span>
                      <span className="text-2xl font-extrabold text-amber-400 font-mono mt-1 block">
                        {clientsCount}
                      </span>
                    </div>
                    <div className="w-10 h-10 rounded-xl bg-amber-500/10 border border-amber-500/20 flex items-center justify-center text-amber-400">
                      <Users className="w-5 h-5" />
                    </div>
                  </div>

                  <div className="p-5 rounded-2xl bg-[#121215] border border-zinc-800/80 hover:border-amber-500/30 transition-all flex items-center justify-between">
                    <div>
                      <span className="text-xs text-zinc-400 block">التقييم العام</span>
                      <div className="flex items-baseline gap-1.5 mt-1 font-mono">
                        <span className="text-2xl font-extrabold text-white">
                          {overallKpiAvg !== null ? overallKpiAvg.toFixed(1) : '0.0'}
                        </span>
                        <span className="text-xs text-zinc-500">/ 5.0</span>
                      </div>
                      <div className="flex items-center gap-0.5 mt-1" dir="ltr">
                        {[1, 2, 3, 4, 5].map((s) => (
                          <Star
                            key={s}
                            className={`w-3 h-3 ${
                              scoreNum >= s ? 'text-amber-400 fill-amber-400' : 'text-zinc-700'
                            }`}
                          />
                        ))}
                      </div>
                    </div>
                    <div className="w-10 h-10 rounded-xl bg-amber-500/10 border border-amber-500/20 flex items-center justify-center text-amber-400">
                      <Star className="w-5 h-5" />
                    </div>
                  </div>

                  <div className="p-5 rounded-2xl bg-[#121215] border border-zinc-800/80 hover:border-amber-500/30 transition-all flex items-center justify-between">
                    <div>
                      <span className="text-xs text-zinc-400 block">سنوات الخبرة</span>
                      <span className="text-2xl font-extrabold text-white font-mono mt-1 block">
                        {years} سنوات
                      </span>
                    </div>
                    <div className="w-10 h-10 rounded-xl bg-amber-500/10 border border-amber-500/20 flex items-center justify-center text-amber-400">
                      <Clock className="w-5 h-5" />
                    </div>
                  </div>

                  <div className="p-5 rounded-2xl bg-[#121215] border border-zinc-800/80 hover:border-amber-500/30 transition-all flex items-center justify-between">
                    <div>
                      <span className="text-xs text-zinc-400 block">نظام التعاقد</span>
                      <span className="text-2xl font-extrabold text-white mt-1 block">
                        {salary > 0 ? `${salary.toLocaleString()} ج.م` : 'نِسبة'}
                      </span>
                    </div>
                    <div className="w-10 h-10 rounded-xl bg-amber-500/10 border border-amber-500/20 flex items-center justify-center text-amber-400">
                      <DollarSign className="w-5 h-5" />
                    </div>
                  </div>
                </div>

                {/* Asymmetric 2-Column Dashboard Grid */}
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
                  {/* Right Column (7/12): Active Trainees */}
                  <div className="lg:col-span-7 rounded-2xl bg-[#121215] border border-zinc-800/80 overflow-hidden flex flex-col">
                    <div className="px-6 py-4 border-b border-zinc-800/80 flex items-center justify-between">
                      <h3 className="text-sm font-black text-white flex items-center gap-2">
                        <Users className="w-4 h-4 text-amber-400" />
                        <span>متدربو الكابتن</span>
                      </h3>
                      <button
                        type="button"
                        onClick={() => setActiveTab('clients')}
                        className="text-xs font-bold text-amber-400 hover:text-amber-300 transition-colors cursor-pointer"
                      >
                        عرض الكل ←
                      </button>
                    </div>

                    {recentClients.length === 0 ? (
                      <div className="py-10 px-6 flex flex-col items-center justify-center text-center space-y-2.5 flex-1">
                        <div className="w-12 h-12 rounded-full bg-zinc-900 border border-zinc-800 flex items-center justify-center text-zinc-500">
                          <Users className="w-5 h-5" />
                        </div>
                        <p className="text-xs font-bold text-zinc-300">لا يوجد متدربون مشتركون معك حالياً</p>
                        <p className="text-[11px] text-zinc-500">سيظهر المشتركون الجدد هنا فور تسجيل اشتراكاتهم</p>
                      </div>
                    ) : (
                      <div className="overflow-x-auto gold-scrollbar flex-1">
                        <table className="w-full text-right text-xs text-zinc-300">
                          <thead className="bg-[#16161a] text-zinc-400 font-bold border-b border-zinc-800/80">
                            <tr>
                              <th className="py-3 px-5">المتدرب</th>
                              <th className="py-3 px-5">الباقة</th>
                              <th className="py-3 px-5">المتبقي من الاشتراك</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-zinc-800/60">
                            {recentClients.map((client, idx) => {
                              const endMs = client.endDate ? new Date(client.endDate).getTime() : null;
                              const daysLeft = endMs ? Math.ceil((endMs - Date.now()) / 86400000) : null;
                              return (
                                <tr
                                  key={client.subscriptionId || client.customerId || idx}
                                  className="hover:bg-white/[0.02] transition-colors"
                                >
                                  <td className="py-3.5 px-5">
                                    <div className="flex items-center gap-3">
                                      <div className="w-8 h-8 rounded-full bg-amber-500/15 border border-amber-500/30 flex items-center justify-center text-amber-400 font-black text-xs shrink-0">
                                        {client.name ? client.name.charAt(0).toUpperCase() : 'W'}
                                      </div>
                                      <div>
                                        <p className="font-bold text-white">{client.name}</p>
                                        {client.code && (
                                          <p className="text-[11px] text-zinc-500 font-mono">{client.code}</p>
                                        )}
                                      </div>
                                    </div>
                                  </td>
                                  <td className="py-3.5 px-5 font-medium text-zinc-200">
                                    {client.packageName || 'باقة خاصة'}
                                  </td>
                                  <td className="py-3.5 px-5">
                                    {daysLeft === null ? (
                                      <span className="text-zinc-500">—</span>
                                    ) : daysLeft <= 0 ? (
                                      <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-rose-500/10 text-rose-400 border border-rose-500/20">
                                        منتهي
                                      </span>
                                    ) : daysLeft <= 5 ? (
                                      <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-rose-500/10 text-rose-400 border border-rose-500/20">
                                        باقي {daysLeft} أيام
                                      </span>
                                    ) : (
                                      <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-emerald-500/10 text-emerald-400 border border-emerald-500/20">
                                        باقي {daysLeft} يوم
                                      </span>
                                    )}
                                  </td>
                                </tr>
                              );
                            })}
                          </tbody>
                        </table>
                      </div>
                    )}
                  </div>

                  {/* Left Column (5/12): KPI Summary Card */}
                  <div className="lg:col-span-5 rounded-2xl bg-[#121215] border border-zinc-800/80 p-6 flex flex-col justify-between space-y-5">
                    <div className="flex items-center justify-between">
                      <h3 className="text-sm font-black text-white flex items-center gap-2">
                        <Target className="w-4 h-4 text-amber-400" />
                        <span>ملخص تقييمات الأداء</span>
                      </h3>
                      <button
                        type="button"
                        onClick={() => setActiveTab('kpis')}
                        className="text-xs font-bold text-amber-400 hover:text-amber-300 transition-colors cursor-pointer"
                      >
                        التفاصيل الكاملة ←
                      </button>
                    </div>

                    {/* Circular Gauge */}
                    <div className="flex items-center gap-5 p-4 rounded-xl bg-[#09090b] border border-zinc-800/80">
                      <div className="relative w-24 h-24 flex items-center justify-center shrink-0">
                        <svg className="w-24 h-24 -rotate-90" viewBox="0 0 100 100">
                          <defs>
                            <linearGradient id="overviewKpiRing" x1="0%" y1="0%" x2="100%" y2="100%">
                              <stop offset="0%" stopColor="#f59e0b" />
                              <stop offset="100%" stopColor="#fbbf24" />
                            </linearGradient>
                          </defs>
                          <circle cx="50" cy="50" r={radius} fill="#121215" stroke="#27272a" strokeWidth="7" />
                          <circle
                            cx="50"
                            cy="50"
                            r={radius}
                            fill="transparent"
                            stroke={hasKpiScore ? 'url(#overviewKpiRing)' : '#3f3f46'}
                            strokeWidth="7"
                            strokeLinecap="round"
                            strokeDasharray={circumference}
                            strokeDashoffset={strokeDashoffset}
                            className="transition-all duration-700"
                          />
                        </svg>
                        <div className="absolute inset-0 flex flex-col items-center justify-center font-mono">
                          <span className={`text-xl font-black leading-none ${hasKpiScore ? 'text-amber-400' : 'text-zinc-400'}`}>
                            {scoreNum.toFixed(1)}
                          </span>
                          <span className="text-[10px] text-zinc-500 mt-1">من 5.0</span>
                        </div>
                      </div>

                      <div className="space-y-1.5">
                        <span
                          className={`inline-block text-[11px] font-bold px-2.5 py-0.5 rounded-full border ${
                            hasKpiScore
                              ? 'bg-amber-500/10 text-amber-400 border-amber-500/20'
                              : 'bg-sky-500/10 text-sky-300 border-sky-500/20'
                          }`}
                        >
                          {hasKpiScore ? 'مُقيَّم' : 'لم يُقيَّم بعد'}
                        </span>
                        <p className="text-xs text-zinc-400">
                          {hasKpiScore
                            ? `متوسط التقييم عبر ${topKpis.length} معايير رئيسية`
                            : 'لم يتم تسجيل تقييمات أداء في هذه الفترة'}
                        </p>
                      </div>
                    </div>

                    {/* Top Evaluated KPIs */}
                    <div className="space-y-2.5">
                      {topKpis.length === 0 ? (
                        <div className="py-5 text-center text-xs text-zinc-500 bg-[#09090b] rounded-xl border border-zinc-800/70 flex flex-col items-center gap-1.5">
                          <Award className="w-5 h-5 text-zinc-600" />
                          <span>ستظهر أعلى المعايير تقييماً هنا</span>
                        </div>
                      ) : (
                        topKpis.map((k) => {
                          const kAvg = Number(k.averageScore || 0);
                          const pct = Math.min(100, Math.max(0, (kAvg / 5) * 100));
                          return (
                            <div key={k.kpiId} className="space-y-1">
                              <div className="flex items-center justify-between text-xs">
                                <span className="font-bold text-zinc-200 truncate">{k.name}</span>
                                <span className="font-mono font-bold text-amber-400">{kAvg.toFixed(1)}</span>
                              </div>
                              <div className="h-1.5 w-full rounded-full bg-zinc-800 overflow-hidden">
                                <div
                                  className="h-full rounded-full bg-gradient-to-r from-amber-500 to-yellow-400"
                                  style={{ width: `${pct}%` }}
                                />
                              </div>
                            </div>
                          );
                        })
                      )}
                    </div>
                  </div>
                </div>
              </motion.div>
            )}

            {/* TAB 2: CLIENTS */}
            {activeTab === 'clients' && (
              <motion.div
                key="trainer-clients"
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -10 }}
                transition={{ duration: 0.2 }}
              >
                <TrainerCustomersList
                  trainerId={trainerId}
                  trainerName={trainerName}
                  isEmbedded={true}
                />
              </motion.div>
            )}

            {/* TAB 3: KPI EVALUATIONS */}
            {activeTab === 'kpis' && (
              <motion.div
                key="trainer-kpis"
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -10 }}
                transition={{ duration: 0.2 }}
              >
                <TrainerKpiReports
                  trainer={profile}
                  isEmbedded={true}
                />
              </motion.div>
            )}
          </AnimatePresence>
        )}
      </main>

      {/* Change Password Modal */}
      {isChangePasswordModalOpen && (
        <ChangePasswordModal
          isOpen={isChangePasswordModalOpen}
          onClose={() => setIsChangePasswordModalOpen(false)}
        />
      )}
    </div>
  );
};

export default TrainerMeDashboard;
