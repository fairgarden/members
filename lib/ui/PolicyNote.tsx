import type { ReactNode } from 'react'
import { Link as TextLink } from '@fairgarden/design/actions/link'
import { Locale } from '@fairgarden/members/app/[tenant]/[locale]/[prefs]/[flags]/_locales'
import { idHref, type Place } from '@fairgarden/members/lib/href'
import type { Site } from '@fairgarden/members/lib/site'
import { Note } from './Page'

/** A sentence the organization's policy decides, and the way to read it: the id service shows it in full, on this site. */
export function PolicyNote({ site, place, children }: { site: Site; place: Place; children: ReactNode }) {
  return (
    <Note>
      {children}{' '}
      <TextLink href={idHref(site.issuer, '/policy', place.locale)}>
        <Locale.ReadThePolicy />
      </TextLink>
    </Note>
  )
}
