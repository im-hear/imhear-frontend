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
      '.auth-peer/**',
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
  {
    files: [
      'src/components/{common,ui}/**/*.{ts,vue}',
      'src/{lib,utils,stores}/**/*.{ts,vue}',
    ],
    rules: {
      'no-restricted-imports': [
        'error',
        {
          patterns: [
            {
              regex: '^(?:@/|(?:\\.\\./)+)(?:features|views|app)(?:/|$)',
              message: '공통 모듈은 기능·화면·앱에 의존하지 않습니다.',
            },
          ],
        },
      ],
    },
  },
  {
    files: ['src/features/**/*.{ts,vue}'],
    rules: {
      'no-restricted-imports': [
        'error',
        {
          patterns: [
            {
              regex: '^(?:@/|(?:\\.\\./)+)(?:views|app)(?:/|$)',
              message: '기능 모듈은 화면·앱에 의존하지 않습니다.',
            },
          ],
        },
      ],
    },
  },
  {
    files: ['tools/*.mjs'],
    languageOptions: {
      globals: {
        process: 'readonly',
        console: 'readonly',
        fetch: 'readonly',
        AbortSignal: 'readonly',
        setTimeout: 'readonly',
        clearTimeout: 'readonly',
      },
    },
  },
)
