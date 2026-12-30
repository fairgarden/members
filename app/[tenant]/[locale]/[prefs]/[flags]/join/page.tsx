import type { Metadata } from 'next'
import { redirect } from 'next/navigation'
import { Button } from '@fairgarden/design/actions/button'
import { Link as TextLink } from '@fairgarden/design/actions/link'
import { Alert } from '@fairgarden/design/feedback/alert'
import { Locale } from '@fairgarden/members/app/[tenant]/[locale]/[prefs]/[flags]/_locales'
import { standingOf } from '@fairgarden/members/lib/admission'
import { boxOfQuestion, findAnswers, valuesOf } from '@fairgarden/members/lib/answers'
import { href, signInHref, withQuery } from '@fairgarden/members/lib/href'
import { Link } from '@fairgarden/members/lib/link'
import { sentToSignIn, type PageProps } from '@fairgarden/members/lib/member-page'
import { applicationForm, unansweredIn } from '@fairgarden/members/lib/policy'
import { ApplicationFields, firstLeft } from '@fairgarden/members/lib/ui/ApplicationFields'
import { KeptForm } from '@fairgarden/members/lib/ui/KeptForm'
import { Note, Page, Stack } from '@fairgarden/members/lib/ui/Page'
import { askedIn } from '@fairgarden/members/lib/unread'
import { viewerOf } from '@fairgarden/members/lib/viewer'
import { handIn } from '../actions'
import { LocaleJoin } from './_locales'

export async function generateMetadata(): Promise<Metadata> {
  return { title: await LocaleJoin.Title.text() }
}

/**
 * The organization's application, for somebody signed in who is no member
 * yet. Handing it in is asking to join. What they wrote is kept either way,
 * and what still needs an answer is marked.
 */
export default async function ApplicationPage({ params, searchParams }: PageProps & { searchParams: Promise<{ referral?: string; left?: string }> }) {
  const { tenant, locale } = await params
  const place = { tenant, locale }
  const asked = await searchParams
  const { referral, left: handedInWithout } = asked
  const code = askedIn(referral)
  const { site, session, member, advisor, settingUp } = await viewerOf(tenant)
  const page = `/join${code ? `?${new URLSearchParams({ referral: code })}` : ''}`
  if (!session) return sentToSignIn(place, withQuery('/join', asked))
  if (member || advisor || settingUp) redirect(href('/', place))
  const [form, kept, standing] = await Promise.all([applicationForm(site), findAnswers(site.tenant, session.sub), standingOf(site, session, 'Preview', code)])
  // Nothing to fill in, or something to do first, which the front page says.
  if (!form || form === 'unavailable' || (!standing.toFill && !kept?.handedInAt)) redirect(href(code ? `/?${new URLSearchParams({ referral: code })}` : '/', place))

  const values = valuesOf(kept?.answers ?? [])
  const left = handedInWithout === undefined ? [] : ((await unansweredIn(site, values)) ?? [])
  const first = firstLeft(form, left)
  return (
    <Page
      eyebrow={
        <TextLink render={<Link href="/" />}>
          <Locale.BecomeAMember />
        </TextLink>
      }
      title={<LocaleJoin.Title />}
      lede={kept?.handedInAt ? <LocaleJoin.ChangeLede /> : undefined}
    >
      {left.length > 0 ? (
        <Alert status="warning" statusLabel={<Locale.StatusWarning />} title={<LocaleJoin.Left left={left.length} />}>
          <LocaleJoin.LeftNote />
        </Alert>
      ) : null}
      <KeptForm action={handIn.bind(null, place, code ?? null)} whose={session.sub} signIn={signInHref(place, page)} again={href(page, place)} opensAt={first && boxOfQuestion(first)}>
        <ApplicationFields form={form} values={values} left={left} />
        <Stack row>
          <Button type="submit" variant="solid" size="lg">
            <LocaleJoin.HandIn />
          </Button>
        </Stack>
        <Note>
          <LocaleJoin.HandInNote />
        </Note>
      </KeptForm>
    </Page>
  )
}
