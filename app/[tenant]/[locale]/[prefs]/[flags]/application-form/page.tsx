import type { Metadata } from 'next'
import type { ReactNode } from 'react'
import { Button } from '@fairgarden/design/actions/button'
import { Alert } from '@fairgarden/design/feedback/alert'
import { Field, FieldDescription, FieldLabel } from '@fairgarden/design/forms/field'
import { Input } from '@fairgarden/design/forms/input'
import { Locale } from '@fairgarden/members/app/[tenant]/[locale]/[prefs]/[flags]/_locales'
import { administratorOf } from '@fairgarden/members/lib/administrator'
import { findFormDraft, formAtProcedure, isCurrent, isUnfinished, MOST, type FormDraft, type PolicyDraft, type PolicyDraftList } from '@fairgarden/members/lib/form-drafts'
import { href, signInHref, type Place } from '@fairgarden/members/lib/href'
import { Link } from '@fairgarden/members/lib/link'
import type { PageProps } from '@fairgarden/members/lib/member-page'
import { applicationForm } from '@fairgarden/members/lib/policy'
import { procedureUrl } from '@fairgarden/members/lib/policy-deliveries'
import { KeptForm } from '@fairgarden/members/lib/ui/KeptForm'
import { Note, Page, Section, Stack } from '@fairgarden/members/lib/ui/Page'
import { LocaleApplicationForm } from './_locales'
import { PartList } from './_ui/PartList'
import { discard, keepMine, send, startChanging } from './actions'

export async function generateMetadata(): Promise<Metadata> {
  return { title: await Locale.ApplicationForm.text() }
}

const ERRORS: Record<string, ReactNode> = {
  not_granted: <LocaleApplicationForm.ErrorNotGranted />,
  not_theirs: <LocaleApplicationForm.ErrorNotTheirs />,
  kept_elsewhere: <LocaleApplicationForm.ErrorKeptElsewhere />,
  nothing_changed: <LocaleApplicationForm.ErrorNothingChanged />,
  invalid: <LocaleApplicationForm.ErrorInvalid />,
  unavailable: <LocaleApplicationForm.ErrorUnavailable />,
}

const SeeIt = () => (
  <Button render={<Link href="/application-form/preview" />} nativeButton={false}>
    <LocaleApplicationForm.SeeAsApplicant />
  </Button>
)

/** Where they let this service send their changes: it asks them there, and brings them back. */
function Let({ grantUrl }: { grantUrl: string }) {
  return (
    <Section title={<LocaleApplicationForm.LetTitle />}>
      <p>
        <LocaleApplicationForm.LetNote />
      </p>
      <Stack row>
        <Button variant="solid" render={<a href={`${grantUrl}?${new URLSearchParams({ back: '/application-form' })}`} />} nativeButton={false}>
          <LocaleApplicationForm.Let />
        </Button>
      </Stack>
    </Section>
  )
}

const UNDERWAY: Record<NonNullable<PolicyDraft['status']>['state'], ReactNode> = {
  review: <LocaleApplicationForm.UnderwayReview />,
  open: <LocaleApplicationForm.UnderwayOpen />,
  approved: <LocaleApplicationForm.UnderwayApproved />,
}

/** A change that was sent, and how it is getting on. */
function Underway({ place, status }: { place: Place; status: NonNullable<PolicyDraft['status']> }) {
  return (
    <Section title={<LocaleApplicationForm.Underway />}>
      <p>{UNDERWAY[status.state]}</p>
      <Stack row>
        <Button render={<a href={status.url} />} nativeButton={false}>
          <LocaleApplicationForm.OpenDraft />
        </Button>
        {status.state === 'approved' ? null : (
          <form action={startChanging.bind(null, place)}>
            <Button type="submit">
              <LocaleApplicationForm.GoOn />
            </Button>
          </form>
        )}
      </Stack>
    </Section>
  )
}

/** Where it is changed, when no draft in procedure can be of it. */
const ELSEWHERE: Record<NonNullable<PolicyDraftList['status']['keptElsewhere']>, ReactNode> = {
  repository: <LocaleApplicationForm.KeptElsewhere />,
  organization: <LocaleApplicationForm.KeptByAnother />,
}

