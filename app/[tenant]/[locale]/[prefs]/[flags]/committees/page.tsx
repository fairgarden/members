import type { Metadata } from 'next'
import { redirect } from 'next/navigation'
import type { ReactNode } from 'react'
import { Alert } from '@fairgarden/design/feedback/alert'
import { Locale } from '@fairgarden/members/app/[tenant]/[locale]/[prefs]/[flags]/_locales'
import { committeesFor, mayJoin } from '@fairgarden/members/lib/committee-list'
import { isConfirmer } from '@fairgarden/members/lib/confirmer'
import { href, idHref } from '@fairgarden/members/lib/href'
import { listAccess } from '@fairgarden/members/lib/list-access'
import { memberInStanding, type PageProps } from '@fairgarden/members/lib/member-page'
import { servicesOf } from '@fairgarden/members/lib/services'
import { Note, Page } from '@fairgarden/members/lib/ui/Page'
import { PolicyNote } from '@fairgarden/members/lib/ui/PolicyNote'
import { LocaleCommittees } from './_locales'
import { CommitteePart, Reasons } from './_ui/CommitteePart'

export async function generateMetadata(): Promise<Metadata> {
  return { title: await Locale.Committees.text() }
}

/** The committees, for every member in good standing: what each does, who is on it, and how to be on it. */
export default async function CommitteesPage({ params, searchParams }: PageProps) {
  const { site, place, member } = await memberInStanding({ params, searchParams }, '/committees')
  const { locale } = await params
  const [confirms, { isOpen: seesList }] = await Promise.all([isConfirmer(place.tenant), listAccess(place.tenant)])
  const committees = await committeesFor(site, { sub: member.sub, confirms, seesList }, locale)
  // Without any there is no such page, as the sidebar has it.
  if (committees.length === 0) redirect(href('/', place))
  const isOffered = committees.some(({ yours, joining }) => !yours && (joining === 'open' || joining === 'head'))
  const may = isOffered ? await mayJoin(site, member, 'Preview') : undefined
  const meetings = servicesOf(site).find(({ name }) => name === 'meetings')
  const notice = (status: 'info' | 'warning', title: ReactNode, reasons: readonly string[] = []) => (
    <Alert status={status} statusLabel={status === 'info' ? <Locale.StatusInformation /> : <Locale.StatusWarning />} title={title}>
      {reasons.length > 0 ? <Reasons>{reasons}</Reasons> : null}
    </Alert>
  )
  return (
    <Page title={<Locale.Committees />} lede={<Locale.CommitteesLede />}>
      {!may ? null : may.isAllowed ? (
        may.first.length > 0 && notice('info', <LocaleCommittees.AskFirst />, may.first)
      ) : may.reasons.length > 0 ? (
        notice('info', <LocaleCommittees.NotYet />, may.reasons)
      ) : (
        notice('warning', <LocaleCommittees.Unchecked />)
      )}
      {seesList ? null : (
        <Note>
          <LocaleCommittees.NoNames />
        </Note>
      )}
      {committees.map((committee) => (
        <CommitteePart key={committee.id} {...committee} mayJoin={may?.isAllowed === true} whose={member.id} place={place} meetings={meetings && idHref(meetings.url, '', locale)} />
      ))}
      <PolicyNote>
        <LocaleCommittees.WhoDecides />
      </PolicyNote>
    </Page>
  )
}
