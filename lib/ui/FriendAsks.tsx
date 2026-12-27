'use client'

import { Link as TextLink } from '@fairgarden/design/actions/link'
import { Locale } from '@fairgarden/members/app/[tenant]/[locale]/[prefs]/[flags]/_locales'
import { Link } from '@fairgarden/members/lib/link'

/** On a member's first page: that somebody asks to be friends. */
export const FriendAsks = () => (
  <p>
    <Locale.FriendAsks />{' '}
    <TextLink render={<Link href="/friends" />}>
      <Locale.AnswerThem />
    </TextLink>
  </p>
)
