import apiClient, { customerService } from './apiClient';

/**
 * Customers Service Module
 * Handles:
 * - POST /customers
 * - GET /customers
 * - GET /customers/{id}
 * - PATCH /customers/{id}
 * - PATCH /customers/{id}/approval-status
 * - POST /customers/{id}/behavior-notes
 * - GET /customers/{id}/behavior-notes
 * - GET /customers/{id}/attendances
 * - GET /customers/{id}/subscriptions
 * - GET /customers/me
 */
/**
 * POST /customers
 * Direct Customer Onboarding from Reception/Admin Dashboard
 * @param {object} customerData
 */
export const createCustomerDirectly = async (customerData) => {
  const cleanNum = (val) => {
    if (val === '' || val === null || val === undefined) return null;
    const num = Number(val);
    return !isNaN(num) && num > 0 ? num : null;
  };

  const response = await apiClient.post('/customers', {
    name: customerData.name?.trim() || '',
    email: customerData.email?.trim() || '',
    phoneNumber: customerData.phoneNumber?.trim() || '',
    password: customerData.password,
    confirmPassword: customerData.confirmPassword,
    isActive: customerData.isActive ?? true,
    code: customerData.code?.trim() || '',
    height: cleanNum(customerData.height),
    weight: cleanNum(customerData.weight),
    age: cleanNum(customerData.age),
    injuries: customerData.injuries?.trim() || null,
    chronicDiseases: customerData.chronicDiseases?.trim() || null,
    musclePercentage: cleanNum(customerData.musclePercentage),
    fatPercentage: cleanNum(customerData.fatPercentage),
    notes: customerData.notes?.trim() || null
  });
  return response.data;
};

