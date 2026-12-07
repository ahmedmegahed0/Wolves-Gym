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
    const list = Array.isArray(data)
      ? data
      : Array.isArray(data?.data)
        ? data.data
        : Array.isArray(data?.items)
          ? data.items
          : [];
    if (list.length > 0) {
      try {
        localStorage.setItem('gym_roles_cache', JSON.stringify(list));
      } catch {}
    }
    return list;
  },
};

export const getRolesList = rolesService.getRolesList;
export default rolesService;
