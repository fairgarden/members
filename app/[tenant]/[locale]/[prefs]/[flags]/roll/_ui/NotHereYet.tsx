import type { ReactNode } from 'react'
import { Button } from '@fairgarden/design/actions/button'
import { Locale } from '@fairgarden/members/app/[tenant]/[locale]/[prefs]/[flags]/_locales'
import { Link } from '@fairgarden/members/lib/link'
import { Note, Section, Stack } from '@fairgarden/members/lib/ui/Page'

/** On the home page of whoever keeps the list: that some who were invited have not signed in, or have, and nobody has given them their position. */
export function NotHereYet({ waiting, toGive, note }: { waiting: number; toGive: number; note?: ReactNode }) {
  if (waiting + toGive === 0) return null
  return (
    <Section title={waiting > 0 ? <Locale.NotHereYet /> : <Locale.ToGive />}>
      {waiting > 0 ? (
        <p>
          <Locale.PeopleNotHere waiting={waiting} />
        </p>
      ) : null}
      {toGive > 0 ? (
        <p>
          <Locale.PeopleWithoutPosition people={toGive} />
        </p>
      ) : null}
      {note ? <Note>{note}</Note> : null}
      <Stack row>
        <Button render={<Link href="/roll" />} nativeButton={false}>
          <Locale.SeeWho />
        </Button>
      </Stack>
    </Section>
  )
}
