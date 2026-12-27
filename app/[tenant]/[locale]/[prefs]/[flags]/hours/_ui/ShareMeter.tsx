'use client'

import { Meter } from '@fairgarden/design/feedback/meter'

/** How far along somebody is with hours that the documents ask, whose words name it. Every length is in the page's language already. */
export const ShareMeter = ({ minutes, needed, shown, read, labelledBy }: { minutes: number; needed: number; shown: string; /** The same, for someone who hears it. */ read: string; labelledBy: string }) => (
  <Meter value={Math.min(minutes, needed)} max={needed} formatValue={() => shown} getAriaValueText={() => read} aria-labelledby={labelledBy} />
)
