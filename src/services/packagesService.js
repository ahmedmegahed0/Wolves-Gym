import {
  packageService,
  PACKAGE_TYPES,
  getPackageTypeMeta,
} from './apiClient';

export { packageService, PACKAGE_TYPES, getPackageTypeMeta };
export const packagesService = packageService;
export default packageService;
