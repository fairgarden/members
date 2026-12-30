import type { Metadata } from 'next'
import { redirect } from 'next/navigation'
import { Link as TextLink } from '@fairgarden/design/actions/link'
import { Locale } from '@fairgarden/members/app/[tenant]/[locale]/[prefs]/[flags]/_locales'
import { administratorOf } from '@fairgarden/members/lib/administrator'
import { asAsked, findFormDraft } from '@fairgarden/members/lib/form-drafts'
import { href } from '@fairgarden/members/lib/href'
import { Link } from '@fairgarden/members/lib/link'
import type { PageProps } from '@fairgarden/members/lib/member-page'
import { applicationForm } from '@fairgarden/members/lib/policy'
import { ApplicationFields } from '@fairgarden/members/lib/ui/ApplicationFields'
import { Page, Stack } from '@fairgarden/members/lib/ui/Page'
import { LocaleApplicationForm } from '../_locales'

export async function generateMetadata(): Promise<Metadata> {
  return { title: await Locale.ApplicationForm.text() }
}

/** The application as somebody who wants to join sees it, with the change they are making to it. It can be tried, and is sent nowhere. */
export default async function PreviewPage({ params, searchParams }: PageProps) {
  const { site, place, member } = await administratorOf({ params, searchParams }, '/application-form/preview')
  const draft = await findFormDraft(site.tenant, member.sub)
  const told = draft ? asAsked(draft.parts) : await applicationForm(site)
  const form = told === 'unavailable' ? undefined : told
  if (!form) redirect(href('/application-form', place))
  return (
    <Page
      eyebrow={
        <TextLink render={<Link href="/application-form" />}>
          <Locale.ApplicationForm />
        </TextLink>
      }
      title={draft ? <LocaleApplicationForm.Changing /> : <Locale.ApplicationForm />}
      lede={<LocaleApplicationForm.PreviewLede />}
    >
      <Stack>
        <ApplicationFields form={form} values={{}} left={[]} />
      </Stack>
    </Page>
  )
}
