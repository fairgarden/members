import type { Metadata } from 'next'
import { redirect } from 'next/navigation'
import type { ReactNode } from 'react'
import { Button } from '@fairgarden/design/actions/button'
import { Link as TextLink } from '@fairgarden/design/actions/link'
import { Locale } from '@fairgarden/members/app/[tenant]/[locale]/[prefs]/[flags]/_locales'
import { administratorOf } from '@fairgarden/members/lib/administrator'
import { findFormDraft, kindOf, PART_KINDS, type PartKind } from '@fairgarden/members/lib/form-drafts'
import { href, signInHref } from '@fairgarden/members/lib/href'
import { Link } from '@fairgarden/members/lib/link'
import type { PageProps } from '@fairgarden/members/lib/member-page'
import { KeptForm } from '@fairgarden/members/lib/ui/KeptForm'
import { Page, Stack } from '@fairgarden/members/lib/ui/Page'
import { LocaleApplicationForm } from '../_locales'
import { PartFields } from '../_ui/PartFields'
import { removePart, savePart } from '../actions'

type Params = PageProps['params'] & Promise<{ part: string }>

export async function generateMetadata(): Promise<Metadata> {
  return { title: await Locale.ApplicationForm.text() }
}

const NEW: Record<PartKind, ReactNode> = { question: <LocaleApplicationForm.NewQuestion />, heading: <LocaleApplicationForm.NewHeading />, words: <LocaleApplicationForm.NewWords /> }
const THERE: Record<PartKind, ReactNode> = { question: <LocaleApplicationForm.AQuestion />, heading: <LocaleApplicationForm.AHeading />, words: <LocaleApplicationForm.SomeWords /> }

/** One part of the application they are changing: by where it is in it, `3`, or `new-question` for another. */
export default async function PartPage({ params }: { params: Params }) {
  const { part: which } = await params
  const { site, place, member } = await administratorOf(params, '/application-form')
  const draft = await findFormDraft(site.tenant, member.sub)
  const added = PART_KINDS.find((kind) => which === `new-${kind}`)
  const index = /^\d{1,3}$/.test(which) ? Number(which) - 1 : -1
  const part = draft?.parts[index]
  const kind = part ? kindOf(part) : added
  if (!draft || !kind) redirect(href('/application-form', place))
  const seen = draft.updatedAt.getTime()
  const others = part ? draft.parts.filter((_, at) => at !== index) : draft.parts
  return (
    <Page
      eyebrow={
        <TextLink render={<Link href="/application-form" />}>
          <LocaleApplicationForm.Changing />
        </TextLink>
      }
      title={(part ? THERE : NEW)[kind]}
    >
      <KeptForm action={savePart.bind(null, place, seen, part ? index : kind)} whose={member.sub} signIn={signInHref(place, `/application-form/${which}`)} again={href(`/application-form/${which}`, place)}>
        <PartFields kind={kind} part={part} others={others} after={part ? index : others.length} />
        <Stack row>
          <Button type="submit" variant="solid">
            <LocaleApplicationForm.Save />
          </Button>
        </Stack>
      </KeptForm>
      {part ? (
        <form action={removePart.bind(null, place, seen, index)}>
          <Button type="submit" variant="text">
            <LocaleApplicationForm.Remove />
          </Button>
        </form>
      ) : null}
    </Page>
  )
}
