/**
 * Jest setup file for mocking native modules that are not available in test environment
 */

// Mock bcrypt for test environment (native module not available)
jest.mock('bcrypt', () => ({
  hash: jest.fn(async (password: string) => `hashed_${password}`),
  compare: jest.fn(async (password: string, hash: string) => hash === `hashed_${password}`),
}));
