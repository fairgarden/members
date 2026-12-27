import type { Metadata } from 'next'
import { redirect } from 'next/navigation'
import type { ReactNode } from 'react'
import { Button } from '@fairgarden/design/actions/button'
import { Link as TextLink } from '@fairgarden/design/actions/link'
import { SpecList, SpecListItem } from '@fairgarden/design/data/spec-list'
import { Alert } from '@fairgarden/design/feedback/alert'
import { Locale } from '@fairgarden/members/app/[tenant]/[locale]/[prefs]/[flags]/_locales'
import { confirm, decline } from '@fairgarden/members/app/[tenant]/[locale]/[prefs]/[flags]/actions'
import { LocaleApplicants } from '@fairgarden/members/app/[tenant]/[locale]/[prefs]/[flags]/applicants/_locales'
import { applicantOf, type EmailNeed } from '@fairgarden/members/lib/admission'
import { findAnswers } from '@fairgarden/members/lib/answers'
import { confirmerOf } from '@fairgarden/members/lib/confirmer'
import { dayIn } from '@fairgarden/members/lib/hours-written'
import { href, signInHref } from '@fairgarden/members/lib/href'
import { Link } from '@fairgarden/members/lib/link'
import type { PageProps } from '@fairgarden/members/lib/member-page'
import { findApplication, findMember, nameOf } from '@fairgarden/members/lib/members'
import type { AskedFact } from '@fairgarden/members/lib/policy'
import { AnswerList } from '@fairgarden/members/lib/ui/AnswerList'
import { FactFields } from '@fairgarden/members/lib/ui/FactFields'
import { KeptForm } from '@fairgarden/members/lib/ui/KeptForm'
import { Note, Page, Section, Stack } from '@fairgarden/members/lib/ui/Page'
import { RequirementState } from '@fairgarden/members/lib/ui/Requirements'
import styles from '../applicants.module.css'

type Params = PageProps['params'] & Promise<{ name: string }>

export async function generateMetadata(): Promise<Metadata> {
  return { title: await Locale.Applicants.text() }
}

/** Why somebody can't be let in whatever they have done: what they are told themselves, on their own page. */
const EMAIL_NEEDS: Record<EmailNeed, ReactNode> = {
  unshared: <LocaleApplicants.EmailUnshared />,
  unverified: <LocaleApplicants.EmailUnverified />,
}

const BACK = (
  <TextLink render={<Link href="/applicants" />}>
    <Locale.Applicants />
  </TextLink>
)

/**
 * Somebody who asked to join, and each thing the organization's documents ask
 * of them: whoever the documents leave it to says which are done. Once they
 * all are, saving it makes them a member. What they answered on the
 * organization's application is here too, and still is once they have joined.
 */
export default async function ApplicantPage({ params }: { params: Params }) {
  const { site, place, member: confirmer } = await confirmerOf(params, '/applicants')
  const { locale, name } = await params
  const page = `/applicants/${name}`
  const sub = decodeURIComponent(name)
  const found = await findApplication(site.tenant, sub)
  if (!found || found.declinedAt) {
    const [member, kept] = await Promise.all([findMember(site.tenant, sub), findAnswers(site.tenant, sub)])
    // They took it back, or somebody else has just welcomed them or turned them down.
    if (!member || !kept?.handedInAt) redirect(href('/applicants', place))
    return (
      <Page eyebrow={BACK} title={<bdi>{nameOf(member) ?? member.sub}</bdi>}>
        <Section title={<LocaleApplicants.WhatTheyAnswered />}>
          <AnswerList answers={kept.answers} />
        </Section>
      </Page>
    )
  }
  const { application, admission, email, referrer, known, answers, changing } = await applicantOf(site, found, 'Preview')

  // Each thing to say once, under the first requirement that turns on it.
  const values = Object.fromEntries(Object.entries(application.confirmed).map(([id, { value }]) => [id, value]))
  const asked = new Map((admission?.facts ?? []).filter(({ id }) => !known.includes(id)).map((fact) => [fact.id, fact]))
  const take = (ids: readonly string[]): AskedFact[] =>
    ids.flatMap((id) => {
      const fact = asked.get(id)
      asked.delete(id)
      return fact ? [fact] : []
    })
  const parts = (admission?.requirements ?? []).map((requirement) => ({ requirement, facts: take(requirement.facts) }))
  const others = [...asked.values()]

  return (
    <Page
      eyebrow={BACK}
      title={<bdi>{application.name ?? application.email}</bdi>}
    >
      <SpecList>
        <SpecListItem label={<LocaleApplicants.Email />}>
          <TextLink href={`mailto:${application.email}`}>{application.email}</TextLink>
        </SpecListItem>
        <SpecListItem label={<LocaleApplicants.Asked />}>
          {dayIn(locale, application.appliedAt)}
        </SpecListItem>
        {referrer ? <SpecListItem label={<LocaleApplicants.Referrer />}>{nameOf(referrer)}</SpecListItem> : null}
      </SpecList>
      {answers ? (
        <Section title={<LocaleApplicants.WhatTheyAnswered />}>
          <AnswerList answers={answers} />
        </Section>
      ) : null}
      {email ? (
        <Alert status="warning" statusLabel={<Locale.StatusWarning />} title={EMAIL_NEEDS[email]}>
          <LocaleApplicants.NotUntilThen />
        </Alert>
      ) : null}
      {changing ? <Alert status="info" statusLabel={<Locale.StatusInformation />} title={<LocaleApplicants.Changing />} /> : null}
      {changing ? null : admission ? (
        <KeptForm action={confirm.bind(null, place, application.sub)} whose={confirmer.sub} ofOthers signIn={signInHref(place, page)} again={href(page, place)}>
          <Section title={<LocaleApplicants.WhatTheyHaveDone />}>
            {parts.map(({ requirement, facts }) => (
              <div key={requirement.id} className={styles.requirement}>
                <div className={styles.words}>
                  <p dir="auto">
                    <strong>{requirement.words}</strong>
                  </p>
                  <RequirementState met={requirement.met} />
                </div>
                <FactFields facts={facts} values={values} under={requirement.words} />
              </div>
            ))}
            {others.length > 0 ? (
              <div className={styles.requirement}>
                <FactFields facts={others} values={values} />
              </div>
            ) : null}
            <Stack row>
              <Button type="submit" variant="solid">
                <LocaleApplicants.Save />
              </Button>
            </Stack>
            {email ? null : (
              <Note>
                <LocaleApplicants.SaveNote />
              </Note>
            )}
          </Section>
        </KeptForm>
      ) : (
        <Alert status="danger" statusLabel={<Locale.StatusError />} title={<Locale.JoiningUnavailable />} />
      )}
      <form action={decline.bind(null, place, application.sub)}>
        <Stack tight>
          <Note>
            <LocaleApplicants.DeclineNote />
          </Note>
          <Stack row>
            <Button type="submit" variant="text">
              <LocaleApplicants.Decline />
            </Button>
          </Stack>
        </Stack>
      </form>
    </Page>
  )
}