export const customersService = {
  /**
   * POST /api/customers
   */
  createCustomerDirectly,

  /**
   * GET /customers
   * Query: { ApprovalStatus, PageNumber, PageSize, Search, SortBy }
   */
  async getCustomers(params = {}) {
    const res = await customerService.getCustomers(params);
    const rows = Array.isArray(res?.data)
      ? res.data
      : Array.isArray(res?.items)
        ? res.items
        : [];
    return {
      ...res,
      data: rows,
      items: rows,
    };
  },

  /**
   * GET /customers/{id}
   * Get single customer full profile by ID
   * @param {number|string} id
   * @param {{ signal?: AbortSignal }} options
   */
  async getCustomerById(id, { signal } = {}) {
    const cleanId = Number(id);
    const response = await apiClient.get(`/customers/${cleanId}`, { signal });
    return response.data;
  },

  /**
   * PATCH /customers/{id}
   * Update customer profile details
   * @param {number|string} id
   * @param {object} data
   */
  async updateCustomer(id, data = {}) {
    const cleanId = Number(id);
    const cleanPositiveNum = (val) => {
      if (val === '' || val === null || val === undefined) return null;
      const num = Number(val);
      return !isNaN(num) && num > 0 ? num : null;
    };
    const cleanPercentage = (val) => {
      if (val === '' || val === null || val === undefined) return null;
      const num = Number(val);
      return !isNaN(num) && num >= 0 && num <= 100 ? num : null;
    };

    const payload = {
      name: String(data.name || '').trim(),
      phoneNumber: String(data.phoneNumber || '').trim(),
      isActive: data.isActive !== undefined ? Boolean(data.isActive) : true,
      height: cleanPositiveNum(data.height),
      weight: cleanPositiveNum(data.weight),
      age: cleanPositiveNum(data.age),
      musclePercentage: cleanPercentage(data.musclePercentage),
      fatPercentage: cleanPercentage(data.fatPercentage),
      injuries: String(data.injuries || '').trim(),
      chronicDiseases: String(data.chronicDiseases || '').trim(),
      notes: String(data.notes || '').trim(),
    };

    if (data.code && String(data.code).trim()) {
      payload.code = String(data.code).trim().toUpperCase();
    }
    if (data.approvalStatus !== undefined && data.approvalStatus !== null && data.approvalStatus !== '') {
      payload.approvalStatus = Number(data.approvalStatus);
    }

    try {
      const response = await apiClient.patch(`/customers/${cleanId}`, payload);
      return response.data || { success: true };
    } catch (patchErr) {
      if (patchErr.response?.status === 405) {
        const putRes = await apiClient.put(`/customers/${cleanId}`, payload);
        return putRes.data || { success: true };
      }
      throw patchErr;
    }
  },

  /**
   * PATCH /customers/{id}/approval-status
   * Change customer approval status (0: Pending, 1: Approved, 2: Rejected)
   * @param {number|string} id
   * @param {number|string|{ status: number }} data
   */
  async changeApprovalStatus(id, data) {
    const cleanId = Number(id);
    const statusVal = typeof data === 'object' && data !== null && data.status !== undefined 
      ? Number(data.status) 
      : Number(data);
    
    const payload = { status: statusVal };
    const response = await apiClient.patch(`/customers/${cleanId}/approval-status`, payload);
    return response.data || { success: true };
  },

  /**
   * POST /customers/{id}/behavior-notes
   * Add a behavior note to member's record
   * @param {number|string} id
   * @param {string|{ description: string }} descriptionOrData
   */
  async addBehaviorNote(id, descriptionOrData) {
    const cleanId = Number(id);
    const description = typeof descriptionOrData === 'object' && descriptionOrData !== null 
      ? String(descriptionOrData.description || descriptionOrData.Description || '').trim() 
      : String(descriptionOrData || '').trim();

    if (!description) {
      throw new Error('وصف الملاحظة مطلوب');
    }

    const payload = { description };
    const response = await apiClient.post(`/customers/${cleanId}/behavior-notes`, payload);
    return response.data;
  },

  /**
   * GET /customers/{id}/behavior-notes
   * Get behavior notes timeline for a member
   * @param {number|string} id
   * @param {{ pageNumber?: number, pageSize?: number, search?: string, sortBy?: string }} params
   * @param {{ signal?: AbortSignal }} options
   */
  async getCustomerBehaviorNotes(id, params = {}, { signal } = {}) {
    const cleanId = Number(id);
    const query = new URLSearchParams();

    if (params.pageNumber || params.PageNumber) {
      query.append('PageNumber', String(params.pageNumber || params.PageNumber));
    }
    if (params.pageSize || params.PageSize) {
      query.append('PageSize', String(params.pageSize || params.PageSize));
    }
    if (params.search || params.Search) {
      query.append('Search', String(params.search || params.Search).trim());
    }
    if (params.sortBy || params.SortBy) {
      query.append('SortBy', String(params.sortBy || params.SortBy).trim());
    }

    const qs = query.toString();
    const url = `/customers/${cleanId}/behavior-notes${qs ? `?${qs}` : ''}`;
    const response = await apiClient.get(url, { signal });
    return response.data;
  },

  /**
   * GET /customers/{id}/attendances
   * Get customer attendances for a specific month and year
   * @param {number|string} id
   * @param {number} month (1-12)
   * @param {number} year (e.g. 2026)
   * @param {{ signal?: AbortSignal }} options
   */
  async getCustomerAttendances(id, month, year, { signal } = {}) {
    const cleanId = Number(id);
    const query = new URLSearchParams();

    if (month !== undefined && month !== null) {
      query.append('Month', String(month));
    }
    if (year !== undefined && year !== null) {
      query.append('Year', String(year));
    }

    const qs = query.toString();
    const url = `/customers/${cleanId}/attendances${qs ? `?${qs}` : ''}`;
    const response = await apiClient.get(url, { signal });
    return response.data;
  },

  /**
   * GET /customers/{id}/subscriptions
   * Get paginated subscriptions history for a specific customer
   * @param {number|string} customerId
   * @param {{ status?: number|string, type?: number|string, pageNumber?: number, pageSize?: number, search?: string, sortBy?: string }} params
   * @param {{ signal?: AbortSignal }} options
   */
  async getCustomerSubscriptions(customerId, params = {}, { signal } = {}) {
    const cleanId = Number(customerId);
    const query = new URLSearchParams();

    const status = params.status ?? params.Status;
    if (status !== undefined && status !== null && status !== '') {
      query.append('Status', String(status));
    }
    const type = params.type ?? params.Type;
    if (type !== undefined && type !== null && type !== '') {
      query.append('Type', String(type));
    }
    const pageNumber = params.pageNumber ?? params.PageNumber;
    if (pageNumber) query.append('PageNumber', String(pageNumber));

    const pageSize = params.pageSize ?? params.PageSize;
    if (pageSize) query.append('PageSize', String(pageSize));

    const search = params.search ?? params.Search;
    if (search && String(search).trim()) query.append('Search', String(search).trim());

    const sortBy = params.sortBy ?? params.SortBy;
    if (sortBy && String(sortBy).trim()) query.append('SortBy', String(sortBy).trim());

    const qs = query.toString();
    const url = `/customers/${cleanId}/subscriptions${qs ? `?${qs}` : ''}`;
    const response = await apiClient.get(url, { signal });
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
      currentPage: Number(res?.currentPage ?? res?.pageNumber) || Number(pageNumber) || 1,
      totalPages: Number(res?.totalPages) || 1,
      totalCount: typeof res?.totalCount === 'number' ? res.totalCount : rows.length,
      pageSize: Number(res?.pageSize) || Number(pageSize) || 10,
      hasPreviousPage: Boolean(res?.hasPreviousPage),
      hasNextPage: Boolean(res?.hasNextPage),
    };
  },

  /**
   * GET /customers/me
   * Get currently logged-in customer's profile
   */
  async getCustomerMe() {
    return customerService.getCustomerMe();
  },
};

export default customersService;
