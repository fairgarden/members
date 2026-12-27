import type { Metadata } from 'next'
import { redirect } from 'next/navigation'
import { cache } from 'react'
import { Button } from '@fairgarden/design/actions/button'
import { Link as TextLink } from '@fairgarden/design/actions/link'
import { SpecList, SpecListItem } from '@fairgarden/design/data/spec-list'
import { Alert } from '@fairgarden/design/feedback/alert'
import { Locale } from '@fairgarden/members/app/[tenant]/[locale]/[prefs]/[flags]/_locales'
import { isConfirmer } from '@fairgarden/members/lib/confirmer'
import { digestOf, findHours } from '@fairgarden/members/lib/hours'
import { clockIn, dayIn, lengthIn, typedOf, yearNow, yearOf } from '@fairgarden/members/lib/hours-written'
import { href, signInHref, type Place } from '@fairgarden/members/lib/href'
import { Link } from '@fairgarden/members/lib/link'
import { calledBy } from '@fairgarden/members/lib/listing'
import { isAnswer, memberOf, type PageProps } from '@fairgarden/members/lib/member-page'
import { findMember } from '@fairgarden/members/lib/members'
import { inStanding } from '@fairgarden/members/lib/standing'
import { Note, Page, Section, Stack } from '@fairgarden/members/lib/ui/Page'
import { viewerOf } from '@fairgarden/members/lib/viewer'
import { LocaleHours } from '../../_locales'
import { Others, Strikes } from '../../_ui/Entries'
import { HoursForm } from '../../_ui/HoursForm'
import { StrikeForm } from '../../_ui/StrikeForm'
import { change, countAgain, remove, strike } from '../../actions'

type Params = PageProps['params'] & Promise<{ id: string }>

/** An entry, for whose it is and for whoever may let people in, and for nobody else: worked out once for the page and its title. */
const entryAt = cache(async (tenant: string, id: string) => {
  const { site, member } = await viewerOf(tenant)
  const entry = member && (await findHours(site.tenant, id))
  if (!entry || (entry.sub !== member.sub && !(await isConfirmer(tenant)))) return undefined
  return { entry, isYours: entry.sub === member.sub, whose: await findMember(site.tenant, entry.sub) }
})

export async function generateMetadata(): Promise<Metadata> {
  return { title: await LocaleHours.Entry.text() }
}

/** One entry: its owner changes or deletes it here, and whoever may let people in strikes one that is wrong. */
export default async function EntryPage({ params }: { params: Params }) {
  const { tenant, locale, id } = await params
  const place: Place = { tenant, locale }
  const page = `/hours/entry/${id}`
  const [found, { session }, isSent] = await Promise.all([entryAt(tenant, id), viewerOf(tenant), isAnswer()])
  // What they sent came to nothing, and the page says so: neither to sign in nor away from here before they have read it.
  const member = !session && isSent ? undefined : (await memberOf(params, page)).member
  if (!found && !isSent) redirect(href('/hours', place))
  const { entry, isYours = false, whose } = found ?? {}
  const [signIn, again] = [signInHref(place, page), href(page, place)]
  const back = !entry || isYours ? (entry && yearOf(entry.day) !== yearNow() ? `/hours/${yearOf(entry.day)}` : '/hours') : `/hours/member/${whose!.id}${yearOf(entry.day) === yearNow() ? '' : `/${yearOf(entry.day)}`}`
  const isOpen = entry !== undefined && !entry.struckAt
  const mayChange = isOpen && isYours && member !== undefined && inStanding(member)
  const mayStrike = isOpen && !isYours
  return (
    <Page
      eyebrow={
        <TextLink render={<Link href={back} />}>
          {!entry || isYours ? <Locale.VolunteerHours /> : whose && calledBy(whose) !== null ? <bdi>{calledBy(whose)}</bdi> : <Locale.NoName />}
        </TextLink>
      }
      title={<LocaleHours.Entry />}
    >
      {entry ? (
        <>
          {/* What they can change is in the form. */}
          {mayChange ? null : (
            <SpecList>
              <SpecListItem label={<LocaleHours.EntryWhat />}>
                <bdi>{entry.what}</bdi>
              </SpecListItem>
              <SpecListItem label={<LocaleHours.EntryLength />}>{lengthIn(locale, entry.minutes)}</SpecListItem>
              <SpecListItem label={<LocaleHours.Day />}>
                {dayIn(locale, entry.day)}
                {entry.startedAt ? ` · ${clockIn(locale, entry.startedAt)}` : null}
              </SpecListItem>
              <SpecListItem label={<Locale.KindOfWork />}>{entry.kind === 'open' ? <Locale.KeepingOpen /> : <Locale.OtherWork />}</SpecListItem>
            </SpecList>
          )}
          {entry.loggedBy || entry.askedBy ? (
            <Note>
              <Others {...entry} />
            </Note>
          ) : null}
          {entry.struckAt ? (
            <Alert status="warning" statusLabel={<Locale.StatusWarning />} title={<LocaleHours.DoesNotCount />}>
              <Strikes {...entry} locale={locale} />
            </Alert>
          ) : entry.undone.length > 0 ? (
            <Note>
              <Strikes {...entry} locale={locale} />
            </Note>
          ) : null}
        </>
      ) : null}
      {/* Sent by a browser without JavaScript, either form is still here with what they wrote, whatever came of the entry or of them meanwhile. */}
      {mayChange || isSent ? (
        <HoursForm
          is="change"
          title={<LocaleHours.ChangeEntry />}
          name={`change ${id}`}
          action={change.bind(null, place, id)}
          whose={member?.id ?? null}
          form=""
          values={entry && typedOf(entry)}
          drawn={entry && digestOf(entry)}
          isOver={!mayChange}
          signIn={signIn}
          again={again}
        />
      ) : null}
      {mayChange ? (
        <form action={remove.bind(null, place, id, yearOf(entry.day))}>
          <input type="hidden" name="whose" value={member.id} />
          <Stack tight>
            <Note>
              <LocaleHours.DeleteNote />
            </Note>
            <Stack row>
              <Button type="submit" variant="text">
                <LocaleHours.DeleteEntry />
              </Button>
            </Stack>
          </Stack>
        </form>
      ) : null}
      {mayStrike || isSent ? <StrikeForm action={strike.bind(null, place, id)} entry={id} whose={member?.id ?? null} drawn={entry ? digestOf(entry) : ''} isOver={!mayStrike} signIn={signIn} again={again} /> : null}
      {entry?.struckAt && !isYours && member ? (
        <Section title={<LocaleHours.ShouldCount />}>
          <form action={countAgain.bind(null, place, id)}>
            <input type="hidden" name="whose" value={member.id} />
            <input type="hidden" name="struck" value={entry.struckAt.toISOString()} autoComplete="off" />
            <Stack tight>
              <Note>
                <LocaleHours.PutBackNote />
              </Note>
              <Stack row>
                <Button type="submit">
                  <LocaleHours.PutBack />
                </Button>
              </Stack>
            </Stack>
          </form>
        </Section>
      ) : null}
    </Page>
  )
}
