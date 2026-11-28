export {
  MAX_MODEL_FILE_SIZE_BYTES,
  validateModelBuffer,
  validateModelFile,
  validateWebARRocksDescriptor,
} from './validator';
export type {
  ModelValidationResult,
  WebARRocksDescriptorValidationResult,
} from './validator';
export {
  createValidatedCustomModelAsset,
  deriveDisplayNameFromFile,
  revokeCustomModelAsset,
} from './registry';
export type {
  CustomObjectRegistration,
  RegisterModelOutcome,
} from './registry';
export { CustomObjectDrawer } from './CustomObjectDrawer';
