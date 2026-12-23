import js from '@eslint/js';
import { defineConfig, globalIgnores } from 'eslint/config';
import reactHooks from 'eslint-plugin-react-hooks';
import globals from 'globals';
import tseslint from 'typescript-eslint';

export default defineConfig([
  globalIgnores(['dist']),
  js.configs.recommended,
  tseslint.configs.recommended,
  {
    files: ['src/**/*.{ts,tsx}'],
    extends: [reactHooks.configs.flat.recommended],
    languageOptions: { globals: globals.browser },
    rules: {
      // a missing dependency is a bug here, not a hint; useDisposable takes deps like useMemo
      'react-hooks/exhaustive-deps': ['error', { additionalHooks: '^useDisposable$' }],
      // React Three Fiber animates by changing three.js objects inside useFrame
      'react-hooks/immutability': 'off',
      // worth improving, but harmless today: shown without failing the check
      'react-hooks/refs': 'warn',
      'react-hooks/set-state-in-effect': 'warn',
    },
  },
  {
    files: ['*.{js,ts}'],
    languageOptions: { globals: globals.node },
  },
]);
