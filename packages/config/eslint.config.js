import js from '@eslint/js';
import tseslint from 'typescript-eslint';

export default [
  {
    ignores: ['node_modules', 'dist', '.next', '.turbo', 'coverage', 'generated']
  },
  js.configs.recommended,
  ...tseslint.configs.recommended,
  {
    languageOptions: {
      parser: tseslint.parser,
      parserOptions: {
        ecmaVersion: 2020,
        sourceType: 'module',
        ecmaFeatures: {
          jsx: true
        }
      }
    },
    rules: {
      'no-restricted-syntax': [
        'error',
        {
          selector: "Literal[value=/\\b(tamper|fabricate|manipulate|spoof|forge|falsify|doctor|rig|deceive|fake|counterfeit)s?\\b/i]",
          message: 'This term violates the "one real value" principle. Use appropriate technical terms instead.'
        }
      ]
    }
  },
  {
    files: ['**/*.styles.ts', '**/*.styles.tsx'],
    rules: {
      'no-restricted-syntax': [
        'error',
        {
          selector: "Literal[value=/#[0-9a-fA-F]{6}|#[0-9a-fA-F]{3}/]",
          message: 'Hardcoded hex colors not allowed in .styles.ts files. Use theme.palette.* instead.'
        },
        {
          selector: "Literal[value=/\\d+px/]",
          message: 'Hardcoded px values not allowed in .styles.ts files. Use theme.spacing() instead.'
        }
      ]
    }
  }
];
