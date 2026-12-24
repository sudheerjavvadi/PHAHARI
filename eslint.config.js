const { defineConfig } = require('eslint/config');
const expoConfig = require('eslint-config-expo/flat');

module.exports = defineConfig([
  expoConfig,
  {
    ignores: ['dist/**', 'android/**', 'ios/**', 'node_modules/**', '.expo/**'],
  },
  {
    rules: {
      'no-console': ['warn', { allow: ['warn', 'error'] }],
    },
  },
  {
    files: ['app/**/*.ts', 'app/**/*.tsx', 'components/**/*.tsx', 'features/**/*.tsx'],
    rules: {
      'no-restricted-imports': [
        'error',
        {
          patterns: [
            {
              group: ['**/data/fixtures/**', '../data/fixtures/**', '../../data/fixtures/**'],
              message: 'Views must not import synthetic fixtures directly. Use domain/store/composition root.',
            },
            {
              group: ['**/data/adapters/**', '../data/adapters/**', '../../data/adapters/**'],
              message: 'Views must not import concrete adapters directly. Use domain/store/composition root.',
            },
          ],
        },
      ],
    },
  },
]);
