import js from '@eslint/js';
import globals from 'globals';
import ts from 'typescript-eslint';
import { readabilityPlugins, readabilityRules } from './scripts/readability.mjs';
export default [
  {
    ignores: [
      'node_modules/**',
      'package/**',
      'artifacts/**',
      '**/temp/**',
      '**/.tmp/**',
      'coverage/**',
      'dist/**',
      '.go-strings-build*/**',
      '.dist-build-*/**'
    ]
  },
  {
    ...js.configs.recommended,
    files: ['**/*.{js,cjs,mjs}'],
    languageOptions: { ecmaVersion: 'latest', sourceType: 'commonjs', globals: globals.node },
    rules: {
      ...js.configs.recommended.rules,
      'no-unused-vars': ['error', { argsIgnorePattern: '^_', caughtErrorsIgnorePattern: '^_' }]
    }
  },
  { files: ['**/*.mjs'], languageOptions: { sourceType: 'module' } },
  ...ts.configs.recommended.map((config) => ({ ...config, files: ['**/*.{ts,mts,cts}'] })),
  {
    files: ['**/*.{ts,mts,cts}'],
    languageOptions: { globals: globals.node },
    rules: { '@typescript-eslint/no-require-imports': ['error', { allowAsImport: true }] }
  },
  { files: ['test/**/*.js', 'scripts/test-artifacts.js'], rules: { 'no-sparse-arrays': 'off' } },
  {
    files: ['test/types/**'],
    rules: { '@typescript-eslint/no-unused-vars': 'off', '@typescript-eslint/no-this-alias': 'off' }
  },
  {
    files: ['index.d.ts'],
    rules: {
      '@typescript-eslint/no-wrapper-object-types': 'off',
      '@typescript-eslint/no-unsafe-function-type': 'off',
      '@typescript-eslint/no-empty-object-type': 'off'
    }
  },
  {
    name: 'go-strings/readability',
    files: ['**/*.{js,cjs,mjs,ts,cts,mts}'],
    plugins: readabilityPlugins,
    rules: {
      ...readabilityRules,
      'no-restricted-syntax': [
        'error',
        {
          selector: 'IfStatement > ReturnStatement',
          message: 'Put conditional returns inside braces, with the return on its own line.'
        }
      ]
    }
  },
  {
    files: ['scripts/lib/check-library-readme.cjs'],
    rules: {
      'jsdoc/lines-before-block': 'off',
      '@stylistic/padding-line-between-statements': 'off',
      'no-restricted-syntax': 'off'
    }
  }
];
