import apiClient from './apiClient';

/**
 * Roles Lookup Service
 * Handles GET /roles/list
 */
export const rolesService = {
  /**
   * Fetch dynamic roles list
   * GET /roles/list
   * @param {{ isSystem?: boolean }} params
   * @param {{ signal?: AbortSignal }} options
   * @returns {Promise<Array<{ id: number, name: string }>>}
   */
  async getRolesList(params = {}, { signal } = {}) {
    const query = new URLSearchParams();
    if (typeof params?.isSystem === 'boolean') {
      query.append('isSystem', String(params.isSystem));
    }
    const qs = query.toString();
    const url = `/roles/list${qs ? `?${qs}` : ''}`;
    const response = await apiClient.get(url, { signal });
    const data = response.data;
    if (Array.isArray(data)) return data;
    if (Array.isArray(data?.data)) return data.data;
    if (Array.isArray(data?.items)) return data.items;
    return [];
  },
};

export const getRolesList = rolesService.getRolesList;
export default rolesService;
