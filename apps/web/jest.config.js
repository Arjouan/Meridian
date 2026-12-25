/** @type {import('jest').Config} */
module.exports = {
  testEnvironment: 'node',
  testRegex: 'lib/.*\\.spec\\.ts$',
  transform: {
    // Next.js compiles the app; tests only need plain CommonJS.
    '^.+\\.ts$': [
      'ts-jest',
      { tsconfig: { module: 'commonjs', moduleResolution: 'node', esModuleInterop: true, strict: true } },
    ],
  },
  moduleFileExtensions: ['ts', 'js', 'json'],
};
