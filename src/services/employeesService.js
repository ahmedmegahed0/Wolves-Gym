import apiClient from './apiClient';
import { getRolesList as fetchRolesList } from './rolesService';

/**
 * Employees Management Service
 * Endpoints for managing staff/employees and dynamic roles
 */

/**
 * Badge & display metadata helper for role objects ({ id, name }) or role strings
 */
export const getEmployeeRoleInfo = (role) => {
  if (role === null || role === undefined) return null;
  const rawName = typeof role === 'object' ? (role.name || role.key || role.id) : role;
  const r = String(rawName ?? '').toLowerCase().trim();

  if (r === 'trainer' || r === 'coach' || r === '1') {
    return {
      id: typeof role === 'object' ? role.id : 1,
      key: 'Trainer',
      name: typeof role === 'object' && role.name ? role.name : 'مدرب (Trainer)',
      badge: 'text-emerald-400 bg-emerald-500/10 border-emerald-500/20',
    };
  }
  if (r === 'operationmanager' || r === 'operation_manager' || r === 'operationsmanager' || r === '2') {
    return {
      id: typeof role === 'object' ? role.id : 2,
      key: 'OperationManager',
      name: typeof role === 'object' && role.name ? role.name : 'مدير عمليات (Operation Manager)',
      badge: 'text-blue-400 bg-blue-500/10 border-blue-500/20',
    };
  }
  if (r === 'reception' || r === 'receptionist' || r === '6') {
    return {
      id: typeof role === 'object' ? role.id : 6,
      key: 'Reception',
      name: typeof role === 'object' && role.name ? role.name : 'موظف استقبال (Reception)',
      badge: 'text-amber-400 bg-amber-500/10 border-amber-500/20',
    };
  }
  if (r === 'manager' || r === '3') {
    return {
      id: typeof role === 'object' ? role.id : 3,
      key: 'Manager',
      name: typeof role === 'object' && role.name ? role.name : 'مدير (Manager)',
      badge: 'text-purple-400 bg-purple-500/10 border-purple-500/20',
    };
  }
  if (r === 'superadmin' || r === 'super_admin' || r === 'admin' || r === '4') {
    return {
      id: typeof role === 'object' ? role.id : 4,
      key: 'SuperAdmin',
      name: typeof role === 'object' && role.name ? role.name : 'سوبر أدمن (Super Admin)',
      badge: 'text-amber-300 bg-amber-400/10 border-amber-400/30',
    };
  }
  if (r === 'gator' || r === 'gatekeeper') {
    return {
      id: typeof role === 'object' ? role.id : null,
      key: 'Gator',
      name: typeof role === 'object' && role.name ? role.name : 'مسؤول البوابة',
      badge: 'text-orange-400 bg-orange-500/10 border-orange-500/20',
    };
  }

  return {
    id: typeof role === 'object' ? role.id : null,
    key: String(rawName),
    name: String(rawName),
    badge: 'text-zinc-300 bg-zinc-800/80 border-zinc-700',
  };
};

/**
 * Check if the user has permission to manage employees
 * Supports both `roles: [{ id, name }]` and legacy `role` string
 */
export const canManageEmployees = (user) => {
  if (!user) return false;
  const allowedRoles = [
    'admin',
    'superadmin',
    'owner',
    'reception',
    'receptionist',
    'manager',
    'operationmanager',
    '2',
    '6',
  ];

  if (user.role && allowedRoles.includes(String(user.role).toLowerCase().trim())) {
    return true;
  }

  if (Array.isArray(user.roles)) {
    return user.roles.some((r) => {
      const val = typeof r === 'object' ? (r?.name ?? r?.id) : r;
      return val !== undefined && val !== null && allowedRoles.includes(String(val).toLowerCase().trim());
    });
  }

  return false;
};

/**
 * GET /roles/list
 * Returns dynamic roles: [{ id, name }]
 */
export const getRolesList = (params = {}, options = {}) => fetchRolesList(params, options);

