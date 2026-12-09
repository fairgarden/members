import type { Metadata } from 'next'
import { ClientProvider } from '@fairgarden/design/utils/ClientProvider'
import '@fairgarden/design/utils/global.css'
import '@fairgarden/design/utils/fonts'
import { indicators } from '@fairgarden/members/lib/indicators'

import './icons.css'
import styles from './layout.module.css'

export const metadata: Metadata = {
  title: 'Members',
  description: 'Your membership, and what you share with the community.',
}

// Every locale, theme and flag combination, for the one tenant a deployment
// serves when it serves one. The pages read the session cookie, so each
// renders on request all the same; this names the variants there are.
export const generateStaticParams = indicators.generateStaticParams

/**
 * The root layout sits below all four segments, as id's does, so the theme
 * can go on <html>, where the design system reads it: `data-theme` forces a
 * mode, and leaving it off follows the OS.
 */
export default indicators.layout(({ children, locale, prefs }) => (
  <html lang={locale} data-theme={prefs.theme}>
    <body className={styles.body}>
      <ClientProvider locale={locale}>{children}</ClientProvider>
    </body>
  </html>
))
