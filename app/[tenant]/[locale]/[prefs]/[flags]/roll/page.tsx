import type { Metadata } from 'next'
import { Button } from '@fairgarden/design/actions/button'
import { IndexRow, IndexRowDek, IndexRowMeta, IndexRows, IndexRowsList, IndexRowTitle, IndexRowTitleLink } from '@fairgarden/design/content/index-rows'
import { Alert } from '@fairgarden/design/feedback/alert'
import { Field, FieldDescription, FieldLabel } from '@fairgarden/design/forms/field'
import { Input } from '@fairgarden/design/forms/input'
import { Link as TextLink } from '@fairgarden/design/actions/link'
import { Locale } from '@fairgarden/members/app/[tenant]/[locale]/[prefs]/[flags]/_locales'
import { dayIn } from '@fairgarden/members/lib/hours-written'
import { href, idHref, signInHref, withQuery } from '@fairgarden/members/lib/href'
import { Link } from '@fairgarden/members/lib/link'
import { LONGEST_LIST } from '@fairgarden/members/lib/member-list'
import type { PageProps } from '@fairgarden/members/lib/member-page'
import { notHereYet, rollOf, yetToGive } from '@fairgarden/members/lib/organization'
import { wordsOfListed } from '@fairgarden/members/lib/positions'
import { keeperAt } from '@fairgarden/members/lib/roll-keeper'
import { KeptForm } from '@fairgarden/members/lib/ui/KeptForm'
import { Note, Page, Section, Stack } from '@fairgarden/members/lib/ui/Page'
import { LocaleRoll } from './_locales'
import { countIn } from './_ui/InvitationNotices'
import { PersonFields } from './_ui/PersonFields'
import { PositionsByHand } from './_ui/PositionsByHand'
import { addList, addPerson } from './actions'

export async function generateMetadata(): Promise<Metadata> {
  return { title: await LocaleRoll.List.text() }
}

/**
 * Who the members are, for whoever sets the organization up. Once they are
 * invited it is those who have not signed in yet, for whoever its documents
 * have let people in: an address can be wrong.
 */
export default async function RollPage({ params, searchParams }: PageProps & { searchParams: Promise<{ added?: string; shared?: string }> }) {
  const { tenant, locale } = await params
  const place = { tenant, locale }
  const search = await searchParams
  const { site, session, settingUp, advisor } = await keeperAt(place, 'Preview', withQuery('/roll', search))
  const [added, shared] = [countIn(search.added), countIn(search.shared)]
  const [listed, toGive] = await Promise.all([settingUp ? rollOf(site.tenant) : notHereYet(site.tenant), settingUp ? [] : yetToGive(site.tenant)])
  const kept = { whose: session.sub, signIn: signInHref(place, '/roll'), again: href('/roll', place) }
  return (
    <Page
      eyebrow={
        <TextLink render={<Link href="/" />}>
          {settingUp ? <Locale.SetUp /> : advisor ? <Locale.YouAdvise /> : <Locale.Home />}
        </TextLink>
      }
      title={settingUp ? <LocaleRoll.List /> : <Locale.NotHereYet />}
      lede={settingUp ? <LocaleRoll.ListLede /> : listed.length > 0 ? <LocaleRoll.NotHereYetLede /> : <LocaleRoll.EveryoneIsHere />}
    >
      {added !== undefined ? <Alert status="success" statusLabel={<Locale.StatusSuccess />} title={<LocaleRoll.PeopleAdded added={added} />} /> : null}
      {shared ? <Alert status="warning" statusLabel={<Locale.StatusWarning />} title={<LocaleRoll.AddressShared shared={shared} />} /> : null}
      {listed.length > 0 ? (
        <IndexRows kind="article" render={<div />}>
          <IndexRowsList id="roll">
            {listed.map(({ id, name, email, roles, positions, claimedBy, invitedAt }) => (
              <IndexRow key={id}>
                <IndexRowTitle render={<h2 />}>
                  <IndexRowTitleLink render={<Link href={`/roll/${id}`} />}>
                    <bdi>{name}</bdi>
                  </IndexRowTitleLink>
                </IndexRowTitle>
                {/* As it is written, so it can be checked. */}
                {email ? (
                  <IndexRowDek>
                    <bdi>{email}</bdi>
                  </IndexRowDek>
                ) : null}
                <PositionsByHand site={site} locale={locale} listed={positions} />
                <IndexRowMeta>
                  {[
                    claimedBy === session.sub ? <LocaleRoll.You key="you" /> : null,
                    roles.length + positions.length > 0 ? <bdi key="roles">{wordsOfListed({ roles, positions }).join(', ')}</bdi> : null,
                    // Whoever sets it up has one, and is asked to verify it on the page they do it from.
                    email || (claimedBy === session.sub && session.email === null) ? null : <LocaleRoll.NoAddress key="address" />,
                    invitedAt ? <LocaleRoll.InvitedOn key="invited" day={dayIn(locale, invitedAt)} /> : null,
                  ]
                    .filter((said) => said !== null)
                    .flatMap((said, index) => (index > 0 ? [' · ', said] : [said]))}
                </IndexRowMeta>
              </IndexRow>
            ))}
          </IndexRowsList>
        </IndexRows>
      ) : null}
      {toGive.length > 0 ? (
        <Section id="to-give" title={<Locale.ToGive />}>
          <IndexRows kind="article" render={<div />}>
            <IndexRowsList>
              {toGive.map(({ id, name, positions }) => (
                <IndexRow key={id}>
                  <IndexRowTitle render={<h3 />}>
                    <bdi>{name}</bdi>
                  </IndexRowTitle>
                  <IndexRowMeta>
                    <bdi>{positions.join(', ')}</bdi>
                  </IndexRowMeta>
                </IndexRow>
              ))}
            </IndexRowsList>
          </IndexRows>
          <Note>
            <LocaleRoll.ToGiveNote />{' '}
            <TextLink href={idHref(site.issuer, '/positions', locale)}>
              <Locale.SeePositions />
            </TextLink>
          </Note>
        </Section>
      ) : null}
      {settingUp ? (
        <>
          <Section title={<LocaleRoll.PasteList />}>
            {/* Once they are in the list, the box is empty. */}
            <KeptForm key={listed.length} action={addList.bind(null, place)} ofOthers {...kept}>
              <Field name="people">
                <FieldLabel>
                  <LocaleRoll.People />
                </FieldLabel>
                <Input multiline rows={8} maxLength={LONGEST_LIST} spellCheck={false} />
                <FieldDescription>
                  <LocaleRoll.PasteNote />
                </FieldDescription>
              </Field>
              <Stack row>
                <Button type="submit" variant="solid">
                  <LocaleRoll.AddAll />
                </Button>
              </Stack>
            </KeptForm>
          </Section>
          <Section title={<LocaleRoll.AddSomeone />}>
            {/* Another person starts from an empty form. */}
            <KeptForm key={listed.length} action={addPerson.bind(null, place)} ofOthers {...kept}>
              <PersonFields />
              <Stack row>
                <Button type="submit">
                  <LocaleRoll.Add />
                </Button>
              </Stack>
            </KeptForm>
          </Section>
        </>
      ) : null}
    </Page>
  )
}
