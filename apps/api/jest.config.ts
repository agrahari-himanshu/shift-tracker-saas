import type { Config } from 'jest';

const config: Config = {
  displayName: 'api',
  preset: 'ts-jest',
  testEnvironment: 'node',
  roots: ['<rootDir>/src', '<rootDir>/test'],
  setupFilesAfterEnv: ['<rootDir>/test/setup.ts'],
  testMatch: ['**/__tests__/**/*.ts', '**/*.+(spec|test).ts', '**/*.e2e-spec.ts'],
  moduleFileExtensions: ['js', 'json', 'ts'],
  collectCoverageFrom: [
    'src/**/*.ts',
    '!src/**/*.module.ts',
    '!src/main.ts',
    '!src/**/*.interface.ts',
    '!src/**/*.dto.ts',
  ],
  coveragePathIgnorePatterns: ['/node_modules/', '/dist/'],
  transform: {
    '^.+\\.tsx?$': ['ts-jest', {
      tsconfig: '<rootDir>/tsconfig.json',
      useESM: false,
    }],
  },
  moduleNameMapper: {
    '^@/(.*)$': '<rootDir>/src/$1',
    '^@shift-tracker/cache$': '<rootDir>/../../packages/cache/src',
    '^@shift-tracker/cache-service$': '<rootDir>/../../packages/cache-service/src',
    '^@shift-tracker/decorators$': '<rootDir>/../../packages/decorators/src',
    '^@shift-tracker/exceptions$': '<rootDir>/../../packages/exceptions/src',
    '^@shift-tracker/logging$': '<rootDir>/../../packages/logging/src',
    '^@shift-tracker/types$': '<rootDir>/../../packages/types/src',
  },
};

export default config;
