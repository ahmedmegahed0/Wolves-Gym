import apiClient, { hasRole, getRoleMeta } from '../services/apiClient';

/**
 * Central Role-Capability Matrix for BE THE WOLF (WOLVES GYM)
 * Matches actual backend endpoint enforcement from GET /Users/me roles.
 */
export const ROLE_CAPABILITIES = {
  SuperAdmin: ['*'],
  Admin: ['*'],
  Manager: [
    'overview',
    'attendances',
    'attendanceActions',
    'customers',
    'subscriptions',
    'subscriptionsCreate',
    'subscriptionActions',
    'employees',
    'trainers',
    'kpis',
    'teamHub',
  ],
  OperationManager: [
    'overview',
    'attendances',
    'customers',
    'subscriptions',
    'employees',
    'trainers',
    'kpis',
    'teamHub',
  ],
  Reception: [
    'overview',
    'attendances',
    'attendanceActions',
    'lockers',
    'customers',
    'subscriptions',
    'subscriptionsCreate',
    'subscriptionActions',
  ],
  Receptionist: [
    'overview',
    'attendances',
    'attendanceActions',
    'lockers',
    'customers',
    'subscriptions',
    'subscriptionsCreate',
    'subscriptionActions',
  ],
  Trainer: ['trainerPortal'],
  Customer: ['customerPortal'],
};

/**
 * Resolve all capability keys granted to the current user based on their roles.
 */
export const getUserCapabilities = (user) => {
  if (!user) return [];

  if (hasRole(user, 'SuperAdmin') || hasRole(user, 'Admin')) {
    return ['*'];
  }

  const matchedCaps = new Set();

  // Check each known role key against user's roles & normalized role
  Object.entries(ROLE_CAPABILITIES).forEach(([roleName, caps]) => {
    const roleMeta = getRoleMeta(user?.role);
    const matchesRole =
      hasRole(user, roleName) ||
      String(user?.role || '').toLowerCase() === roleName.toLowerCase() ||
      String(roleMeta?.role || '').toLowerCase() === roleName.toLowerCase();

    if (matchesRole) {
      caps.forEach((c) => matchedCaps.add(c));
    }
  });

  if (matchedCaps.has('*')) {
    return ['*'];
  }

  // Merge any explicit permissions if provided by backend
  if (Array.isArray(user.permissions)) {
    user.permissions.forEach((p) => {
      if (typeof p === 'string' && p.trim()) matchedCaps.add(p.trim());
    });
  }

  return Array.from(matchedCaps);
};

const CAPABILITY_PERMISSION_ALIASES = {
  lockers: ['Lockers', 'Lockers.Read', 'Lockers.View', 'Lockers.Manage'],
  packagesManagement: ['Packages.Manage', 'Packages.Management', 'Packages.Create', 'Packages.Update'],
  financialSummary: ['FinancialSummary', 'Subscriptions.FinancialSummary', 'Financial.Read', 'FinancialSummary.Read'],
  staffDirectory: ['Users.Read', 'Users.Manage', 'Staff.Read', 'Users.View'],
  rolesManagement: ['Roles.Read', 'Roles.Manage', 'Users.Manage'],
  usersCreate: ['Users.Create', 'Users.Manage', 'Roles.Read'],
  employees: ['Employees.Read', 'Employees.Manage', 'Employees.View'],
  trainers: ['Trainers.Read', 'Trainers.Manage', 'Trainers.View'],
  kpis: ['Kpis.Read', 'Kpis.Manage', 'Kpis.View', 'KPIs.Read'],
  subscriptions: ['Subscriptions.Read', 'Subscriptions.View', 'Subscriptions.Manage'],
  subscriptionsCreate: ['Subscriptions.Create', 'Subscriptions.Manage'],
  subscriptionActions: ['Subscriptions.Freeze', 'Subscriptions.Cancel', 'Subscriptions.Manage'],
  attendances: ['Attendances.Read', 'Attendances.View', 'Attendances.Manage'],
  attendanceActions: ['Attendances.CheckIn', 'Attendances.CheckOut', 'Attendances.Manage'],
  customers: ['Customers.Read', 'Customers.View', 'Customers.Manage'],
};

/**
 * Check whether the user holds a specific capability (case-insensitive).
 * Uses backend `user.permissions` when present (for non-SuperAdmin) and falls back to ROLE_CAPABILITIES.
 */
export const hasCapability = (user, capability) => {
  if (!user) return false;
  if (!capability) return true;
  if (hasRole(user, 'SuperAdmin') || hasRole(user, 'Admin')) return true;

  // If backend returned an explicit permissions array, honor it directly
  if (Array.isArray(user.permissions) && user.permissions.length > 0) {
    const perms = user.permissions.map((p) => String(p || '').trim().toLowerCase());
    if (perms.includes('*') || perms.includes('all')) return true;

    const aliases = CAPABILITY_PERMISSION_ALIASES[capability] || [capability];
    const matchedPerm = aliases.some((alias) => {
      const target = alias.toLowerCase();
      return perms.some((p) => p === target || p.endsWith(`.${target}`));
    });
    if (matchedPerm) return true;

    // UI-structural capabilities derived from their underlying permissions
    if (capability === 'overview') return true;
    if (capability === 'teamHub') {
      return (
        hasCapability(user, 'staffDirectory') ||
        hasCapability(user, 'employees') ||
        hasCapability(user, 'trainers') ||
        hasCapability(user, 'kpis')
      );
    }
    return false;
  }

  const caps = getUserCapabilities(user);
  if (caps.includes('*')) return true;

  const target = String(capability).trim().toLowerCase();
  return caps.some((c) => {
    const norm = String(c || '').trim().toLowerCase();
    return norm === '*' || norm === target || norm.endsWith(`.${target}`);
  });
};

/**
 * Check whether the user holds at least one of the specified capabilities.
 */
export const hasAnyCapability = (user, capabilities = []) => {
  if (!user) return false;
  if (!Array.isArray(capabilities) || capabilities.length === 0) return true;
  return capabilities.some((cap) => hasCapability(user, cap));
};

/**
 * One-time console diagnostic probe: tests GET endpoints and prints a console.table
 * of 200 (مسموح) vs 403 (ممنوع) statuses. Exposed as window.checkMyPermissions().
 */
export const probeEndpointPermissions = async () => {
  const endpoints = [
    '/Users/staff?PageSize=1',
    '/roles/list',
    '/employees?PageSize=1',
    '/Trainers/management?PageSize=1',
    '/Kpis?PageSize=1',
    '/customers?PageSize=1',
    '/Attendances?PageSize=1',
    '/Lockers?PageSize=1',
    '/Subscriptions?PageSize=1',
    '/Subscriptions/financial-summary',
    '/Packages/management?PageSize=1',
  ];

  const results = await Promise.all(
    endpoints.map(async (endpoint) => {
      try {
        const res = await apiClient.get(endpoint, { skipCache: true });
        return {
          Endpoint: `GET ${endpoint}`,
          Status: res?.status || 200,
          Access: '200 مسموح',
        };
      } catch (err) {
        const status = err?.response?.status || 'ERR';
        return {
          Endpoint: `GET ${endpoint}`,
          Status: status,
          Access: status === 403 ? '403 ممنوع' : `${status} خطأ`,
        };
      }
    })
  );

  console.table(results);
  return results;
};

if (typeof window !== 'undefined') {
  window.checkMyPermissions = probeEndpointPermissions;
}
