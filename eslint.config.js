import js from '@eslint/js';
import globals from 'globals';
import parser from '@typescript-eslint/parser';
import typescript from '@typescript-eslint/eslint-plugin';
import reactHooks from 'eslint-plugin-react-hooks';
import reactRefresh from 'eslint-plugin-react-refresh';

export default [
  { ignores: ['dist/**', 'node_modules/**'] },
  {
    files: ['**/*.{ts,tsx}'],
    languageOptions: { parser, ecmaVersion: 2020, sourceType: 'module', globals: globals.browser },
    plugins: { '@typescript-eslint': typescript, 'react-hooks': reactHooks, 'react-refresh': reactRefresh },
    rules: { ...js.configs.recommended.rules, ...typescript.configs.recommended.rules, ...reactHooks.configs.recommended.rules, 'no-undef': 'off', 'react-refresh/only-export-components': ['warn', { allowConstantExport: true }], '@typescript-eslint/no-explicit-any': 'warn' },
  },
];
