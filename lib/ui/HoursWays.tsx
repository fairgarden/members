'use client'

import { Button } from '@fairgarden/design/actions/button'
import { Locale } from '@fairgarden/members/app/[tenant]/[locale]/[prefs]/[flags]/_locales'
import { LOG_ID } from '@fairgarden/members/lib/hours-written'
import { Link } from '@fairgarden/members/lib/link'
import { Stack } from './Page'

/** Over a member's hours: the way to the form, which can be far down, and for whoever may let people in, to everybody's. */
export const HoursWays = ({ logs, confirms }: { /** They can log any. */ logs: boolean; confirms: boolean }) =>
  logs || confirms ? (
    <Stack row>
      {logs ? (
        <Button render={<Link href={`/hours#${LOG_ID}`} />} nativeButton={false}>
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
