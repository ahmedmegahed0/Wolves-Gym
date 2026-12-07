import React, { useState, useEffect, useCallback, useMemo, useRef, lazy, Suspense } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { useNavigate, useLocation } from 'react-router-dom';
import {
  LayoutDashboard,
  Flame,
  KeyRound,
  Users,
  Clock,
  Activity,
  Columns,
  Maximize2,
  User,
  LogOut,
  Key,
  Menu,
  X,
  Crown,
  Sparkles,
  LogIn,
  Layers,
  CheckCircle2,
  ShieldCheck,
  Zap,
  ArrowLeft,
  ChevronRight,
  ChevronLeft,
  PanelRightClose,
  PanelRightOpen,
  Plus,
  Home,
  Dumbbell,
  Target,
  Briefcase,
  Loader2,
  CreditCard,
  DollarSign
} from 'lucide-react';
import wolfLogo from '../assets/logo.png';
import OccupancyCard from './OccupancyCard';
import CheckInForm from './CheckInForm';
import CheckOutForm from './CheckOutForm';
import RecentActivityFeed from './RecentActivityFeed';
import CustomerProfileCard from './customers/CustomerProfileCard';
import { canManageEmployees } from '../services/employeesService';
import { STORAGE_KEYS, customerService, getRoleMeta, hasRole } from '../services/apiClient';
import { hasCapability, probeEndpointPermissions } from '../utils/rolePermissions';
import { useAuth } from '../context/AuthContext';

// Lazy-loaded secondary pages & modals to prevent downloading 100+ files on initial load
const CustomersList = lazy(() => import('./customers/CustomersList'));
const CustomerDashboard = lazy(() => import('./customers/CustomerDashboard'));
const LockersDashboard = lazy(() => import('./lockers/LockersDashboard'));
const PackagesDashboard = lazy(() => import('./packages/PackagesDashboard'));
const TrainersAdminManagement = lazy(() => import('./trainers/TrainersAdminManagement'));
const KpisManagement = lazy(() => import('./kpis/KpisManagement'));
const StaffDirectoryPage = lazy(() => import('./employees/StaffDirectoryPage'));
const CurrentlyInGymPage = lazy(() => import('./dashboard/CurrentlyInGymPage'));
const TodayAttendancesPage = lazy(() => import('./dashboard/TodayAttendancesPage'));
const OccupiedLockersPage = lazy(() => import('./dashboard/OccupiedLockersPage'));
const PendingSubscriptionsPage = lazy(() => import('./dashboard/PendingSubscriptionsPage'));
const CreateSubscriptionView = lazy(() => import('./subscriptions/CreateSubscriptionView'));
const UserProfileSettingsModal = lazy(() => import('./profile/UserProfileSettingsModal'));
const ChangePasswordModal = lazy(() => import('./auth/ChangePasswordModal'));

const LiveClockBadge = React.memo(() => {
  const [time, setTime] = useState(() => new Date());
  useEffect(() => {
    const timer = setInterval(() => setTime(new Date()), 1000);
    return () => clearInterval(timer);
  }, []);

  return (
    <div className="flex items-center gap-2 px-2.5 sm:px-3 py-1.5 rounded-xl bg-zinc-900/90 border border-zinc-800 text-xs font-mono text-zinc-300">
      <Clock className="w-3.5 h-3.5 text-amber-400" />
      <span className="font-cairo font-bold hidden sm:inline">
        {time.toLocaleDateString('ar-EG', { weekday: 'short', day: 'numeric', month: 'short' })}
      </span>
      <span className="text-zinc-600 hidden sm:inline">|</span>
      <span className="text-amber-400 font-black">
        {time.toLocaleTimeString('ar-EG', { hour: '2-digit', minute: '2-digit', second: '2-digit' })}
      </span>
    </div>
  );
});