/**
 * GET /employees
 * @param {Object} params - { IsActive, PageNumber, PageSize, Search, SortBy }
 */
export const getEmployees = async (params = {}) => {
  const cleanParams = {};
  if (params.IsActive !== undefined && params.IsActive !== null && params.IsActive !== '') {
    cleanParams.IsActive = params.IsActive;
  }
  if (params.PageNumber) cleanParams.PageNumber = params.PageNumber;
  if (params.PageSize) cleanParams.PageSize = params.PageSize;
  if (params.Search && params.Search.trim()) cleanParams.Search = params.Search.trim();
  if (params.SortBy) cleanParams.SortBy = params.SortBy;

  const response = await apiClient.get('/employees', { params: cleanParams });
  const res = response.data;
  const rows = Array.isArray(res?.data)
    ? res.data
    : Array.isArray(res?.items)
      ? res.items
      : Array.isArray(res)
        ? res
        : [];

  return {
    ...(res && typeof res === 'object' && !Array.isArray(res) ? res : {}),
    data: rows,
    items: rows,
    totalCount: typeof res?.totalCount === 'number' ? res.totalCount : rows.length,
  };
};

/**
 * GET /employees/{id}
 */
export const getEmployeeById = async (id) => {
  const response = await apiClient.get(`/employees/${id}`);
  return response.data;
};

/**
 * GET /employees/me
 */
export const getEmployeeMe = async () => {
  const response = await apiClient.get('/employees/me');
  return response.data;
};

/**
 * POST /employees
 * @param {Object} payload - { name, email, phoneNumber, password, confirmPassword, salary, roleIds, isActive }
 */
export const createEmployee = async (payload) => {
  const rawRoleIds = Array.isArray(payload.roleIds)
    ? payload.roleIds
    : payload.role !== undefined && payload.role !== null && payload.role !== ''
      ? [payload.role]
      : [];

  const body = {
    name: payload.name?.trim(),
    email: payload.email?.trim(),
    phoneNumber: payload.phoneNumber?.trim(),
    password: payload.password,
    confirmPassword: payload.confirmPassword,
    salary: Number(payload.salary) || 0,
    roleIds: rawRoleIds.map((r) => Number(r)).filter((n) => !isNaN(n)),
    isActive: payload.isActive !== undefined ? Boolean(payload.isActive) : true,
  };
  const response = await apiClient.post('/employees', body);
  return response.data;
};

/**
 * PATCH /employees/{id}
 * Note: Server returns 204 No Content on success.
 * @param {string|number} id
 * @param {Object} payload - { name, phoneNumber, salary, roleIds, isActive }
 */
export const updateEmployee = async (id, payload) => {
  const body = {};
  if (payload.name !== undefined && payload.name !== null) {
    body.name = String(payload.name).trim();
  }
  if (payload.phoneNumber !== undefined && payload.phoneNumber !== null && String(payload.phoneNumber).trim()) {
    body.phoneNumber = String(payload.phoneNumber).trim();
  }
  if (payload.salary !== undefined && payload.salary !== null && payload.salary !== '' && !isNaN(payload.salary)) {
    body.salary = Number(payload.salary);
  }
  if (Array.isArray(payload.roleIds)) {
    body.roleIds = payload.roleIds.map((r) => Number(r)).filter((n) => !isNaN(n));
  } else if (payload.role !== undefined && payload.role !== null && payload.role !== '') {
    const parsed = Number(payload.role);
    if (!isNaN(parsed)) body.roleIds = [parsed];
  }
  if (payload.isActive !== undefined && payload.isActive !== null) {
    body.isActive = Boolean(payload.isActive);
  }

  const response = await apiClient.patch(`/employees/${id}`, body);
  // Handle 204 No Content gracefully
  if (response.status === 204 || !response.data) {
    return { success: true, id: Number(id), ...body };
  }
  return response.data;
};

export default {
  getEmployeeRoleInfo,
  canManageEmployees,
  getRolesList,
  getEmployees,
  getEmployeeById,
  getEmployeeMe,
  createEmployee,
  updateEmployee,
};
