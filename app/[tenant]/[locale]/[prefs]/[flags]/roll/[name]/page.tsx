import type { Metadata } from 'next'
import { redirect } from 'next/navigation'
import { Button } from '@fairgarden/design/actions/button'
import { Link as TextLink } from '@fairgarden/design/actions/link'
import { SpecList, SpecListItem } from '@fairgarden/design/data/spec-list'
import { Alert } from '@fairgarden/design/feedback/alert'
import { Radio } from '@fairgarden/design/forms/radio'
import type from '@fairgarden/design/utils/type.module.css'
import { Locale } from '@fairgarden/members/app/[tenant]/[locale]/[prefs]/[flags]/_locales'
import { LocaleRoll } from '@fairgarden/members/app/[tenant]/[locale]/[prefs]/[flags]/roll/_locales'
import { PersonFields } from '@fairgarden/members/app/[tenant]/[locale]/[prefs]/[flags]/roll/_ui/PersonFields'
import { PositionsByHand } from '@fairgarden/members/app/[tenant]/[locale]/[prefs]/[flags]/roll/_ui/PositionsByHand'
import { invitePerson, removePerson, savePerson } from '@fairgarden/members/app/[tenant]/[locale]/[prefs]/[flags]/roll/actions'
import { dayIn } from '@fairgarden/members/lib/hours-written'
import { href, signInHref, withQuery } from '@fairgarden/members/lib/href'
import { Link } from '@fairgarden/members/lib/link'
import type { PageProps } from '@fairgarden/members/lib/member-page'
import { findListed } from '@fairgarden/members/lib/organization'
import { wordsOfListed } from '@fairgarden/members/lib/positions'
import { keeperAt } from '@fairgarden/members/lib/roll-keeper'
import { KeptForm, KeptRadioGroup } from '@fairgarden/members/lib/ui/KeptForm'
import { Note, Page, Stack } from '@fairgarden/members/lib/ui/Page'

type Props = PageProps<{ name: string }>

export async function generateMetadata(): Promise<Metadata> {
  return { title: await LocaleRoll.List.text() }
}

/**
 * One person on the list: who they are can be put right until they are a
 * member here, and what they are to the organization until it is set up.
 */
export default async function ListedPage({ params, searchParams }: Props & { searchParams: Promise<{ error?: string; sent?: string }> }) {
  const { tenant, locale, name } = await params
  const place = { tenant, locale }
  const page = `/roll/${name}`
  const said = await searchParams
  const { site, session, settingUp } = await keeperAt(place, 'Preview', withQuery(page, said))
  const listed = await findListed(site.tenant, decodeURIComponent(name))
  const theirOwn = listed?.claimedBy === session.sub
  // Taken off it, or a member by now, whose own profile it is.
  if (!listed || (listed.claimedBy && !(settingUp && theirOwn))) redirect(href('/roll', place))
  const { error, sent } = said
  const whatTheyAre = wordsOfListed(listed)
  return (
    <Page
      eyebrow={
        <TextLink render={<Link href="/roll" />}>
          {settingUp ? <LocaleRoll.List /> : <Locale.NotHereYet />}
        </TextLink>
      }
      title={<bdi>{listed.name}</bdi>}
      lede={listed.invitedAt ? <LocaleRoll.InvitedOn day={dayIn(locale, listed.invitedAt)} /> : undefined}
    >
      {error === 'not-sent' ? <Alert status="danger" statusLabel={<Locale.StatusError />} title={<LocaleRoll.InvitationNotSent />} /> : null}
      {sent ? <Alert status="success" statusLabel={<Locale.StatusSuccess />} title={<LocaleRoll.InvitationSent />} /> : null}
      <KeptForm action={savePerson.bind(null, place, listed.id)} whose={session.sub} ofOthers signIn={signInHref(place, page)} again={href(page, place)}>
        <PersonFields person={listed} whoOnly={!settingUp} />
        {settingUp ? (
          <Stack tight>
            <p id="membership" className={type.typeFieldLabel}>
              <LocaleRoll.Membership />
            </p>
            <KeptRadioGroup name="status" aria-labelledby="membership" defaultValue={listed.status}>
              <Radio value="active">
                <LocaleRoll.FullMember />
              </Radio>
              <Radio value="probationary">
                <LocaleRoll.ProbationaryMember />
              </Radio>
            </KeptRadioGroup>
          </Stack>
        ) : (
          <SpecList>
            <SpecListItem label={<LocaleRoll.Membership />}>{listed.status === 'probationary' ? <LocaleRoll.ProbationaryMember /> : <LocaleRoll.FullMember />}</SpecListItem>
            {whatTheyAre.length > 0 ? (
              <SpecListItem label={<LocaleRoll.Roles />}>
                <bdi>{whatTheyAre.join(', ')}</bdi>
              </SpecListItem>
            ) : null}
            {listed.since ? (
              <SpecListItem label={<Locale.MemberSince />}>
                {dayIn(locale, listed.since)}
              </SpecListItem>
            ) : null}
          </SpecList>
        )}
        <PositionsByHand site={site} locale={locale} listed={listed.positions} />
        <Stack row>
          <Button type="submit" variant="solid">
            <LocaleRoll.Save />
          </Button>
        </Stack>
      </KeptForm>
      {settingUp && theirOwn ? null : (
        <Stack row>
          {!settingUp && listed.email ? (
            <form action={invitePerson.bind(null, place, listed.id)}>
              <Button type="submit">{listed.invitedAt ? <LocaleRoll.InviteAgain /> : <LocaleRoll.Invite />}</Button>
            </form>
          ) : null}
          <form action={removePerson.bind(null, place, listed.id)}>
            <Button type="submit" variant="text">
              <LocaleRoll.TakeOff />
            </Button>
          </form>
        </Stack>
      )}
      {!settingUp && !listed.email ? (
        <Note>
          <LocaleRoll.NoAddress />
        </Note>
      ) : null}
    </Page>
  )
}