export const AttendanceDashboard = ({ initialSection }) => {
  const navigate = useNavigate();
  const location = useLocation();

  const {
    isAuthenticated,
    user,
    logout,
    hasPermission,
    hasAnyPermission,
    setActiveAuthView,
    isChangePasswordModalOpen,
    setIsChangePasswordModalOpen,
    isProfileSettingsModalOpen,
    setIsProfileSettingsModalOpen
  } = useAuth();

  const roleMeta = getRoleMeta(user?.role);
  const isOperationManager =
    hasRole(user, 'OperationManager') ||
    roleMeta.role === 'OperationManager' ||
    user?.role === 'OperationManager';
  const isManager = hasRole(user, 'Manager') || roleMeta.role === 'Manager' || user?.role === 'Manager';
  const isSuperAdmin =
    hasRole(user, 'SuperAdmin') ||
    hasRole(user, 'Admin') ||
    roleMeta.role === 'SuperAdmin' ||
    user?.role === 'SuperAdmin';
  const isReception =
    hasRole(user, 'Receptionist') ||
    hasRole(user, 'Reception') ||
    roleMeta.role === 'Receptionist' ||
    user?.role === 'Reception' ||
    user?.role === 'Receptionist';
  const isCustomer = roleMeta.role === 'Customer';
  const isTrainer = roleMeta.role === 'Trainer';
  const isGator = roleMeta.role === 'Gator';

  // Portal title badge according to role
  const portalSubtitle = isSuperAdmin
    ? 'SUPER ADMIN'
    : isManager
      ? 'GYM MANAGEMENT'
      : isOperationManager
        ? 'OPERATIONS'
        : 'GYM RECEPTION';

  // Capability-gated sub-tabs for Subscriptions Hub & Team Hub using central ROLE_CAPABILITIES
  const allowedSubscriptionsTabs = React.useMemo(() => {
    const tabs = [];
    if (hasCapability(user, 'subscriptions')) {
      tabs.push({ id: 'subscriptions', label: 'إدارة الاشتراكات', icon: CreditCard });
    }
    if (hasCapability(user, 'financialSummary')) {
      tabs.push({ id: 'financial', label: 'الخزينة والملخص المالي', icon: DollarSign });
    }
    if (hasCapability(user, 'packagesManagement')) {
      tabs.push({ id: 'packages', label: 'إدارة الباقات', icon: Crown });
    }
    return tabs;
  }, [user]);

  const allowedTeamTabs = React.useMemo(() => {
    const tabs = [];
    if (hasCapability(user, 'staffDirectory')) {
      tabs.push({ id: 'all', label: 'كل الفريق والصلاحيات', icon: Users });
    }
    if (hasCapability(user, 'employees')) {
      tabs.push({ id: 'employees', label: 'الموظفون والرواتب', icon: Briefcase });
    }
    if (hasCapability(user, 'trainers')) {
      tabs.push({ id: 'trainers', label: 'كتيبة المدربين', icon: Dumbbell });
    }
    if (hasCapability(user, 'kpis')) {
      tabs.push({ id: 'kpis', label: 'مؤشرات الأداء (KPIs)', icon: Target });
    }
    if (hasCapability(user, 'staffDirectory')) {
      tabs.push({ id: 'admin-only', label: 'إداريون بدون راتب', icon: ShieldCheck });
    }
    return tabs;
  }, [user]);

  const canCreateSubscription = hasCapability(user, 'subscriptionsCreate');
  const canPerformAttendanceActions = hasCapability(user, 'attendanceActions');
  const canAccessLockers = hasCapability(user, 'lockers');
  const canAccessKpis = hasCapability(user, 'kpis');
  const canAccessTeamHub = hasCapability(user, 'teamHub');
  const canAccessEmployees = hasCapability(user, 'employees') || canManageEmployees(user);

  // 4 Main Sidebar Modules: 'overview' | 'operations' | 'subscriptions-hub' | 'team-hub'
  // (plus drill-down views: 'currently-in-gym' | 'today-attendances' | 'occupied-lockers' | 'pending-subscriptions')
  const [mainTab, setMainTab] = useState(() => {
    if (isTrainer) return 'operations';
    if (isGator) return 'operations';
    if (initialSection === 'cards' || initialSection === 'overview') return 'overview';
    if (['attendance', 'lockers', 'customers', 'operations'].includes(initialSection)) return 'operations';
    if (['packages', 'subscriptions', 'subscriptions-hub'].includes(initialSection)) return 'subscriptions-hub';
    if (['employees', 'trainers', 'kpis', 'team-hub'].includes(initialSection)) return 'team-hub';
    if (location.pathname === '/customers' || location.pathname.includes('/lockers') || location.pathname.includes('/attendance')) return 'operations';
    if (location.pathname.includes('/packages') || location.pathname.includes('/subscriptions')) return 'subscriptions-hub';
    if (location.pathname.includes('/kpis') || location.pathname.includes('/employees')) return 'team-hub';
    return 'overview';
  });

  // Sub-tabs state for each grouped hub
  const [operationsSubTab, setOperationsSubTab] = useState(() => {
    if (isTrainer || location.pathname === '/customers' || initialSection === 'customers') return 'customers';
    if (location.pathname.includes('/lockers') || initialSection === 'lockers') return 'lockers';
    return 'attendance';
  });

  const [subscriptionsSubTab, setSubscriptionsSubTab] = useState(() => {
    if ((location.pathname.includes('/packages') && !location.pathname.includes('/subscriptions')) && hasCapability(user, 'packagesManagement')) {
      return 'packages';
    }
    return allowedSubscriptionsTabs[0]?.id || 'subscriptions';
  });

  const [teamSubTab, setTeamSubTab] = useState(() => {
    if ((location.pathname.includes('/kpis') || initialSection === 'kpis') && hasCapability(user, 'kpis')) return 'kpis';
    if (initialSection === 'trainers' && hasCapability(user, 'trainers')) return 'trainers';
    return allowedTeamTabs[0]?.id || 'employees';
  });

  // Auto-select first allowed sub-tab if current sub-tab is not permitted
  useEffect(() => {
    if (allowedSubscriptionsTabs.length > 0 && !allowedSubscriptionsTabs.some((t) => t.id === subscriptionsSubTab)) {
      setSubscriptionsSubTab(allowedSubscriptionsTabs[0].id);
    }
  }, [allowedSubscriptionsTabs, subscriptionsSubTab]);

  useEffect(() => {
    if (allowedTeamTabs.length > 0 && !allowedTeamTabs.some((t) => t.id === teamSubTab)) {
      setTeamSubTab(allowedTeamTabs[0].id);
    }
  }, [allowedTeamTabs, teamSubTab]);

  useEffect(() => {
    if (!canAccessLockers && operationsSubTab === 'lockers') {
      setOperationsSubTab('attendance');
    }
  }, [canAccessLockers, operationsSubTab]);

  // One-time console capability audit when logged in as OperationManager
  useEffect(() => {
    if (isOperationManager && !window.__gymOpManagerProbed) {
      window.__gymOpManagerProbed = true;
      probeEndpointPermissions();
    }
  }, [isOperationManager]);

  const navigateToModule = useCallback((tab, subTab = null) => {
    setMainTab(tab);
    if (tab === 'operations' && subTab) setOperationsSubTab(subTab);
    if (tab === 'subscriptions-hub' && subTab) setSubscriptionsSubTab(subTab);
    if (tab === 'team-hub' && subTab) setTeamSubTab(subTab);
  }, []);

  // Collapsible sidebar state (persisted in localStorage)
  const [isCollapsed, setIsCollapsed] = useState(() => {
    try {
      return localStorage.getItem('gym_sidebar_collapsed') === 'true';
    } catch {
      return false;
    }
  });

  const toggleSidebar = () => {
    setIsCollapsed((prev) => {
      const next = !prev;
      try {
        localStorage.setItem('gym_sidebar_collapsed', String(next));
      } catch { }
      return next;
    });
  };

  const [pendingCount, setPendingCount] = useState(0);
  const [showProfileModal, setShowProfileModal] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  // New Subscription Modal States
  const [isSubscriptionModalOpen, setIsSubscriptionModalOpen] = useState(false);
  const [subscriptionModalCustomer, setSubscriptionModalCustomer] = useState(null);
  const [subscriptionModalPackage, setSubscriptionModalPackage] = useState(null);

  const handleOpenNewSubscription = (customer = null, pkg = null) => {
    setSubscriptionModalCustomer(customer);
    setSubscriptionModalPackage(pkg);
    setIsSubscriptionModalOpen(true);
  };

  // Sync with route changes
  useEffect(() => {
    if (!initialSection) return;
    if (initialSection === 'cards' || initialSection === 'overview') {
      setMainTab('overview');
    } else if (['attendance', 'lockers', 'customers', 'operations'].includes(initialSection)) {
      setMainTab('operations');
      if (initialSection !== 'operations') setOperationsSubTab(initialSection);
    } else if (['packages', 'subscriptions', 'subscriptions-hub'].includes(initialSection)) {
      setMainTab('subscriptions-hub');
      if (initialSection !== 'subscriptions-hub') setSubscriptionsSubTab(initialSection);
    } else if (['employees', 'trainers', 'kpis', 'team-hub'].includes(initialSection)) {
      setMainTab('team-hub');
      setTeamSubTab(initialSection === 'employees' || initialSection === 'team-hub' ? 'all' : initialSection);
    } else {
      setMainTab(initialSection);
    }
  }, [initialSection]);

  const [refreshTrigger, setRefreshTrigger] = useState(0);
  const [currentOccupancy, setCurrentOccupancy] = useState(0);
  const handleOccupancyUpdated = useCallback((count) => {
    setCurrentOccupancy(count);
  }, []);

  // Check pending subscription/member requests on initial mount or when user actions trigger refresh
  useEffect(() => {
    let isMounted = true;
    const fetchPending = async () => {
      try {
        const res = await customerService.getCustomers({ approvalStatus: 0, pageSize: 1 });
        if (isMounted) {
          setPendingCount(res.totalCount || 0);
        }
      } catch (e) {
        console.warn('Pending badge fetch error:', e);
      }
    };

    fetchPending();

    return () => {
      isMounted = false;
    };
  }, [refreshTrigger]);

  // On mobile, always use 'tabs' view mode
  const [activeTab, setActiveTab] = useState('check-in');
  const [viewMode, setViewMode] = useState('split');

  // Activity stream
  const [activities, setActivities] = useState(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEYS.ACTIVITY_LOG);
      return saved ? JSON.parse(saved) : [];
    } catch {
      return [];
    }
  });

  // Track active members inside currently
  const [activeMembers, setActiveMembers] = useState(() => {
    try {
      const saved = localStorage.getItem('gym_active_members');
      return saved ? JSON.parse(saved) : [];
    } catch {
      return [];
    }
  });

  // Save activities to localStorage
  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.ACTIVITY_LOG, JSON.stringify(activities.slice(0, 50)));
      localStorage.setItem('gym_active_members', JSON.stringify(activeMembers));
    } catch (e) {
      console.error('Failed to sync storage:', e);
    }
  }, [activities, activeMembers]);

  // Handler for successful Check-In
  const handleCheckInSuccess = (eventData) => {
    const newActivity = {
      id: Date.now() + Math.random().toString(36).substring(2, 6),
      code: eventData.code,
      lockerId: eventData.lockerId,
      lockerNumber: eventData.lockerNumber,
      timestamp: eventData.timestamp,
      type: 'check-in',
    };
    setActivities((prev) => [newActivity, ...prev]);

    setActiveMembers((prev) => {
      const filtered = prev.filter((m) => m.code !== eventData.code);
      return [
        {
          code: eventData.code,
          lockerId: eventData.lockerId,
          lockerNumber: eventData.lockerNumber,
          checkInTime: eventData.timestamp,
        },
        ...filtered,
      ];
    });

    setRefreshTrigger((prev) => prev + 1);
  };

  // Handler for successful Check-Out
  const handleCheckOutSuccess = (eventData) => {
    const newActivity = {
      id: Date.now() + Math.random().toString(36).substring(2, 6),
      code: eventData.code,
      timestamp: eventData.timestamp,
      type: 'check-out',
    };
    setActivities((prev) => [newActivity, ...prev]);

    setActiveMembers((prev) => prev.filter((m) => m.code !== eventData.code));

    setRefreshTrigger((prev) => prev + 1);
  };

  const handleClearActivities = () => {
    setActivities([]);
    localStorage.removeItem(STORAGE_KEYS.ACTIVITY_LOG);
  };

  const handleSelectMemberForCheckout = (memberCode) => {
    navigateToModule('operations', 'attendance');
    setActiveTab('check-out');
    setTimeout(() => {
      const checkoutEl = document.getElementById('checkout-panel');
      if (checkoutEl) {
        checkoutEl.scrollIntoView({ behavior: 'smooth', block: 'center' });
      }
    }, 100);
  };

  // Stats calculation
  const totalCheckInsToday = activities.filter((a) => a.type === 'check-in').length;
  const occupiedLockerCount = activeMembers.filter((m) => m.lockerId).length;

  // Streamlined 4-Item Sidebar Navigation (+ Home)
  const navItems = [
    {
      id: 'overview',
      label: 'نظرة عامة',
      icon: LayoutDashboard,
      badge: null,
    },
    {
      id: 'operations',
      label: 'الاستقبال والعمليات',
      icon: Activity,
      badge: currentOccupancy > 0 ? `${currentOccupancy}` : pendingCount > 0 ? `${pendingCount}` : null,
      badgeColor: 'bg-amber-400 text-black',
    },
    {
      id: 'subscriptions-hub',
      label: 'الباقات والاشتراكات',
      icon: Crown,
      badge: null,
    },
    ...(canAccessTeamHub
      ? [
          {
            id: 'team-hub',
            label: 'فريق العمل والأداء',
            icon: Briefcase,
            badge: null,
          },
        ]
      : []),
    // Guaranteed to always be the last navigation item
    {
      id: 'home',
      label: 'الصفحة الرئيسية',
      icon: Home,
      badge: null,
      isExternalLink: true,
      onClick: () => navigate('/'),
    },
  ];

  const activeNavItem = useMemo(() => {
    switch (mainTab) {
      case 'currently-in-gym':
        return { label: 'الوحوش في الجيم الآن', icon: Users };
      case 'today-attendances':
        return { label: 'سجل دخول اليوم', icon: Activity };
      case 'occupied-lockers':
        return { label: 'اللوكرات المشغولة حالياً', icon: KeyRound };
      case 'pending-subscriptions':
        return { label: 'طلبات عضوية غير مفعلة', icon: ShieldCheck };
      default:
        return navItems.find((item) => item.id === mainTab) || navItems[0];
    }
  }, [mainTab, navItems]);

  return (
    <div dir="rtl" className="min-h-screen bg-black bg-wolf-mesh text-zinc-100 font-cairo flex relative overflow-x-hidden">

      {/* ============================================================== */}
      {/* 1. RIGHT SIDEBAR (الشريط الجانبي الأيمن الفاخر - Desktop)       */}
      {/* ============================================================== */}
      <aside
        className={`hidden md:flex fixed inset-y-0 right-0 z-40 bg-[#09090c]/95 border-l border-amber-500/20 backdrop-blur-2xl flex-col justify-between p-3.5 shadow-[0_0_40px_rgba(0,0,0,0.85)] transition-all duration-300 ease-in-out select-none ${isCollapsed ? 'w-20' : 'w-64 lg:w-72'
          }`}
      >
        {/* Subtle Ambient Gold Gradient in Sidebar */}
        <div className="absolute top-0 right-0 left-0 h-40 bg-gradient-to-b from-amber-500/10 via-amber-500/0 to-transparent pointer-events-none" />

        {/* Floating Collapse / Expand Edge Toggle Button */}
        <button
          type="button"
          onClick={toggleSidebar}
          className="absolute -left-3.5 top-7 z-50 w-7 h-7 rounded-full bg-[#121216] border border-amber-500/50 text-amber-400 hover:bg-amber-500 hover:text-black shadow-[0_0_12px_rgba(245,158,11,0.5)] flex items-center justify-center transition-all cursor-pointer hover:scale-110 active:scale-95 group"
          title={isCollapsed ? 'توسيع القائمة' : 'طي القائمة'}
        >
          {isCollapsed ? <ChevronLeft className="w-4 h-4 transition-transform group-hover:-translate-x-0.5" /> : <ChevronRight className="w-4 h-4 transition-transform group-hover:translate-x-0.5" />}
        </button>

        <div className="relative z-10">
          {/* Brand Header (Static, No navigation on logo click) */}
          <div className={`flex items-center gap-3 px-1 py-2 mb-5 border-b border-amber-500/15 transition-all select-none ${isCollapsed ? 'justify-center' : 'justify-between'
            }`}>
            <div
              className={`flex items-center gap-3 min-w-0 ${isCollapsed ? 'justify-center' : ''}`}
            >
              <div className="relative shrink-0">
                <div className="relative flex items-center justify-center w-11 h-11 rounded-2xl bg-gradient-to-b from-zinc-900 to-black border border-amber-500/30 overflow-hidden p-1.5 shadow-sm">
                  <img
                    src={wolfLogo}
                    alt="WOLVES"
                    className="w-full h-full object-contain filter drop-shadow-[0_0_6px_rgba(245,158,11,0.4)]"
                  />
                </div>
              </div>

              {!isCollapsed && (
                <div className="min-w-0">
                  <h1 className="text-sm font-black tracking-wider text-transparent bg-clip-text bg-gradient-to-r from-amber-400 via-yellow-300 to-amber-500 truncate">
                    WOLVES
                  </h1>
                  <p className="text-[10px] text-zinc-400 font-semibold truncate font-mono">
                    {portalSubtitle}
                  </p>
                </div>
              )}
            </div>

            {/* Quick Header Toggle Button when Expanded */}
            {!isCollapsed && (
              <button
                type="button"
                onClick={toggleSidebar}
                className="p-1.5 rounded-xl text-zinc-500 hover:text-amber-400 hover:bg-zinc-900/80 border border-transparent hover:border-zinc-800 transition-colors"
                title="طي القائمة"
              >
                <PanelRightClose className="w-4 h-4" />
              </button>
            )}
          </div>

          {/* Navigation Items List */}
          <nav className="space-y-1.5" aria-label="أقسام النظام الرئيسية">

            {navItems.map((item) => {
              const Icon = item.icon;
              const isActive = mainTab === item.id;
              return (
                <div key={item.id} className="relative group">
                  <button
                    type="button"
                    onClick={item.onClick ? item.onClick : () => setMainTab(item.id)}
                    className={`w-full text-right rounded-2xl flex items-center transition-all duration-200 relative overflow-hidden cursor-pointer ${isCollapsed ? 'justify-center p-2.5' : 'justify-between px-3.5 py-2.5'
                      } ${isActive && !item.isExternalLink
                        ? 'bg-amber-500/10 border border-amber-500/25 text-amber-300 font-bold'
                        : 'text-zinc-400 hover:text-zinc-200 hover:bg-zinc-900/60 border border-transparent font-medium'
                      }`}
                  >
                    {/* Active Indicator Bar */}
                    {isActive && !item.isExternalLink && (
                      <div className="absolute right-0 top-1/2 -translate-y-1/2 w-1 h-5 rounded-l-full bg-amber-400" />
                    )}

                    <div className={`flex items-center gap-3 min-w-0 ${isCollapsed ? 'justify-center' : ''}`}>
                      <div className={`p-2 rounded-xl transition-all duration-200 flex-shrink-0 ${isActive
                          ? 'bg-amber-500/20 text-amber-400 border border-amber-500/30'
                          : 'bg-zinc-900 text-zinc-400 border border-white/5 group-hover:text-zinc-200 group-hover:bg-zinc-800'
                        }`}>
                        <Icon className="w-4 h-4" />
                      </div>

                      {!isCollapsed && (
                        <span className={`text-xs truncate ${isActive ? 'text-white font-bold' : 'text-zinc-300'}`}>
                          {item.label}
                        </span>
                      )}
                    </div>

                    {/* Badge when expanded */}
                    {!isCollapsed && item.badge && (
                      <span className={`text-[10px] font-mono font-black min-w-[20px] h-5 px-1.5 rounded-full flex items-center justify-center flex-shrink-0 ${isActive
                          ? 'bg-amber-400 text-black shadow-[0_0_8px_rgba(245,158,11,0.6)]'
                          : (item.badgeColor || 'bg-amber-500/20 text-amber-400 border border-amber-500/30')
                        }`}>
                        {item.badge}
                      </span>
                    )}

                    {/* Badge pulse dot when collapsed */}
                    {isCollapsed && item.badge && (
                      <span className="absolute top-2 left-2 w-2 h-2 rounded-full bg-amber-400 shadow-[0_0_8px_rgba(245,158,11,0.9)] animate-pulse" />
                    )}
                  </button>

                  {/* Floating Luxury Tooltip in Collapsed Mode */}
                  {isCollapsed && (
                    <div className="absolute right-full mr-3 top-1/2 -translate-y-1/2 px-3 py-1.5 rounded-xl bg-zinc-950/95 border border-amber-500/40 text-amber-300 text-xs font-bold whitespace-nowrap shadow-2xl opacity-0 pointer-events-none group-hover:opacity-100 group-hover:pointer-events-auto transition-all duration-200 z-50 flex items-center gap-2">
                      <span>{item.label}</span>
                      {item.badge && (
                        <span className="px-1.5 py-0.5 rounded-md bg-amber-500/20 text-amber-400 text-[10px] font-mono">
                          {item.badge}
                        </span>
                      )}
                    </div>
                  )}
                </div>
              );
            })}
          </nav>
        </div>

        {/* Sidebar Footer User Card */}
        <div className={`relative z-10 pt-3 border-t border-white/10 ${isCollapsed ? 'flex flex-col items-center gap-2' : 'space-y-2'}`}>
          {isAuthenticated ? (
            isCollapsed ? (
              <div className="flex flex-col items-center gap-2">
                <div className="relative group">
                  <button
                    type="button"
                    onClick={() => setIsProfileSettingsModalOpen(true)}
                    className="w-9 h-9 rounded-xl bg-zinc-900 text-zinc-300 border border-white/10 flex items-center justify-center font-bold text-xs font-mono hover:text-amber-400 hover:border-amber-500/30 transition-all cursor-pointer"
                    title={user?.name || 'الملف الشخصي'}
                  >
                    {user?.name ? user.name.slice(0, 1).toUpperCase() : 'W'}
                  </button>
                  <span className="absolute -top-0.5 -right-0.5 w-2 h-2 rounded-full bg-emerald-500 border-2 border-black" />

                  {/* Tooltip */}
                  <div className="absolute right-full mr-3 top-1/2 -translate-y-1/2 px-3 py-1.5 rounded-xl bg-zinc-950 border border-white/10 text-zinc-200 text-xs font-bold whitespace-nowrap shadow-xl opacity-0 pointer-events-none group-hover:opacity-100 group-hover:pointer-events-auto transition-all duration-200 z-50">
                    {user?.name || roleMeta.label}
                  </div>
                </div>

                <button
                  type="button"
                  onClick={logout}
                  className="p-1.5 text-zinc-500 hover:text-rose-400 hover:bg-rose-500/10 rounded-lg transition-colors cursor-pointer"
                  title="تسجيل الخروج"
                >
                  <LogOut className="w-4 h-4" />
                </button>
              </div>
            ) : (
              <div className="flex items-center justify-between bg-zinc-900/60 border border-white/10 rounded-2xl p-2.5 transition-colors hover:border-white/20">
                <button
                  type="button"
                  onClick={() => setIsProfileSettingsModalOpen(true)}
                  className="flex items-center gap-2.5 min-w-0 text-right group flex-1 cursor-pointer"
                  title="فتح الملف الشخصي وتعديل الحساب"
                >
                  <div className="relative flex-shrink-0">
                    <div className="w-8 h-8 rounded-xl bg-zinc-800 text-zinc-300 border border-white/10 flex items-center justify-center font-bold text-xs font-mono group-hover:text-amber-400 group-hover:border-amber-500/30 transition-colors">
                      {user?.name ? user.name.slice(0, 1).toUpperCase() : 'W'}
                    </div>
                    <span className="absolute -top-0.5 -right-0.5 w-2 h-2 rounded-full bg-emerald-500 border border-black" />
                  </div>
                  <div className="min-w-0 truncate">
                    <span className="text-xs font-bold text-zinc-200 block truncate group-hover:text-amber-400 transition-colors">
                      {user?.name || roleMeta.label}
                    </span>
                    <span className="text-[10px] text-zinc-500 block truncate font-medium">
                      {roleMeta.fullTitle || 'موظف استقبال'}
                    </span>
                  </div>
                </button>

                <button
                  type="button"
                  onClick={logout}
                  className="p-1.5 text-zinc-500 hover:text-rose-400 hover:bg-rose-500/10 rounded-lg transition-colors flex-shrink-0 cursor-pointer"
                  title="تسجيل الخروج"
                >
                  <LogOut className="w-4 h-4" />
                </button>
              </div>
            )
          ) : (
            <button
              type="button"
              onClick={() => setActiveAuthView('login')}
              className={`w-full py-2.5 rounded-xl bg-gradient-to-r from-amber-500 to-yellow-500 text-black text-xs font-black shadow-gold-glow flex items-center justify-center gap-2 ${isCollapsed ? 'px-0' : ''
                }`}
              title="تسجيل الدخول"
            >
              <LogIn className="w-4 h-4" />
              {!isCollapsed && <span>تسجيل الدخول</span>}
            </button>
          )}
        </div>
      </aside>

      {/* ============================================================== */}
      {/* 2. MOBILE DRAWER SIDEBAR                                       */}
      {/* ============================================================== */}
      <AnimatePresence>
        {mobileMenuOpen && (
          <>
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setMobileMenuOpen(false)}
              className="fixed inset-0 bg-black/80 backdrop-blur-sm z-50 md:hidden"
            />
            <motion.aside
              initial={{ x: '100%' }}
              animate={{ x: 0 }}
              exit={{ x: '100%' }}
              transition={{ type: 'spring', damping: 25, stiffness: 280 }}
              className="fixed top-0 right-0 bottom-0 z-50 w-72 bg-[#0d0d10] border-l border-amber-500/20 p-4 flex flex-col justify-between md:hidden shadow-2xl"
            >
              <div>
                <div className="flex items-center justify-between pb-4 mb-4 border-b border-zinc-800">
                  <div
                    className="flex items-center gap-2.5 select-none"
                  >
                    <img src={wolfLogo} alt="WOLVES" className="w-8 h-8 object-contain" />
                    <div>
                      <span className="text-sm font-black text-amber-400 block leading-tight">WOLVES</span>
                      <span className="text-[9px] text-zinc-400 font-mono font-semibold block">{portalSubtitle}</span>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => setMobileMenuOpen(false)}
                    className="p-1.5 text-zinc-400 hover:text-white rounded-lg hover:bg-zinc-800"
                  >
                    <X className="w-5 h-5" />
                  </button>
                </div>

                <nav className="space-y-1.5">
                  {navItems.map((item) => {
                    const Icon = item.icon;
                    const isActive = mainTab === item.id;
                    return (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => {
                          setMobileMenuOpen(false);
                          if (item.onClick) {
                            item.onClick();
                          } else {
                            setMainTab(item.id);
                          }
                        }}
                        className={`w-full text-right p-3 rounded-2xl flex items-center justify-between transition-all ${isActive && !item.isExternalLink
                            ? 'bg-gradient-to-r from-amber-500 to-amber-600 text-black font-black'
                            : 'text-zinc-400 hover:text-white hover:bg-zinc-900 font-bold'
                          }`}
                      >
                        <div className="flex items-center gap-3">
                          <Icon className="w-4 h-4" />
                          <span className="text-xs">{item.label}</span>
                        </div>
                        {item.badge && (
                          <span className="text-[10px] px-2 py-0.5 rounded-full bg-black/40 text-current">
                            {item.badge}
                          </span>
                        )}
                      </button>
                    );
                  })}
                </nav>
              </div>

              {isAuthenticated && (
                <div className="pt-4 border-t border-zinc-800 flex items-center justify-between">
                  <button
                    type="button"
                    onClick={() => {
                      setMobileMenuOpen(false);
                      setIsProfileSettingsModalOpen(true);
                    }}
                    className="flex items-center gap-2.5 text-right hover:text-amber-400 transition-colors cursor-pointer group"
                    title="تعديل البيانات الشخصية"
                  >
                    <div className="w-8 h-8 rounded-xl bg-gradient-to-br from-amber-400 to-yellow-500 text-black flex items-center justify-center font-black text-xs font-mono group-hover:scale-105 transition-transform">
                      {user?.name ? user.name.slice(0, 1).toUpperCase() : 'W'}
                    </div>
                    <div>
                      <span className="text-xs font-bold text-white block group-hover:text-amber-400 transition-colors">
                        {user?.name || 'حسابي'}
                      </span>
                      <span className="text-[10px] text-amber-400/90 font-mono">
                        تعديل الحساب 🐺
                      </span>
                    </div>
                  </button>
                  <button
                    type="button"
                    onClick={logout}
                    className="p-2 text-zinc-400 hover:text-rose-400 hover:bg-rose-500/10 rounded-xl transition-colors cursor-pointer"
                    title="تسجيل الخروج"
                  >
                    <LogOut className="w-4 h-4" />
                  </button>
                </div>
              )}
            </motion.aside>
          </>
        )}
      </AnimatePresence>

      {/* ============================================================== */}
      {/* 3. MAIN CONTENT CONTAINER (مساحة المحتوى الرئيسية)             */}
      {/* ============================================================== */}
      <div
        className={`flex-1 min-h-screen flex flex-col transition-all duration-300 ease-in-out ${isCollapsed ? 'mr-0 md:mr-20' : 'mr-0 md:mr-64 lg:mr-72'
          }`}
      >
        {/* Top Header Bar: Clean Breadcrumb + Clock */}
        <header className="sticky top-0 z-30 wolf-glass bg-zinc-950/90 border-b border-amber-500/20 backdrop-blur-2xl">
          <div className="max-w-7xl mx-auto px-3 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-4">

            {/* Right: Hamburger on mobile + Sidebar toggle shortcut + Breadcrumb */}
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={() => setMobileMenuOpen(true)}
                className="md:hidden p-2 rounded-xl bg-zinc-900 text-amber-400 border border-amber-500/30 hover:bg-zinc-800 transition-colors"
                title="القائمة الجانبية"
              >
                <Menu className="w-5 h-5" />
              </button>

              <button
                type="button"
                onClick={toggleSidebar}
                className="hidden md:flex p-2 rounded-xl text-zinc-400 hover:text-amber-400 hover:bg-zinc-900 border border-zinc-800 transition-colors"
                title={isCollapsed ? 'توسيع القائمة الجانبية' : 'طي القائمة الجانبية'}
              >
                {isCollapsed ? <PanelRightOpen className="w-4 h-4" /> : <PanelRightClose className="w-4 h-4" />}
              </button>

              <div className="flex items-center gap-2">
                <span className="text-xs text-zinc-500 font-bold hidden sm:inline">لوحة التحكم</span>
                <span className="text-zinc-600 hidden sm:inline">/</span>
                <span className="text-xs sm:text-sm font-black text-amber-400 flex items-center gap-1.5">
                  {activeNavItem?.icon && <activeNavItem.icon className="w-4 h-4 text-amber-400" />}
                  {activeNavItem?.label}
                </span>
              </div>
            </div>

            {/* Left: Home Button + Packages-only New Subscription Button + Live Clock */}
            {/* Left: Packages-only New Subscription Button + Live Clock */}
            <div className="flex items-center gap-2 sm:gap-2.5">
              {/* Show '+ تسجيل اشتراك جديد' only inside Subscriptions Hub and if user has create permission */}
              {mainTab === 'subscriptions-hub' && canCreateSubscription && (
                <button
                  type="button"
                  onClick={() => handleOpenNewSubscription()}
                  className="flex items-center gap-1.5 px-3 sm:px-3.5 py-1.5 rounded-xl bg-gradient-to-r from-amber-600/90 to-yellow-600/90 hover:from-amber-500 hover:to-yellow-500 text-black text-xs font-semibold shadow-sm transition-all active:scale-95 cursor-pointer"
                  title="تسجيل اشتراك جديد بالصالة"
                >
                  <Plus className="w-3.5 h-3.5 stroke-[2.5]" />
                  <span className="hidden sm:inline">تسجيل اشتراك جديد</span>
                  <span className="sm:hidden">اشتراك جديد</span>
                </button>
              )}

              <LiveClockBadge />
            </div>
          </div>
        </header>

        {/* Main Body */}
        <main className="max-w-7xl mx-auto w-full px-3 sm:px-6 lg:px-8 py-4 sm:py-6 space-y-6">
          <Suspense
            fallback={
              <div className="flex flex-col items-center justify-center py-24 text-center">
                <Loader2 className="w-8 h-8 animate-spin text-amber-400 mb-2" />
                <span className="text-xs text-zinc-500 font-semibold">جاري تحميل القسم...</span>
              </div>
            }
          >
            <AnimatePresence mode="wait">

            {isSubscriptionModalOpen ? (
              <motion.div
                key="create-subscription-view"
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -12 }}
                transition={{ duration: 0.2 }}
              >
                <CreateSubscriptionView
                  initialCustomer={subscriptionModalCustomer}
                  initialPackage={subscriptionModalPackage}
                  onClose={() => {
                    setIsSubscriptionModalOpen(false);
                    setSubscriptionModalCustomer(null);
                    setSubscriptionModalPackage(null);
                  }}
                  onSuccess={() => {
                    setRefreshTrigger((p) => p + 1);
                  }}
                />
              </motion.div>
            ) : (
              <>
            {/* ======================================================== */}
            {/* VIEW 1: OVERVIEW (نظرة عامة)                              */}
            {/* ======================================================== */}
            {mainTab === 'overview' && (
              <motion.div
                key="cards-view"
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -12 }}
                transition={{ duration: 0.2 }}
                className="space-y-6"
              >
                {/* 4 Metric Quick Stat Cards */}
                <section aria-label="كروت الإحصائيات العامة" className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-5">
                  {/* Card 1: Currently In Gym */}
                  <div
                    role="button"
                    tabIndex={0}
                    onClick={() => setMainTab('currently-in-gym')}
                    onKeyDown={(e) => e.key === 'Enter' && setMainTab('currently-in-gym')}
                    className="wolf-glass rounded-2xl sm:rounded-3xl p-4 sm:p-5 border border-amber-500/25 hover:border-amber-500/70 transition-all flex items-center gap-3 sm:gap-4 group cursor-pointer hover:scale-[1.02] active:scale-[0.98] relative overflow-hidden"
                    title="اضغط لعرض قائمة الأعضاء المتواجدين في الجيم الآن بالتفصيل وخيار الخروج الفوري"
                  >
                    <div className="absolute top-0 right-0 left-0 h-0.5 bg-gradient-to-r from-amber-500/0 via-amber-400 to-amber-500/0 opacity-0 group-hover:opacity-100 transition-opacity" />
                    <div className="p-3 sm:p-3.5 rounded-xl sm:rounded-2xl bg-zinc-900 border border-amber-500/30 text-amber-400 shadow-[0_0_15px_rgba(245,158,11,0.2)] group-hover:scale-110 group-hover:bg-amber-500/20 transition-all flex-shrink-0">
                      <Users className="w-5 h-5 sm:w-6 sm:h-6" />
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="text-[11px] sm:text-xs font-bold text-zinc-400 truncate flex items-center justify-between">
                        <span>في الجيم الآن</span>
                        <ChevronLeft className="w-3.5 h-3.5 text-amber-400 opacity-0 group-hover:opacity-100 group-hover:-translate-x-1 transition-all" />
                      </div>
                      <div className="text-xl sm:text-3xl font-black text-white font-mono">{currentOccupancy}</div>
                      <div className="text-[10px] text-amber-400 font-bold truncate flex items-center justify-between">
                        <span>وحش بالتمرين</span>
                        <span className="text-[9px] text-zinc-500 hidden sm:inline group-hover:text-amber-300">عرض القائمة ←</span>
                      </div>
                    </div>
                  </div>

                  {/* Card 2: Today Attendances */}
                  <div
                    role="button"
                    tabIndex={0}
                    onClick={() => setMainTab('today-attendances')}
                    onKeyDown={(e) => e.key === 'Enter' && setMainTab('today-attendances')}
                    className="wolf-glass rounded-2xl sm:rounded-3xl p-4 sm:p-5 border border-yellow-500/25 hover:border-yellow-500/70 transition-all flex items-center gap-3 sm:gap-4 group cursor-pointer hover:scale-[1.02] active:scale-[0.98] relative overflow-hidden"
                    title="اضغط لعرض سجل حضور وجلسات اليوم بالكامل"
                  >
                    <div className="absolute top-0 right-0 left-0 h-0.5 bg-gradient-to-r from-yellow-500/0 via-yellow-400 to-yellow-500/0 opacity-0 group-hover:opacity-100 transition-opacity" />
                    <div className="p-3 sm:p-3.5 rounded-xl sm:rounded-2xl bg-zinc-900 border border-yellow-500/30 text-yellow-400 shadow-[0_0_15px_rgba(234,179,8,0.2)] group-hover:scale-110 group-hover:bg-yellow-500/20 transition-all flex-shrink-0">
                      <Activity className="w-5 h-5 sm:w-6 sm:h-6" />
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="text-[11px] sm:text-xs font-bold text-zinc-400 truncate flex items-center justify-between">
                        <span>دخول اليوم</span>
                        <ChevronLeft className="w-3.5 h-3.5 text-yellow-400 opacity-0 group-hover:opacity-100 group-hover:-translate-x-1 transition-all" />
                      </div>
                      <div className="text-xl sm:text-3xl font-black text-white font-mono">{totalCheckInsToday}</div>
                      <div className="text-[10px] text-yellow-400 font-bold truncate flex items-center justify-between">
                        <span>جلسة تمرين</span>
                        <span className="text-[9px] text-zinc-500 hidden sm:inline group-hover:text-yellow-300">عرض السجل ←</span>
                      </div>
                    </div>
                  </div>

                  {/* Card 3: Occupied Lockers */}
                  <div
                    role="button"
                    tabIndex={0}
                    onClick={() => setMainTab('occupied-lockers')}
                    onKeyDown={(e) => e.key === 'Enter' && setMainTab('occupied-lockers')}
                    className="wolf-glass rounded-2xl sm:rounded-3xl p-4 sm:p-5 border border-amber-500/25 hover:border-amber-500/70 transition-all flex items-center gap-3 sm:gap-4 group cursor-pointer hover:scale-[1.02] active:scale-[0.98] relative overflow-hidden"
                    title="اضغط لعرض قائمة اللوكرات المشغولة حالياً مع إمكانية الإخلاء الفوري"
                  >
                    <div className="absolute top-0 right-0 left-0 h-0.5 bg-gradient-to-r from-amber-500/0 via-amber-500 to-amber-500/0 opacity-0 group-hover:opacity-100 transition-opacity" />
                    <div className="p-3 sm:p-3.5 rounded-xl sm:rounded-2xl bg-zinc-900 border border-amber-600/30 text-amber-500 shadow-[0_0_15px_rgba(217,119,6,0.2)] group-hover:scale-110 group-hover:bg-amber-600/20 transition-all flex-shrink-0">
                      <KeyRound className="w-5 h-5 sm:w-6 sm:h-6" />
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="text-[11px] sm:text-xs font-bold text-zinc-400 truncate flex items-center justify-between">
                        <span>لوكرات مشغولة</span>
                        <ChevronLeft className="w-3.5 h-3.5 text-amber-400 opacity-0 group-hover:opacity-100 group-hover:-translate-x-1 transition-all" />
                      </div>
                      <div className="text-xl sm:text-3xl font-black text-white font-mono">{occupiedLockerCount}</div>
                      <div className="text-[10px] text-amber-400 font-bold truncate flex items-center justify-between">
                        <span>دولاب مسلم للأعضاء</span>
                        <span className="text-[9px] text-zinc-500 hidden sm:inline group-hover:text-amber-300">عرض اللوكرات ←</span>
                      </div>
                    </div>
                  </div>

                  {/* Card 4: Pending Subscriptions */}
                  <div
                    role="button"
                    tabIndex={0}
                    onClick={() => setMainTab('pending-subscriptions')}
                    onKeyDown={(e) => e.key === 'Enter' && setMainTab('pending-subscriptions')}
                    className="wolf-glass rounded-2xl sm:rounded-3xl p-4 sm:p-5 border border-emerald-500/25 hover:border-emerald-500/70 transition-all flex items-center gap-3 sm:gap-4 group cursor-pointer hover:scale-[1.02] active:scale-[0.98] relative overflow-hidden"
                    title="اضغط لعرض طلبات العضوية غير المفعلة والموافقة عليها بنقرة واحدة"
                  >
                    <div className="absolute top-0 right-0 left-0 h-0.5 bg-gradient-to-r from-emerald-500/0 via-emerald-400 to-emerald-500/0 opacity-0 group-hover:opacity-100 transition-opacity" />
                    <div className="p-3 sm:p-3.5 rounded-xl sm:rounded-2xl bg-zinc-900 border border-emerald-500/30 text-emerald-400 shadow-[0_0_15px_rgba(16,185,129,0.2)] group-hover:scale-110 group-hover:bg-emerald-500/20 transition-all flex-shrink-0">
                      <ShieldCheck className="w-5 h-5 sm:w-6 sm:h-6" />
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="text-[11px] sm:text-xs font-bold text-zinc-400 truncate flex items-center justify-between">
                        <span>طلبات عضوية غير مفعلة</span>
                        <ChevronLeft className="w-3.5 h-3.5 text-emerald-400 opacity-0 group-hover:opacity-100 group-hover:-translate-x-1 transition-all" />
                      </div>
                      <div className="text-xl sm:text-3xl font-black text-emerald-400 font-mono">{pendingCount}</div>
                      <div className="text-[10px] text-emerald-400 font-bold truncate flex items-center justify-between">
                        <span>في انتظار التفعيل</span>
                        <span className="text-[9px] text-zinc-500 hidden sm:inline group-hover:text-emerald-300">مراجعة وتفعيل ←</span>
                      </div>
                    </div>
                  </div>
                </section>

                {/* Main Cards Row: Live Occupancy Radial + Quick Reception Action Card */}
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
                  {/* Occupancy Radial Gauge Widget */}
                  <div className="lg:col-span-5 w-full flex flex-col">
                    <OccupancyCard
                      refreshTrigger={refreshTrigger}
                      onOccupancyUpdated={handleOccupancyUpdated}
                    />
                  </div>

                  {/* Reception Quick Launch Banner Card */}
                  <div className="lg:col-span-7 w-full flex flex-col justify-between p-6 sm:p-8 rounded-3xl wolf-glass border border-amber-500/25 bg-gradient-to-br from-zinc-950 via-zinc-900 to-amber-950/20 shadow-2xl relative overflow-hidden">
                    <div className="absolute top-0 right-0 left-0 h-1 bg-gradient-to-r from-amber-600 via-yellow-400 to-amber-700" />
                    <div className="absolute -left-12 -bottom-12 w-48 h-48 rounded-full bg-amber-500/10 blur-3xl pointer-events-none" />

                    <div>
                      <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-amber-500/15 border border-amber-500/30 text-amber-400 text-xs font-bold mb-4">
                        <Sparkles className="w-3.5 h-3.5" />
                        <span>منظومة استقبال الوحوش الذكية</span>
                      </div>
                      <h3 className="text-xl sm:text-2xl font-black text-white tracking-tight mb-2">
                        أهلاً بك في وردية الاستقبال واللوكرات 🐺
                      </h3>
                      <p className="text-xs sm:text-sm text-zinc-400 leading-relaxed mb-6">
                        يمكنك تسجيل دخول الوحوش وتسليم دواليب التمرين بنقرة واحدة، أو التوجه مباشرة لشاشات التحكم من الشريط الجانبي.
                      </p>
                    </div>

                    {/* Quick Action Buttons (hidden for read-only roles like OperationManager) */}
                    {canPerformAttendanceActions && (
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-4 border-t border-zinc-800">
                        <button
                          type="button"
                          onClick={() => navigateToModule('operations', 'attendance')}
                          className="py-3.5 px-4 rounded-2xl bg-gradient-to-r from-amber-500 via-yellow-400 to-amber-600 hover:from-amber-400 hover:to-amber-500 text-black text-xs sm:text-sm font-black shadow-gold-glow flex items-center justify-center gap-2 transition-all hover:scale-105 active:scale-95 cursor-pointer"
                        >
                          <Zap className="w-4 h-4 fill-black" />
                          <span>{canAccessLockers ? 'تسجيل دخول واستلام لوكر' : 'تسجيل دخول وحضور'}</span>
                        </button>

                        {canAccessLockers && (
                          <button
                            type="button"
                            onClick={() => navigateToModule('operations', 'lockers')}
                            className="py-3.5 px-4 rounded-2xl bg-zinc-900 hover:bg-zinc-800 text-amber-400 border border-amber-500/30 text-xs sm:text-sm font-bold flex items-center justify-center gap-2 transition-all hover:scale-105 active:scale-95 cursor-pointer"
                          >
                            <KeyRound className="w-4 h-4" />
                            <span>عرض خريطة اللوكرات</span>
                          </button>
                        )}
                      </div>
                    )}
                  </div>
                </div>

                {/* Real-Time Live Attendance Stream Activity Feed */}
                <section aria-label="سجل حركات الحضور">
                  <RecentActivityFeed
                    activities={activities}
                    onClearActivities={handleClearActivities}
                    onSelectMember={canPerformAttendanceActions ? handleSelectMemberForCheckout : null}
                  />
                </section>
              </motion.div>
            )}

            {/* ======================================================== */}
            {/* VIEW 2: OPERATIONS HUB (الاستقبال والعمليات)             */}
            {/* ======================================================== */}
            {mainTab === 'operations' && (
              <motion.div
                key="operations-hub-view"
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -12 }}
                transition={{ duration: 0.2 }}
                className="space-y-6"
              >
                {/* Segmented Pill Sub-Tabs */}
                <div className="inline-flex items-center gap-2 p-1.5 bg-[#121215] border border-zinc-800/90 rounded-2xl mb-6 overflow-x-auto max-w-full shadow-lg">
                  {[
                    { id: 'attendance', label: 'تسجيل الحضور والانصراف', icon: Flame },
                    ...(canAccessLockers ? [{ id: 'lockers', label: 'إدارة اللوكرات', icon: KeyRound }] : []),
                    { id: 'customers', label: 'إدارة الوحوش', icon: Users },
                  ].map((sub) => {
                    const Icon = sub.icon;
                    const isActive = operationsSubTab === sub.id;
                    return (
                      <button
                        key={sub.id}
                        type="button"
                        onClick={() => setOperationsSubTab(sub.id)}
                        className={`flex items-center gap-2.5 px-5 py-2.5 rounded-xl text-sm font-semibold transition-all duration-200 whitespace-nowrap cursor-pointer ${
                          isActive
                            ? 'bg-amber-500 text-zinc-950 font-bold shadow-md shadow-amber-500/20'
                            : 'text-zinc-400 hover:text-zinc-100 hover:bg-zinc-800/60'
                        }`}
                      >
                        <Icon className="w-4 h-4" />
                        <span>{sub.label}</span>
                      </button>
                    );
                  })}
                </div>

                {operationsSubTab === 'attendance' && (
                  <div className="space-y-6">
                {/* Metric Quick Stats Bar */}
                <section aria-label="إحصائيات الجيم" className="grid grid-cols-3 gap-2 sm:gap-5">
                  <div
                    role="button"
                    tabIndex={0}
                    onClick={() => setMainTab('currently-in-gym')}
                    onKeyDown={(e) => e.key === 'Enter' && setMainTab('currently-in-gym')}
                    className="wolf-glass rounded-2xl sm:rounded-3xl p-3 sm:p-5 border border-amber-500/20 hover:border-amber-500/60 transition-all flex flex-col sm:flex-row items-center gap-2 sm:gap-4 text-center sm:text-right cursor-pointer hover:scale-[1.02] active:scale-[0.98]"
                    title="عرض الأعضاء في الجيم الآن"
                  >
                    <div className="p-2 sm:p-3.5 rounded-xl sm:rounded-2xl bg-zinc-900 border border-amber-500/30 text-amber-400 shadow-[0_0_15px_rgba(245,158,11,0.2)]">
                      <Users className="w-4 h-4 sm:w-6 sm:h-6" />
                    </div>
                    <div>
                      <div className="text-[10px] sm:text-xs font-bold text-zinc-400 hidden sm:block">في الجيم الآن</div>
                      <div className="text-lg sm:text-2xl font-black text-white font-mono">{currentOccupancy}</div>
                      <div className="text-[9px] sm:text-xs text-amber-400 font-cairo sm:hidden">في الجيم</div>
                    </div>
                  </div>

                  <div
                    role="button"
                    tabIndex={0}
                    onClick={() => setMainTab('today-attendances')}
                    onKeyDown={(e) => e.key === 'Enter' && setMainTab('today-attendances')}
                    className="wolf-glass rounded-2xl sm:rounded-3xl p-3 sm:p-5 border border-amber-500/20 hover:border-yellow-500/60 transition-all flex flex-col sm:flex-row items-center gap-2 sm:gap-4 text-center sm:text-right cursor-pointer hover:scale-[1.02] active:scale-[0.98]"
                    title="عرض سجل دخول اليوم"
                  >
                    <div className="p-2 sm:p-3.5 rounded-xl sm:rounded-2xl bg-zinc-900 border border-yellow-500/30 text-yellow-400 shadow-[0_0_15px_rgba(234,179,8,0.2)]">
                      <Activity className="w-4 h-4 sm:w-6 sm:h-6" />
                    </div>
                    <div>
                      <div className="text-[10px] sm:text-xs font-bold text-zinc-400 hidden sm:block">دخول اليوم</div>
                      <div className="text-lg sm:text-2xl font-black text-white font-mono">{totalCheckInsToday}</div>
                      <div className="text-[9px] sm:text-xs text-yellow-400 font-cairo sm:hidden">تمرينة</div>
                    </div>
                  </div>

                  <div
                    role="button"
                    tabIndex={0}
                    onClick={() => setMainTab('occupied-lockers')}
                    onKeyDown={(e) => e.key === 'Enter' && setMainTab('occupied-lockers')}
                    className="wolf-glass rounded-2xl sm:rounded-3xl p-3 sm:p-5 border border-amber-500/20 hover:border-amber-600/60 transition-all flex flex-col sm:flex-row items-center gap-2 sm:gap-4 text-center sm:text-right cursor-pointer hover:scale-[1.02] active:scale-[0.98]"
                    title="عرض اللوكرات المشغولة حالياً"
                  >
                    <div className="p-2 sm:p-3.5 rounded-xl sm:rounded-2xl bg-zinc-900 border border-amber-600/30 text-amber-500 shadow-[0_0_15px_rgba(217,119,6,0.2)]">
                      <KeyRound className="w-4 h-4 sm:w-6 sm:h-6" />
                    </div>
                    <div>
                      <div className="text-[10px] sm:text-xs font-bold text-zinc-400 hidden sm:block">لوكرات مشغولة</div>
                      <div className="text-lg sm:text-2xl font-black text-white font-mono">{occupiedLockerCount}</div>
                      <div className="text-[9px] sm:text-xs text-amber-400 font-cairo sm:hidden">لوكر</div>
                    </div>
                  </div>
                </section>

                {/* Section Title & View Switcher */}
                <div className="flex flex-wrap items-center justify-between gap-2 pb-1 sm:pb-2">
                  <div className="flex items-center gap-2">
                    <Flame className="w-4 h-4 sm:w-5 sm:h-5 text-amber-400 fill-amber-400/20" />
                    <h2 className="text-sm sm:text-lg font-black text-white tracking-tight">
                      {canPerformAttendanceActions
                        ? 'تسجيل الحضور والانصراف وتسليم اللوكرات'
                        : 'متابعة الحضور والانصراف المباشرة'}
                    </h2>
                  </div>

                  {!canPerformAttendanceActions ? (
                    <span className="inline-flex items-center gap-2 px-3 py-1.5 rounded-xl bg-zinc-900/90 border border-amber-500/25 text-amber-300/90 text-xs font-semibold">
                      <ShieldCheck className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                      <span>وضع متابعة التشغيل — تسجيل الدخول والخروج متاح لموظفي الاستقبال</span>
                    </span>
                  ) : (
                    /* Toggle between Side-by-Side and Tabbed on desktop */
                    <div className="hidden md:flex items-center gap-1 p-1 bg-zinc-900/90 rounded-xl border border-zinc-800">
                      <button
                        onClick={() => setViewMode('split')}
                        className={`px-3 py-1.5 rounded-lg text-xs font-bold flex items-center gap-1.5 transition-all ${viewMode === 'split'
                            ? 'bg-gradient-to-r from-amber-500 to-amber-600 text-black shadow-gold-glow'
                            : 'text-zinc-400 hover:text-white'
                          }`}
                      >
                        <Columns className="w-3.5 h-3.5" />
                        متجاور
                      </button>
                      <button
                        onClick={() => setViewMode('tabs')}
                        className={`px-3 py-1.5 rounded-lg text-xs font-bold flex items-center gap-1.5 transition-all ${viewMode === 'tabs'
                            ? 'bg-gradient-to-r from-amber-500 to-amber-600 text-black shadow-gold-glow'
                            : 'text-zinc-400 hover:text-white'
                          }`}
                      >
                        <Maximize2 className="w-3.5 h-3.5" />
                        تبويبات
                      </button>
                    </div>
                  )}
                </div>

                {/* Forms Section (only for roles with attendanceActions capability) */}
                {canPerformAttendanceActions && (
                <div className="space-y-4">
                  {/* Mobile Tab Switch */}
                  <div className="md:hidden space-y-3">
                    <div className="flex rounded-xl bg-zinc-950 p-1 border border-zinc-800">
                      <button
                        onClick={() => setActiveTab('check-in')}
                        className={`flex-1 py-2.5 rounded-lg text-xs font-bold transition-all flex items-center justify-center gap-1.5 ${activeTab === 'check-in'
                            ? 'bg-gradient-to-r from-amber-500 to-yellow-400 text-black shadow-gold-glow'
                            : 'text-zinc-400 hover:text-white'
                          }`}
                      >
                        تسجيل دخول
                      </button>
                      <button
                        onClick={() => setActiveTab('check-out')}
                        className={`flex-1 py-2.5 rounded-lg text-xs font-bold transition-all flex items-center justify-center gap-1.5 ${activeTab === 'check-out'
                            ? 'bg-gradient-to-r from-amber-600 to-yellow-500 text-black shadow-gold-glow'
                            : 'text-zinc-400 hover:text-white'
                          }`}
                      >
                        تسجيل خروج
                      </button>
                    </div>

                    <AnimatePresence mode="wait">
                      {activeTab === 'check-in' ? (
                        <motion.div key="m-checkin" initial={{ opacity: 0, x: -10 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: 10 }} transition={{ duration: 0.15 }}>
                          <CheckInForm onCheckInSuccess={handleCheckInSuccess} activeAttendances={activeMembers} onCheckOutSuccess={handleCheckOutSuccess} />
                        </motion.div>
                      ) : (
                        <motion.div key="m-checkout" initial={{ opacity: 0, x: 10 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -10 }} transition={{ duration: 0.15 }}>
                          <CheckOutForm onCheckOutSuccess={handleCheckOutSuccess} recentActiveMembers={activeMembers} />
                        </motion.div>
                      )}
                    </AnimatePresence>
                  </div>

                  {/* Desktop: viewMode */}
                  <div className="hidden md:block">
                    {viewMode === 'tabs' ? (
                      <div className="space-y-4">
                        <div className="flex rounded-2xl bg-zinc-950 p-1.5 border border-zinc-800">
                          <button
                            onClick={() => setActiveTab('check-in')}
                            className={`flex-1 py-3 rounded-xl text-xs font-black transition-all flex items-center justify-center gap-2 ${activeTab === 'check-in'
                                ? 'bg-gradient-to-r from-amber-500 via-yellow-400 to-amber-600 text-black shadow-gold-glow'
                                : 'text-zinc-400 hover:text-white'
                              }`}
                          >
                            تسجيل دخول واستلام لوكر
                          </button>
                          <button
                            onClick={() => setActiveTab('check-out')}
                            className={`flex-1 py-3 rounded-xl text-xs font-black transition-all flex items-center justify-center gap-2 ${activeTab === 'check-out'
                                ? 'bg-gradient-to-r from-amber-600 via-amber-500 to-yellow-500 text-black shadow-gold-glow'
                                : 'text-zinc-400 hover:text-white'
                              }`}
                          >
                            تسجيل خروج وتسليم لوكر
                          </button>
                        </div>

                        <AnimatePresence mode="wait">
                          {activeTab === 'check-in' ? (
                            <motion.div key="check-in-tab" initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -10 }} transition={{ duration: 0.2 }}>
                              <CheckInForm onCheckInSuccess={handleCheckInSuccess} activeAttendances={activeMembers} onCheckOutSuccess={handleCheckOutSuccess} />
                            </motion.div>
                          ) : (
                            <motion.div key="check-out-tab" initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -10 }} transition={{ duration: 0.2 }}>
                              <CheckOutForm onCheckOutSuccess={handleCheckOutSuccess} recentActiveMembers={activeMembers} />
                            </motion.div>
                          )}
                        </AnimatePresence>
                      </div>
                    ) : (
                      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 items-start">
                        <CheckInForm onCheckInSuccess={handleCheckInSuccess} activeAttendances={activeMembers} onCheckOutSuccess={handleCheckOutSuccess} />
                        <div id="checkout-panel">
                          <CheckOutForm onCheckOutSuccess={handleCheckOutSuccess} recentActiveMembers={activeMembers} />
                        </div>
                      </div>
                    )}
                  </div>
                </div>
                )}

                {/* Real-Time Attendance Stream Log */}
                <section aria-label="سجل حركات الحضور">
                  <RecentActivityFeed
                    activities={activities}
                    onClearActivities={handleClearActivities}
                    onSelectMember={canPerformAttendanceActions ? handleSelectMemberForCheckout : null}
                  />
                </section>
                  </div>
                )}

                {operationsSubTab === 'lockers' && canAccessLockers && (
                  <LockersDashboard isEmbedded={true} />
                )}

                {operationsSubTab === 'customers' && (
                  <CustomersList onOpenNewSubscription={canCreateSubscription ? handleOpenNewSubscription : null} />
                )}
              </motion.div>
            )}

            {/* ======================================================== */}
            {/* VIEW 3: SUBSCRIPTIONS HUB (الباقات والاشتراكات)           */}
            {/* ======================================================== */}
            {mainTab === 'subscriptions-hub' && (
              <motion.div
                key="subscriptions-hub-view"
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -12 }}
                transition={{ duration: 0.2 }}
                className="space-y-6"
              >
                {/* Segmented Pill Sub-Tabs */}
                <div className="inline-flex items-center gap-2 p-1.5 bg-[#121215] border border-zinc-800/90 rounded-2xl mb-6 overflow-x-auto max-w-full shadow-lg">
                  {allowedSubscriptionsTabs.map((sub) => {
                    const Icon = sub.icon;
                    const isActive = subscriptionsSubTab === sub.id;
                    return (
                      <button
                        key={sub.id}
                        type="button"
                        onClick={() => setSubscriptionsSubTab(sub.id)}
                        className={`flex items-center gap-2.5 px-5 py-2.5 rounded-xl text-sm font-semibold transition-all duration-200 whitespace-nowrap cursor-pointer ${
                          isActive
                            ? 'bg-amber-500 text-zinc-950 font-bold shadow-md shadow-amber-500/20'
                            : 'text-zinc-400 hover:text-zinc-100 hover:bg-zinc-800/60'
                        }`}
                      >
                        <Icon className="w-4 h-4" />
                        <span>{sub.label}</span>
                      </button>
                    );
                  })}
                </div>

                {allowedSubscriptionsTabs.length > 0 ? (
                  <PackagesDashboard
                    key={subscriptionsSubTab}
                    isEmbedded={true}
                    initialTab={subscriptionsSubTab}
                    onOpenNewSubscription={canCreateSubscription ? handleOpenNewSubscription : null}
                  />
                ) : (
                  <div className="p-8 rounded-2xl bg-[#121215] border border-zinc-800 text-center text-zinc-400 text-sm">
                    لا توجد صلاحيات لعرض أقسام الباقات والاشتراكات.
                  </div>
                )}
              </motion.div>
            )}

            {/* ======================================================== */}
            {/* VIEW 4: TEAM HUB (فريق العمل والأداء)                     */}
            {/* ======================================================== */}
            {mainTab === 'team-hub' && (
              <motion.div
                key="team-hub-view"
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -12 }}
                transition={{ duration: 0.2 }}
                className="space-y-6"
              >
                {/* Segmented Pill Sub-Tabs */}
                <div className="inline-flex items-center gap-2 p-1.5 bg-[#121215] border border-zinc-800/90 rounded-2xl mb-6 overflow-x-auto max-w-full shadow-lg">
                  {allowedTeamTabs.map((sub) => {
                    const Icon = sub.icon;
                    const isActive = teamSubTab === sub.id;
                    return (
                      <button
                        key={sub.id}
                        type="button"
                        onClick={() => setTeamSubTab(sub.id)}
                        className={`flex items-center gap-2.5 px-5 py-2.5 rounded-xl text-sm font-semibold transition-all duration-200 whitespace-nowrap cursor-pointer ${
                          isActive
                            ? 'bg-amber-500 text-zinc-950 font-bold shadow-md shadow-amber-500/20'
                            : 'text-zinc-400 hover:text-zinc-100 hover:bg-zinc-800/60'
                        }`}
                      >
                        <Icon className="w-4 h-4" />
                        <span>{sub.label}</span>
                      </button>
                    );
                  })}
                </div>

                {allowedTeamTabs.length === 0 ? (
                  <div className="p-8 rounded-2xl bg-[#121215] border border-zinc-800 text-center text-zinc-400 text-sm">
                    لا توجد صلاحيات لعرض أقسام فريق العمل والأداء.
                  </div>
                ) : teamSubTab === 'kpis' && canAccessKpis ? (
                  <KpisManagement isEmbedded={true} />
                ) : (
                  <StaffDirectoryPage isEmbedded={true} initialTab={teamSubTab} />
                )}
              </motion.div>
            )}

            {/* ======================================================== */}
            {/* VIEW 9: CURRENTLY IN GYM (الوحوش في الجيم الآن)           */}
            {/* ======================================================== */}
            {mainTab === 'currently-in-gym' && (
              <motion.div
                key="currently-in-gym-view"
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -12 }}
                transition={{ duration: 0.2 }}
              >
                <CurrentlyInGymPage
                  onBack={() => setMainTab('overview')}
                  onCheckInNew={() => navigateToModule('operations', 'attendance')}
                  onCheckOutSuccess={handleCheckOutSuccess}
                />
              </motion.div>
            )}

            {/* ======================================================== */}
            {/* VIEW 10: TODAY ATTENDANCES (سجل دخول اليوم)              */}
            {/* ======================================================== */}
            {mainTab === 'today-attendances' && (
              <motion.div
                key="today-attendances-view"
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -12 }}
                transition={{ duration: 0.2 }}
              >
                <TodayAttendancesPage
                  onBack={() => setMainTab('overview')}
                  onCheckInNew={() => navigateToModule('operations', 'attendance')}
                  onCheckOutSuccess={handleCheckOutSuccess}
                />
              </motion.div>
            )}

            {/* ======================================================== */}
            {/* VIEW 11: OCCUPIED LOCKERS (اللوكرات المشغولة حالياً)       */}
            {/* ======================================================== */}
            {mainTab === 'occupied-lockers' && (
              <motion.div
                key="occupied-lockers-view"
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -12 }}
                transition={{ duration: 0.2 }}
              >
                <OccupiedLockersPage
                  onBack={() => setMainTab('overview')}
                  onNavigateLockers={() => navigateToModule('operations', 'lockers')}
                  onCheckOutSuccess={handleCheckOutSuccess}
                />
              </motion.div>
            )}

            {/* ======================================================== */}
            {/* VIEW 12: PENDING SUBSCRIPTIONS (الاشتراكات المعلقة)       */}
            {/* ======================================================== */}
            {mainTab === 'pending-subscriptions' && (
              <motion.div
                key="pending-subscriptions-view"
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -12 }}
                transition={{ duration: 0.2 }}
              >
                <PendingSubscriptionsPage
                  onBack={() => setMainTab('overview')}
                  onPendingCountChange={(cnt) => setPendingCount(cnt)}
                />
              </motion.div>
            )}
              </>
            )}

          </AnimatePresence>
          </Suspense>
        </main>
      </div>

      {/* Customer Fitness Profile Modal */}
      <AnimatePresence>
        {showProfileModal && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-black/80 backdrop-blur-md font-cairo">
            <motion.div
              initial={{ opacity: 0, scale: 0.93, y: 15 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.93, y: 15 }}
              className="max-w-lg w-full relative"
            >
              <button
                onClick={() => setShowProfileModal(false)}
                className="absolute top-4 left-4 z-20 p-2 rounded-xl bg-black/80 text-zinc-400 hover:text-white border border-zinc-800 transition-colors"
                title="إغلاق"
              >
                <X className="w-4 h-4" />
              </button>
              <CustomerProfileCard onRefresh={() => setRefreshTrigger((p) => p + 1)} />
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Change Password Modal */}
      <Suspense fallback={null}>
        {isChangePasswordModalOpen && (
          <ChangePasswordModal
            isOpen={isChangePasswordModalOpen}
            onClose={() => setIsChangePasswordModalOpen(false)}
          />
        )}
      </Suspense>

      {/* User Profile Settings & Personal Data Modal */}
      <Suspense fallback={null}>
        {isProfileSettingsModalOpen && (
          <UserProfileSettingsModal
            isOpen={isProfileSettingsModalOpen}
            onClose={() => setIsProfileSettingsModalOpen(false)}
          />
        )}
      </Suspense>

    </div>
  );
};

export default AttendanceDashboard;
