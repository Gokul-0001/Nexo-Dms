import js from '@eslint/js';
import globals from 'globals';
import reactHooks from 'eslint-plugin-react-hooks';
import reactRefresh from 'eslint-plugin-react-refresh';
import tseslint from 'typescript-eslint';

// Folders that must not import from each other (see README "Rules").
const featureNames = ['marketing', 'sales', 'payroll', 'clients', 'team', 'finance', 'reports', 'activity', 'settings', 'dashboard', 'auth'];
const featureBoundary = (own) => ({
  files: [`src/features/${own}/**/*.{ts,tsx}`],
  rules: {
    'no-restricted-imports': [
      'error',
      {
        // Another feature's lib/, types and constants are its public surface. Its pages/ and components/ are private.
        patterns: featureNames
          .filter((f) => f !== own)
          .map((f) => ({
            group: [`@/features/${f}/pages/*`, `@/features/${f}/components/*`],
            message: `Do not import UI from the "${f}" feature. Move shared UI to src/shared/ui.`,
          })),
      },
    ],
  },
});

export default tseslint.config(
  { ignores: ['dist', 'node_modules'] },
  js.configs.recommended,
  ...tseslint.configs.recommended,
  {
    files: ['**/*.{ts,tsx}'],
    languageOptions: { ecmaVersion: 2022, globals: globals.browser },
    plugins: { 'react-hooks': reactHooks, 'react-refresh': reactRefresh },
    rules: {
      ...reactHooks.configs.recommended.rules,
      'react-refresh/only-export-components': 'off',
      '@typescript-eslint/no-explicit-any': 'warn',
      '@typescript-eslint/no-unused-vars': ['warn', { argsIgnorePattern: '^_' }],
      '@typescript-eslint/no-non-null-assertion': 'off',
      // These React 19 strictness rules flag intentional patterns here (time-based status, syncing form drafts). Review when moving to server data.
      'react-hooks/purity': 'warn',
      'react-hooks/set-state-in-effect': 'warn',
    },
  },
  // shared code must never depend on feature UI. The data layer (api, types, useAll) may use feature
  // types because the backend contract covers every service; split it per service when the backend is built.
  {
    files: ['src/shared/**/*.{ts,tsx}'],
    ignores: ['src/shared/api/**', 'src/shared/types/**', 'src/shared/hooks/useAll.ts'],
    rules: {
      'no-restricted-imports': [
        'error',
        {
          patterns: [
            {
              group: ['@/features/*', '@/app/*'],
              message: 'shared/ must not import from features/ or app/ (only shared/api and shared/types may use feature types).',
            },
          ],
        },
      ],
    },
  },
  ...featureNames.map(featureBoundary),
);
