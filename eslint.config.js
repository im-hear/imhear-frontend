import js from '@eslint/js'
import vue from 'eslint-plugin-vue'
import ts from 'typescript-eslint'
import prettier from 'eslint-config-prettier'

export default ts.config(
  {
    ignores: [
      'dist/**',
      'coverage/**',
      'test-results/**',
      'test-results-pwa/**',
      'test-results-auth-docker/**',
      'test-results-auth-binding/**',
      'playwright-report/**',
      'var/**',
      '.superpowers/**',
    ],
  },
  js.configs.recommended,
  ...ts.configs.recommended,
  ...vue.configs['flat/recommended'],
  {
    files: ['**/*.vue'],
    languageOptions: { parserOptions: { parser: ts.parser } },
    // vue-tsc checks names and DOM types in TypeScript script blocks.
    rules: { 'no-undef': 'off' },
  },
  prettier,
)
