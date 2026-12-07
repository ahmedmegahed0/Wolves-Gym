import apiClient, { getUserInfo, STORAGE_KEYS } from './apiClient';

/**
 * Users & Staff Composition Service Module
 * Endpoints (no /api prefix):
 * - POST /Users/staff
 * - GET /Users/staff
 * - GET /Users/staff/{id}
 * - GET /Users/{Id}
 * - POST /Users/{id}/employee-profile
 * - POST /Users/{id}/trainer-profile
 * - PUT /Users/{id}/roles
 * - GET /Users/check-email-availability
 * - GET /Users/me
 * - PATCH /Users/me
 */
const emailAvailabilityCache = new Map();

export const usersService = {
  /**
   * Real-time Email Availability Check with caching and AbortSignal support
   * GET /Users/check-email-availability?Email={email}
   * @param {string} email
   * @param {{ signal?: AbortSignal }} options
   * @returns {Promise<{ isAvailable: boolean }>}
   */
  async checkEmailAvailability(email, { signal } = {}) {
    if (!email || !email.trim()) {
      return { isAvailable: false };
    }
    const cleanEmail = email.trim().toLowerCase();

    if (emailAvailabilityCache.has(cleanEmail)) {
      return { isAvailable: emailAvailabilityCache.get(cleanEmail) };
    }

    try {
      const response = await apiClient.get(
        `/Users/check-email-availability?Email=${encodeURIComponent(cleanEmail)}`,
        { signal }
      );
      let isAvailable = true;
      if (typeof response.data?.isAvailable === 'boolean') {
        isAvailable = response.data.isAvailable;
      } else if (typeof response.data === 'boolean') {
        isAvailable = response.data;
      }
      emailAvailabilityCache.set(cleanEmail, isAvailable);
      return { isAvailable };
    } catch (err) {
      if (err.name === 'CanceledError' || err.code === 'ERR_CANCELED') {
        throw err;
      }
      console.warn('GET /Users/check-email-availability error:', err.message);
      return { isAvailable: true };
    }
  },

  /**
   * GET /Users/me
   */
  async getMe({ signal } = {}) {
    const response = await apiClient.get('/Users/me', { signal, skipCache: true });
    return response.data;
  },

  /**
   * Update Personal Profile
   * PATCH /Users/me
   * Body: { name, phoneNumber }
   */
  async updateMyProfile({ name, phoneNumber }) {
    const payload = {
      name: String(name || '').trim(),
      phoneNumber: String(phoneNumber || '').trim(),
    };

    try {
      let response;
      try {
        response = await apiClient.patch('/Users/me', payload);
      } catch (patchErr) {
        if (patchErr.response?.status === 405) {
          response = await apiClient.put('/Users/me', payload);
        } else {
          throw patchErr;
        }
      }

      try {
        const currentUser = getUserInfo() || {};
        const updated = {
          ...currentUser,
          name: payload.name || currentUser.name,
          phoneNumber: payload.phoneNumber || currentUser.phoneNumber,
        };
        localStorage.setItem(STORAGE_KEYS.USER, JSON.stringify(updated));
      } catch {}

      return response.data || { success: true, ...payload };
    } catch (err) {
      console.error('Update profile API error:', err);
      const status = err.response?.status;
      const data = err.response?.data;
      let errorMsg = 'تعذر تحديث البيانات الشخصية.';

      if (status === 409) {
        errorMsg = data?.detail || data?.message || 'رقم الهاتف مسجل بالفعل لحساب مستخدم آخر في الجيم.';
      } else if (typeof data === 'string') {
        errorMsg = data;
      } else if (data?.detail) {
        errorMsg = data.detail;
      } else if (data?.message) {
        errorMsg = data.message;
      } else if (data?.errors && typeof data.errors === 'object') {
        const firstErr = Object.values(data.errors).flat()[0];
        errorMsg = firstErr || 'بيانات غير صحيحة';
      } else if (data?.title && data.title !== 'Conflict') {
        errorMsg = data.title;
      }

      const customError = new Error(errorMsg);
      customError.status = status;
      customError.response = err.response;
      throw customError;
    }
  },

  /**
   * User Lookup by ID
   * GET /Users/{Id}
   */
  async getUserById(id) {
    if (!id) return null;
    try {
      const response = await apiClient.get(`/Users/${id}`);
      return response.data;
    } catch (err) {
      console.warn(`GET /Users/${id} error:`, err.message);
      const currentUser = getUserInfo();
      if (String(currentUser?.id) === String(id) || String(currentUser?.userId) === String(id)) {
        return currentUser;
      }
      return null;
    }
  },

  /**
   * Unified Staff Creation
   * POST /Users/staff
   * @param {{
   *   name: string,
   *   email: string,
   *   phoneNumber: string,
   *   password: string,
   *   confirmPassword: string,
   *   isActive?: boolean,
   *   roleIds: number[],
   *   employee?: { salary: number } | null,
   *   trainer?: { yearsOfExperience: number, isAvailable: boolean } | null
   * }} data
   * @returns {Promise<{ userId: number, employeeId: number|null, trainerId: number|null }>}
   */
  async createStaffUser(data) {
    const body = {
      name: String(data.name || '').trim(),
      email: String(data.email || '').trim().toLowerCase(),
      phoneNumber: String(data.phoneNumber || '').trim(),
      password: String(data.password || ''),
      confirmPassword: String(data.confirmPassword || ''),
      isActive: data.isActive !== undefined ? Boolean(data.isActive) : true,
      roleIds: Array.isArray(data.roleIds)
        ? data.roleIds.map((r) => Number(r)).filter((n) => !isNaN(n))
        : [],
      employee: data.employee
        ? { salary: Number(data.employee.salary) || 0 }
        : null,
      trainer: data.trainer
        ? {
            yearsOfExperience: Number(data.trainer.yearsOfExperience) || 0,
            isActive: data.trainer.isActive !== undefined ? Boolean(data.trainer.isActive) : true,
            isAvailable: data.trainer.isAvailable !== undefined ? Boolean(data.trainer.isAvailable) : true,
          }
        : null,
    };

    const response = await apiClient.post('/Users/staff', body);
    emailAvailabilityCache.delete(body.email);
    return response.data;
  },

  /**
   * Unified Staff Directory
   * GET /Users/staff
   * Query Params: { IsActive, RoleId, PageNumber, PageSize, Search, SortBy }
   */
  async getStaffUsers(params = {}, { signal } = {}) {
    const query = new URLSearchParams();

    const isActive = params.IsActive ?? params.isActive;
    if (typeof isActive === 'boolean') {
      query.append('IsActive', String(isActive));
    } else if (isActive === 'true' || isActive === 'false') {
      query.append('IsActive', isActive);
    }

    const roleId = params.RoleId ?? params.roleId;
    if (roleId !== undefined && roleId !== null && roleId !== '' && roleId !== 'all') {
      query.append('RoleId', String(roleId));
    }

    const pageNumber = Number(params.PageNumber ?? params.pageNumber) || 1;
    query.append('PageNumber', String(pageNumber));

    const pageSize = Number(params.PageSize ?? params.pageSize) || 10;
    query.append('PageSize', String(pageSize));

    const search = String(params.Search ?? params.search ?? '').trim();
    if (search) query.append('Search', search);

    const sortBy = String(params.SortBy ?? params.sortBy ?? '').trim();
    if (sortBy) query.append('SortBy', sortBy);

    const qs = query.toString();
    const response = await apiClient.get(`/Users/staff${qs ? `?${qs}` : ''}`, { signal });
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
      currentPage: Number(res?.currentPage ?? res?.pageNumber) || pageNumber,
      totalPages: Number(res?.totalPages) || Math.ceil((res?.totalCount ?? rows.length) / pageSize) || 1,
      totalCount: typeof res?.totalCount === 'number' ? res.totalCount : rows.length,
      pageSize: Number(res?.pageSize) || pageSize,
      hasPreviousPage: Boolean(res?.hasPreviousPage),
      hasNextPage: Boolean(res?.hasNextPage),
    };
  },

  /**
   * GET /Users/staff/{id}
   */
  async getStaffUserById(id, { signal } = {}) {
    const response = await apiClient.get(`/Users/staff/${id}`, { signal });
    return response.data;
  },

  /**
   * Attach Employee Profile to existing DomainUser
   * POST /Users/{id}/employee-profile
   * @param {number|string} userId
   * @param {{ salary: number }} payload
   * @returns {Promise<{ employeeId: number }>}
   */
  async attachEmployeeProfile(userId, { salary }) {
    const response = await apiClient.post(`/Users/${userId}/employee-profile`, {
      salary: Number(salary) || 0,
    });
    return response.data;
  },

  /**
   * Attach Trainer Profile to existing DomainUser
   * POST /Users/{id}/trainer-profile
   * @param {number|string} userId
   * @param {{ yearsOfExperience: number, isAvailable?: boolean }} payload
   * @returns {Promise<{ trainerId: number }>}
   */
  async attachTrainerProfile(userId, { yearsOfExperience, isAvailable = true }) {
    const response = await apiClient.post(`/Users/${userId}/trainer-profile`, {
      yearsOfExperience: Number(yearsOfExperience) || 0,
      isAvailable: Boolean(isAvailable),
    });
    return response.data;
  },

  /**
   * Update user roles (PUT /Users/{id}/roles -> 204 No Content)
   * @param {number|string} userId
   * @param {number[]} roleIds
   */
  async updateUserRoles(userId, roleIds) {
    const cleanRoleIds = Array.isArray(roleIds)
      ? roleIds.map((r) => Number(r)).filter((n) => !isNaN(n))
      : [];
    const response = await apiClient.put(`/Users/${userId}/roles`, {
      roleIds: cleanRoleIds,
    });
    if (response.status === 204 || !response.data) {
      return { success: true, userId: Number(userId), roleIds: cleanRoleIds };
    }
    return response.data;
  },
};

export default usersService;