/** The change they are putting together, each part of it on a page of its own. */
function Changing({ place, whose, draft, there }: { place: Place; whose: string; draft: FormDraft; there: PolicyDraftList | undefined }) {
  const seen = draft.updatedAt.getTime()
  // It can be read still, and what they wrote taken from here to where it is changed.
  const elsewhere = there?.status.keptElsewhere !== undefined
  const movedOn = !elsewhere && there?.status.granted === true && !isCurrent(draft, there)
  const now = there?.items[0]?.status?.url ?? there?.status.inForce?.url
  return (
    <>
      {movedOn ? (
        <Alert status="warning" statusLabel={<Locale.StatusWarning />} title={<LocaleApplicationForm.MovedOn />}>
          <LocaleApplicationForm.MovedOnNote />
        </Alert>
      ) : null}
      <Section title={<LocaleApplicationForm.Changing />}>
        <Note>
          <LocaleApplicationForm.ChangingLede />
        </Note>
        <PartList place={place} seen={seen} parts={draft.parts} />
        <Stack row>
          <Button render={<Link href="/application-form/new-question" />} nativeButton={false}>
            <LocaleApplicationForm.AddQuestion />
          </Button>
          <Button render={<Link href="/application-form/new-heading" />} nativeButton={false}>
            <LocaleApplicationForm.AddHeading />
          </Button>
          <Button render={<Link href="/application-form/new-words" />} nativeButton={false}>
            <LocaleApplicationForm.AddWords />
          </Button>
        </Stack>
        <Stack row>
          <SeeIt />
        </Stack>
      </Section>
      {there && !elsewhere && !there.status.granted ? <Let grantUrl={there.status.grantUrl} /> : null}
      {movedOn ? (
        <Stack row>
          {now ? (
            <Button render={<a href={now} />} nativeButton={false}>
              <LocaleApplicationForm.SeePolicy />
            </Button>
          ) : null}
          <form action={keepMine.bind(null, place)}>
            <Button type="submit">
              <LocaleApplicationForm.KeepMine />
            </Button>
          </form>
        </Stack>
      ) : !elsewhere && there?.status.granted && draft.parts.length > 0 && !draft.parts.some(isUnfinished) ? (
        <Section title={<LocaleApplicationForm.SendTitle />}>
          <KeptForm action={send.bind(null, place, seen)} whose={whose} signIn={signInHref(place, '/application-form')} again={href('/application-form', place)}>
            <Field name="message">
              <FieldLabel>
                <LocaleApplicationForm.Message />
              </FieldLabel>
              <Input multiline rows={3} maxLength={MOST.message} />
              <FieldDescription>
                <LocaleApplicationForm.MessageNote />
              </FieldDescription>
            </Field>
            <Stack row>
              <Button type="submit" variant="solid">
                <LocaleApplicationForm.Send />
              </Button>
            </Stack>
          </KeptForm>
        </Section>
      ) : null}
      <form action={discard.bind(null, place)}>
        <Button type="submit" variant="text">
          <LocaleApplicationForm.Discard />
        </Button>
      </form>
    </>
  )
}

/**
 * What people are asked when they want to join, for whoever looks after this
 * service: how it is, and a change to it, put together here and sent to
 * procedure, which keeps it and has it approved. Where they have not let this
 * service do that yet, it says how.
 */
export default async function ApplicationFormPage({ params, searchParams }: PageProps & { searchParams: Promise<{ error?: string }> }) {
  const { site, place, member } = await administratorOf(params, '/application-form')
  const { error } = await searchParams
  const [form, there, draft] = await Promise.all([applicationForm(site), formAtProcedure(site, member.sub), findFormDraft(site.tenant, member.sub)])
  const underway = there?.items[0]?.status
  const elsewhere = there?.status.keptElsewhere
  const wrong = error ? (ERRORS[error] ?? ERRORS.unavailable) : undefined
  return (
    <Page title={<Locale.ApplicationForm />} lede={<LocaleApplicationForm.Lede />}>
      {wrong ? (
        <Alert status="danger" statusLabel={<Locale.StatusError />} title={<LocaleApplicationForm.NotSent />}>
          {wrong}
        </Alert>
      ) : null}
      {!there && procedureUrl(site) ? <Alert status="warning" statusLabel={<Locale.StatusWarning />} title={<LocaleApplicationForm.Unreachable />} /> : null}
      {elsewhere ? <p>{ELSEWHERE[elsewhere]}</p> : null}
      {draft ? (
        <Changing place={place} whose={member.sub} draft={draft} there={there} />
      ) : (
        <>
          {form ? null : (
            <p>
              <LocaleApplicationForm.NothingAsked />
            </p>
          )}
          <Stack row>
            {there?.status.granted && !underway && !elsewhere ? (
              <form action={startChanging.bind(null, place)}>
                <Button type="submit" variant="solid">
                  {there.status.inForce ? <LocaleApplicationForm.Change /> : <LocaleApplicationForm.Write />}
                </Button>
              </form>
            ) : null}
            {form && form !== 'unavailable' ? <SeeIt /> : null}
            {there?.status.inForce ? (
              <Button variant="text" render={<a href={there.status.inForce.url} />} nativeButton={false}>
                <LocaleApplicationForm.SeePolicy />
              </Button>
            ) : null}
          </Stack>
          {underway ? <Underway place={place} status={underway} /> : null}
          {there && !elsewhere && !there.status.granted ? <Let grantUrl={there.status.grantUrl} /> : null}
        </>
      )}
      {elsewhere ? null : <Note>{procedureUrl(site) ? <LocaleApplicationForm.KeptNote /> : <LocaleApplicationForm.KeptElsewhere />}</Note>}
    </Page>
  )
}
