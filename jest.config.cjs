module.exports = {
  testEnvironment: 'node',
  testMatch: ['<rootDir>/tests/unit/*.test.ts'],
  transform: {
    '^.+\\.tsx?$': [
      'ts-jest',
      {
        tsconfig: {
          module: 'NodeNext',
          moduleResolution: 'NodeNext',
          allowImportingTsExtensions: true,
          noEmit: true,
          isolatedModules: true,
        },
      },
    ],
  },
};
