'use client'

import { GROUND_COLORS } from '@fairgarden/members/lib/ground'
import { useTheme } from '@fairgarden/members/lib/theme'

/** The browser's own bar over the page, or the phone's over an installed app, in the color of the ground: in the theme chosen, or else the device's. */
export function WindowColor() {
  const [theme] = useTheme()
  if (theme) return <meta key={theme} name="theme-color" content={GROUND_COLORS[theme]} />
  return (
    <>
      <meta key="by-device-light" name="theme-color" media="(prefers-color-scheme: light)" content={GROUND_COLORS.light} />
      <meta key="by-device-dark" name="theme-color" media="(prefers-color-scheme: dark)" content={GROUND_COLORS.dark} />
    </>
  )
}
