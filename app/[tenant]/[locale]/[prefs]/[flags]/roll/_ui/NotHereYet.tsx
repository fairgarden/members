import type { ReactNode } from 'react'
import { Button } from '@fairgarden/design/actions/button'
import { Locale } from '@fairgarden/members/app/[tenant]/[locale]/[prefs]/[flags]/_locales'
import { Link } from '@fairgarden/members/lib/link'
import { Note, Section, Stack } from '@fairgarden/members/lib/ui/Page'

/** On the home page of whoever keeps the list: that some who were invited have not signed in. */
export function NotHereYet({ waiting, note }: { waiting: number; note?: ReactNode }) {
  if (waiting === 0) return null
  return (
    <Section title={<Locale.NotHereYet />}>
      <p>
        <Locale.PeopleNotHere waiting={waiting} />
      </p>
      {note ? <Note>{note}</Note> : null}
      <Stack row>
        <Button render={<Link href="/roll" />} nativeButton={false}>
          <Locale.SeeWho />
        </Button>
      </Stack>
    </Section>
  )
}
