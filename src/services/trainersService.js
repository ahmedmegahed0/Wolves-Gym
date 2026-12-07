import apiClient from './apiClient';
import axios from 'axios';

/**
 * Trainers Service Module
 * Comprehensive API client for:
 * - Public Trainers showcase: GET /Trainers
 * - Create Trainer: POST /Trainers
 * - Management Trainers table: GET /Trainers/management
 * - Trainer Details: GET /Trainers/{id}
 * - Update Trainer: PATCH /Trainers/{id} (204 No Content)
 * - Current Logged-in Trainer Profile: GET /Trainers/me
 * - Trainer's Customers List: GET /Trainers/{id}/customers
 * - Submit KPI Evaluations: POST /Trainers/{id}/kpi-evaluations
 * - Update KPI Evaluations: PUT /Trainers/{id}/kpi-evaluations
 * - Get KPI Evaluations Summary: GET /Trainers/{id}/kpi-evaluations
 * - Get Daily KPI Evaluations: GET /Trainers/{id}/kpi-evaluations/daily
 */
export const trainersService = {
  /**
   * GET /api/Trainers
   * Public showcase list
   * @param {{ pageNumber?: number, pageSize?: number, search?: string, sortBy?: string, signal?: AbortSignal }} params
   */
  async getPublicTrainers({ pageNumber = 1, pageSize = 8, search = '', sortBy = '', signal } = {}) {
    const query = new URLSearchParams();
    if (pageNumber) query.append('PageNumber', String(pageNumber));
    if (pageSize) query.append('PageSize', String(pageSize));
    if (search && search.trim()) query.append('Search', search.trim());
    if (sortBy && sortBy.trim()) query.append('SortBy', sortBy.trim());

    try {
      const response = await apiClient.get(`/Trainers?${query.toString()}`, { signal });
      const payload = response.data;

      let list = [];
      let totalCount = 0;

      if (payload && Array.isArray(payload.data)) {
        list = payload.data;
        totalCount = payload.totalCount ?? list.length;
      } else if (Array.isArray(payload)) {
        list = payload;
        totalCount = list.length;
      }

      const formatted = list.map((t) => {
        const exp = Number(t.yearsOfExperience) || 1;
        return {
          ...t,
          specialty: t.specialty || (exp >= 5 ? 'إعداد بدني وقوة ولياقة شاملة' : 'كمال أجسام وتدريب وظيفي'),
          badge: t.badge || (exp >= 5 ? 'كابتن أول معتمد' : 'كابتن معتمد'),
          bio: t.bio || `مدرب معتمد بصالة WOLVES بخبرة ${exp} سنوات في إعداد البرامج التدريبية ومتابعة المتدربين.`,
          rating: t.rating ?? null,
          clientsCount: t.clientsCount ?? null,
        };
      });

      return {
        data: formatted,
        totalCount: totalCount ?? formatted.length,
        currentPage: payload?.currentPage ?? pageNumber,
        totalPages: payload?.totalPages ?? (Math.ceil((totalCount ?? formatted.length) / pageSize) || (formatted.length > 0 ? 1 : 0)),
        pageSize: payload?.pageSize ?? pageSize,
      };
    } catch (err) {
      if (axios.isCancel(err) || err.name === 'CanceledError' || err.code === 'ERR_CANCELED') throw err;
      throw err;
    }
  },

  // Alias for backward compatibility
  async getTrainers(params) {
    return this.getPublicTrainers(params);
  },

  /**
   * Helper to fetch full list of trainers for dropdown selections
   * Returns active and available coaches
   */
  async getAllTrainers({ signal } = {}) {
    try {
      const res = await this.getPublicTrainers({ pageSize: 100, signal });
      const list = res.data || [];
      return list.filter((t) => t.isAvailable !== false && t.isActive !== false && t.isTrainerActive !== false);
    } catch (err) {
      console.warn('Failed to load all trainers for dropdown:', err);
      return [];
    }
  },

  /**
   * POST /Trainers
   * Create a new coach account and profile
   * @param {{ name: string, email?: string, phoneNumber?: string, password?: string, confirmPassword?: string, yearsOfExperience?: number, roleIds?: number[], isActive?: boolean, isAvailable?: boolean }} data
   */
  async createTrainer(data) {
    const rawRoleIds = Array.isArray(data.roleIds)
      ? data.roleIds
      : data.role !== undefined && data.role !== null && data.role !== ''
        ? [data.role]
        : [];

    const payload = {
      name: String(data.name || '').trim(),
      email: data.email ? String(data.email).trim() : null,
      phoneNumber: data.phoneNumber ? String(data.phoneNumber).trim() : null,
      password: data.password || undefined,
      confirmPassword: data.confirmPassword || data.password || undefined,
      yearsOfExperience: Number(data.yearsOfExperience) || 0,
      roleIds: rawRoleIds.map((r) => Number(r)).filter((n) => !isNaN(n)),
      isActive: data.isActive !== undefined ? Boolean(data.isActive) : true,
      isAvailable: data.isAvailable !== undefined ? Boolean(data.isAvailable) : true,
    };

    const response = await apiClient.post('/Trainers', payload);
    return response.data;
  },

  /**
   * GET /api/Trainers/management
   * Admin management table with filtering & pagination
   * @param {{ isActive?: boolean|string, isAvailable?: boolean|string, pageNumber?: number, pageSize?: number, search?: string, sortBy?: string, signal?: AbortSignal }} params
   */
  async getTrainersManagement({
    isActive = undefined,
    isAvailable = undefined,
    pageNumber = 1,
    pageSize = 10,
    search = '',
    sortBy = '',
    signal,
  } = {}) {
    const query = new URLSearchParams();
    if (typeof isActive === 'boolean') {
      query.append('IsActive', String(isActive));
    } else if (isActive === 'true' || isActive === 'false') {
      query.append('IsActive', isActive);
    }

    if (typeof isAvailable === 'boolean') {
      query.append('IsAvailable', String(isAvailable));
    } else if (isAvailable === 'true' || isAvailable === 'false') {
      query.append('IsAvailable', isAvailable);
    }

    if (pageNumber) query.append('PageNumber', String(pageNumber));
    if (pageSize) query.append('PageSize', String(pageSize));
    if (search && search.trim()) query.append('Search', search.trim());
    if (sortBy && sortBy.trim()) query.append('SortBy', sortBy.trim());

    try {
      const response = await apiClient.get(`/Trainers/management?${query.toString()}`, { signal });
      const payload = response.data;

      if (payload && Array.isArray(payload.data)) {
        return {
          data: payload.data,
          totalCount: payload.totalCount ?? payload.data.length,
          currentPage: payload.currentPage ?? pageNumber,
          totalPages: payload.totalPages ?? Math.ceil((payload.totalCount ?? 1) / pageSize),
          pageSize: payload.pageSize ?? pageSize,
          hasPreviousPage: Boolean(payload.hasPreviousPage),
          hasNextPage: Boolean(payload.hasNextPage),
        };
      }
      if (Array.isArray(payload)) {
        return {
          data: payload,
          totalCount: payload.length,
          currentPage: pageNumber,
          totalPages: Math.ceil(payload.length / pageSize),
          pageSize,
          hasPreviousPage: pageNumber > 1,
          hasNextPage: false,
        };
      }

      return {
        data: [],
        totalCount: 0,
        currentPage: pageNumber,
        totalPages: 0,
        pageSize,
        hasPreviousPage: false,
        hasNextPage: false,
      };
    } catch (err) {
      if (axios.isCancel(err) || err.name === 'CanceledError' || err.code === 'ERR_CANCELED') throw err;
      throw err;
    }
  },

  // Alias for backward compatibility
  async getManagementTrainers(params) {
    return this.getTrainersManagement(params);
  },

  /**
   * GET /Trainers/{id}
   */
  async getTrainerById(id) {
    const response = await apiClient.get(`/Trainers/${id}`);
    return response.data;
  },

  /**
   * PATCH /Trainers/{id}
   * Update trainer info (returns 204 No Content on success)
   * @param {string|number} id
   * @param {{ name?: string, phoneNumber?: string, yearsOfExperience?: number, isActive?: boolean, isAvailable?: boolean }} data
   */
  async updateTrainer(id, data) {
    const payload = {};
    if (data.name !== undefined) payload.name = String(data.name).trim();
    if (data.phoneNumber !== undefined) payload.phoneNumber = String(data.phoneNumber).trim();
    if (data.yearsOfExperience !== undefined) payload.yearsOfExperience = Number(data.yearsOfExperience);
    if (data.isActive !== undefined) payload.isActive = Boolean(data.isActive);
    if (data.isAvailable !== undefined) payload.isAvailable = Boolean(data.isAvailable);

    const response = await apiClient.patch(`/Trainers/${id}`, payload);
    if (response.status === 204 || !response.data) {
      return { success: true, id: Number(id), ...payload };
    }
    return response.data;
  },

  /**
   * Toggle Trainer active status (account login permission)
   */
  async toggleTrainerActive(id, currentTrainer) {
    const nextStatus = !(currentTrainer.isActive ?? currentTrainer.isTrainerActive ?? true);
    return await this.updateTrainer(id, {
      isActive: nextStatus,
    });
  },

  /**
   * Toggle Trainer booking availability (accepting trainees)
   */
  async toggleTrainerAvailability(id, currentTrainer) {
    const nextAvailability = !(currentTrainer.isAvailable ?? true);
    return await this.updateTrainer(id, {
      isAvailable: nextAvailability,
    });
  },

  /**
   * Toggle Trainer status (Backward compatibility alias)
   */
  async toggleTrainerStatus(id, currentTrainer) {
    return this.toggleTrainerActive(id, currentTrainer);
  },

  /**
   * GET /Trainers/me
   * Profile of currently logged-in trainer
   */
  async getTrainerMe({ signal } = {}) {
    const response = await apiClient.get('/Trainers/me', { signal });
    return response.data;
  },

  /**
   * GET /Trainers/{id}/customers
   * Retrieves the assigned/subscribed athletes for this coach
   * @param {string|number} id
   * @param {{ pageNumber?: number, pageSize?: number, search?: string, sortBy?: string, signal?: AbortSignal }} params
   */
  async getTrainerCustomers(id, { pageNumber = 1, pageSize = 10, search = '', sortBy = '', signal } = {}) {
    const query = new URLSearchParams();
    if (pageNumber) query.append('PageNumber', String(pageNumber));
    if (pageSize) query.append('PageSize', String(pageSize));
    if (search && search.trim()) query.append('Search', search.trim());
    if (sortBy && sortBy.trim()) query.append('SortBy', sortBy.trim());

    const response = await apiClient.get(`/Trainers/${id}/customers?${query.toString()}`, { signal });
    const payload = response.data;

    if (payload && Array.isArray(payload.data)) {
      return {
        data: payload.data,
        totalCount: payload.totalCount ?? payload.data.length,
        currentPage: payload.currentPage ?? pageNumber,
        totalPages: payload.totalPages ?? Math.ceil((payload.totalCount ?? 1) / pageSize),
        pageSize: payload.pageSize ?? pageSize,
        hasPreviousPage: Boolean(payload.hasPreviousPage),
        hasNextPage: Boolean(payload.hasNextPage),
      };
    }

    if (Array.isArray(payload)) {
      return {
        data: payload,
        totalCount: payload.length,
        currentPage: pageNumber,
        totalPages: Math.ceil(payload.length / pageSize),
        pageSize,
        hasPreviousPage: pageNumber > 1,
        hasNextPage: false,
      };
    }

    return {
      data: [],
      totalCount: 0,
      currentPage: pageNumber,
      totalPages: 0,
      pageSize,
      hasPreviousPage: false,
      hasNextPage: false,
    };
  },

  /**
   * POST /Trainers/{id}/kpi-evaluations
   * Submit new KPI evaluations for coach
   * @param {string|number} id
   * @param {{ scores: Array<{ kpiId: number, score: number, comment?: string }> }} payload
   */
  async submitTrainerKpiEvaluations(id, payload) {
    const body = {
      scores: Array.isArray(payload?.scores)
        ? payload.scores.map((s) => ({
            kpiId: Number(s.kpiId),
            score: Number(s.score),
            comment: s.comment ? String(s.comment).trim() : null,
          }))
        : [],
    };

    const response = await apiClient.post(`/Trainers/${id}/kpi-evaluations`, body);
    return response.data;
  },

  /**
   * PUT /Trainers/{id}/kpi-evaluations
   * Update existing KPI evaluations by evaluation record ID
   * @param {string|number} id
   * @param {{ scores: Array<{ id: number, score: number, comment?: string }> }} payload
   */
  async updateTrainerKpiEvaluations(id, payload) {
    const body = {
      scores: Array.isArray(payload?.scores)
        ? payload.scores.map((s) => ({
            id: Number(s.id ?? s.evaluationId ?? s.kpiId),
            score: Number(s.score),
            comment: s.comment ? String(s.comment).trim() : null,
          }))
        : [],
    };

    const response = await apiClient.put(`/Trainers/${id}/kpi-evaluations`, body);
    return response.data;
  },

  /**
   * GET /Trainers/{id}/kpi-evaluations
   * Overall average (meta.overallAverage) and KPI average breakdown (data)
   * @param {string|number} id
   * @param {{ from?: string, to?: string, pageNumber?: number, pageSize?: number, search?: string, sortBy?: string, signal?: AbortSignal }} params
   */
  async getTrainerKpiEvaluations(id, { from = '', to = '', pageNumber = 1, pageSize = 10, search = '', sortBy = '', signal } = {}) {
    const query = new URLSearchParams();
    if (from) query.append('From', from);
    if (to) query.append('To', to);
    if (pageNumber) query.append('PageNumber', String(pageNumber));
    if (pageSize) query.append('PageSize', String(pageSize));
    if (search && search.trim()) query.append('Search', search.trim());
    if (sortBy && sortBy.trim()) query.append('SortBy', sortBy.trim());

    const response = await apiClient.get(`/Trainers/${id}/kpi-evaluations?${query.toString()}`, { signal });
    const res = response.data;
    const kpis = Array.isArray(res?.data) ? res.data : (Array.isArray(res?.kpis) ? res.kpis : []);
    const overallAverage = res?.meta?.overallAverage ?? res?.overallAverage;

    return {
      ...(res && typeof res === 'object' ? res : {}),
      data: kpis,
      kpis,
      overallAverage,
      meta: res?.meta || { trainerId: Number(id), overallAverage },
    };
  },

  /**
   * GET /Trainers/{id}/kpi-evaluations/daily
   * Daily evaluations list with scores breakdown per day
   * @param {string|number} id
   * @param {{ date?: string, from?: string, to?: string, pageNumber?: number, pageSize?: number, search?: string, sortBy?: string, signal?: AbortSignal }} params
   */
  async getTrainerDailyKpiEvaluations(id, { date = '', from = '', to = '', pageNumber = 1, pageSize = 10, search = '', sortBy = '', signal } = {}) {
    const query = new URLSearchParams();
    if (date) query.append('Date', date);
    if (from) query.append('From', from);
    if (to) query.append('To', to);
    if (pageNumber) query.append('PageNumber', String(pageNumber));
    if (pageSize) query.append('PageSize', String(pageSize));
    if (search && search.trim()) query.append('Search', search.trim());
    if (sortBy && sortBy.trim()) query.append('SortBy', sortBy.trim());

    const response = await apiClient.get(`/Trainers/${id}/kpi-evaluations/daily?${query.toString()}`, { signal });
    const payload = response.data;

    if (payload && Array.isArray(payload.data)) {
      return {
        data: payload.data,
        totalCount: payload.totalCount ?? payload.data.length,
        currentPage: payload.currentPage ?? pageNumber,
        totalPages: payload.totalPages ?? Math.ceil((payload.totalCount ?? 1) / pageSize),
        pageSize: payload.pageSize ?? pageSize,
        hasPreviousPage: Boolean(payload.hasPreviousPage),
        hasNextPage: Boolean(payload.hasNextPage),
      };
    }

    if (Array.isArray(payload)) {
      return {
        data: payload,
        totalCount: payload.length,
        currentPage: pageNumber,
        totalPages: Math.ceil(payload.length / pageSize),
        pageSize,
        hasPreviousPage: pageNumber > 1,
        hasNextPage: false,
      };
    }

    return {
      data: [],
      totalCount: 0,
      currentPage: pageNumber,
      totalPages: 0,
      pageSize,
      hasPreviousPage: false,
      hasNextPage: false,
    };
  },
};

// Aliases for unified naming
export const trainerService = trainersService;
export default trainersService;
