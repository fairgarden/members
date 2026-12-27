'use client'

import type { ReactNode } from 'react'
import { Link as TextLink } from '@fairgarden/design/actions/link'
import { Locale } from '@fairgarden/members/app/[tenant]/[locale]/[prefs]/[flags]/_locales'
import { Link } from '@fairgarden/members/lib/link'
import { Stack } from './Page'

/** On a member's first page: how long they volunteered this year, and that somebody waits for their answer. */
export const HoursLine = ({ sum, isAsked }: { /** In the page's language, or what covers it. */ sum: ReactNode; isAsked: boolean }) => (
  <Stack tight>
    <p>
      <TextLink render={<Link href="/hours" />}>
        <Locale.VolunteerHours />
      </TextLink>
      {': '}
      {sum}
    </p>
    {isAsked ? (
      <p>
        <Locale.WorkedTogetherAsked />{' '}
        <TextLink render={<Link href="/hours" />}>
          <Locale.AnswerThem />
        </TextLink>
      </p>
    ) : null}
  </Stack>
)
