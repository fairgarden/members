'use client'

import { Button } from '@fairgarden/design/actions/button'
import { Locale } from '@fairgarden/members/app/[tenant]/[locale]/[prefs]/[flags]/_locales'
import { Link } from '@fairgarden/members/lib/link'
import { Stack } from './Page'

/** The heading of the form, for a link to it. */
export const LOG_ID = 'log-hours'

/** Over a member's hours: the way to the form, which can be far down, and for whoever may let people in, to everybody's. */
export const HoursWays = ({ logs, confirms }: { /** They can log any. */ logs: boolean; confirms: boolean }) =>
  logs || confirms ? (
    <Stack row>
      {logs ? (
        <Button render={<a href={`#${LOG_ID}`} />} nativeButton={false}>
          <Locale.GoLogHours />
        </Button>
      ) : null}
      {confirms ? (
        <Button render={<Link href="/hours/everyone" />} nativeButton={false}>
          <Locale.SeeEveryonesHours />
        </Button>
      ) : null}
    </Stack>
  ) : null
