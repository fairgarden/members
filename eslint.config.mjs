import next from 'eslint-config-next/core-web-vitals'
import prettier from 'eslint-config-prettier/flat'
import monolith from '@fairgarden/monolith/eslint'

/*
 * The emails (emails/) are built from the design system's email components
 * (`@fairgarden/design/email/…`) alone: no React Email component, no element
 * of HTML's own, no style or class of their own, nothing of the design
 * system's internals (`utils`) and no web component. What an email needs
 * that the components can't say is a component to add to the design system,
 * not a style to write here.
 */
const webCategories = ['actions', 'content', 'data', 'disclosure', 'feedback', 'forms', 'foundations', 'navigation', 'overlays', 'page']
const emailRules = {
  'no-restricted-imports': [
    'error',
    {
      paths: [
        { name: 'react-email', message: 'Emails use the email components (@fairgarden/design/email/…), never React Email directly.' },
      ],
      patterns: [
        {
          group: ['@react-email/*'],
          message: 'Emails use the email components (@fairgarden/design/email/…), never React Email directly.',
        },
        {
          group: ['@fairgarden/design/utils', '@fairgarden/design/utils/**'],
          message: 'Emails use the email components, not the design system’s internals.',
        },
        {
          group: webCategories.flatMap((category) => [`@fairgarden/design/${category}`, `@fairgarden/design/${category}/**`]),
          message: 'Emails use the email components (@fairgarden/design/email/…), not the web components.',
        },
      ],
    },
  ],
  'no-restricted-syntax': [
    'error',
    {
      selector: 'JSXOpeningElement[name.type="JSXIdentifier"][name.name=/^[a-z]/]',
      message: 'Emails use the email components (@fairgarden/design/email/…), not HTML elements.',
    },
    {
      selector: 'JSXAttribute[name.name=/^(style|className|dangerouslySetInnerHTML)$/]',
      message: 'Emails set no styles of their own: the email components carry every style.',
    },
  ],
}

/** @type {import('eslint').Linter.Config[]} */
const config = [
  // docs/ is its own workspace package and lints itself
  { ignores: ['node_modules/**', 'dist/**', '.next/**', 'docs/**', 'playwright-report/**', 'test-results/**'] },
  ...next,
  prettier,
  ...monolith.configs.recommended,
  { files: ['emails/**/*.ts', 'emails/**/*.tsx'], rules: emailRules },
]

export default config
