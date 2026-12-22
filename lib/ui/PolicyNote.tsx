import type { ReactNode } from 'react'
import { Link as TextLink } from '@fairgarden/design/actions/link'
import { Locale } from '@fairgarden/members/app/[tenant]/[locale]/[prefs]/[flags]/_locales'
import { Link } from '@fairgarden/members/lib/link'
import { Note } from './Page'

/** A sentence the organization's policy decides, and the way to read it. */
export function PolicyNote({ children }: { children: ReactNode }) {
  return (
    <Note>
      {children}{' '}
      <TextLink render={<Link href="/policy" />}>
        <Locale.ReadThePolicy />
      </TextLink>
    </Note>
  )
}
