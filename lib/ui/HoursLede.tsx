'use client'

import { Link as TextLink } from '@fairgarden/design/actions/link'
import { Locale } from '@fairgarden/members/app/[tenant]/[locale]/[prefs]/[flags]/_locales'
import { Link } from '@fairgarden/members/lib/link'

/** Under the title of a member's hours: who sees them, and where they say so. */
export const HoursLede = ({ showsWork }: { /** They show the others what they volunteer for. */ showsWork: boolean }) => (
  <>
    {showsWork ? <Locale.HoursLedeShown /> : <Locale.HoursLede />}{' '}
    <TextLink render={<Link href="/profile" />}>
      <Locale.ChangeProfile />
    </TextLink>
  </>
)
