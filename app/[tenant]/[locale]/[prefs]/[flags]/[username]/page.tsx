import type { Metadata } from 'next'
import { redirect } from 'next/navigation'
import { Button } from '@fairgarden/design/actions/button'
import { Link as TextLink } from '@fairgarden/design/actions/link'
import { Locale } from '@fairgarden/members/app/[tenant]/[locale]/[prefs]/[flags]/_locales'
import { PersonSheet } from '@fairgarden/members/app/[tenant]/[locale]/[prefs]/[flags]/list/_ui/PersonSheet'
import { Guest } from '@fairgarden/members/app/[tenant]/[locale]/[prefs]/[flags]/tag/_ui/Guest'
import { Nobody } from '@fairgarden/members/app/[tenant]/[locale]/[prefs]/[flags]/tag/_ui/Nobody'
import { atTag, isElsewhere } from '@fairgarden/members/lib/at-tag'
import { readInTheirLanguage } from '@fairgarden/members/lib/browser-language'
import { href, idHref, signInHref, type Place } from '@fairgarden/members/lib/href'
import { Link } from '@fairgarden/members/lib/link'
import { listAccess } from '@fairgarden/members/lib/list-access'
import { nameGiven } from '@fairgarden/members/lib/meetings'
import type { PageProps } from '@fairgarden/members/lib/member-page'
import { seenName } from '@fairgarden/members/lib/names'
import type { Session } from '@fairgarden/members/lib/session'
import type { Site } from '@fairgarden/members/lib/site'
import { brandOf } from '@fairgarden/members/lib/site-brand'
import { LanguageSwitch } from '@fairgarden/members/lib/ui/LanguageSwitch'
import { Note, Stack } from '@fairgarden/members/lib/ui/Page'
import { pathOf } from '@fairgarden/members/lib/username'
import { viewerOf } from '@fairgarden/members/lib/viewer'

type Params = PageProps['params'] & Promise<{ username: string }>

export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  const { tenant, username } = await params
  const seen = await atTag(tenant, username)
  const name = seen.as === 'member' ? (seen.person.name ?? (await Locale.NoName.text())) : seen.as === 'guest' ? seen.name : await Locale.Nobody.text()
  // Whoever has the address finds them, and nobody who searches for them does.
  return { title: name, robots: { index: false, follow: false, noarchive: true } }
}

/** What somebody signed in is told before they say that they met: by which name that member is asked, and how to go by another. */
function NamedAs({ name, site, place, session, address }: { name: string; site: Site; place: Place; session: Session; address: string }) {
  const nickname = session.nickname ?? null
  const yours = nameGiven({ nickname, name: session.name })
  return (
    <>
      <Note>
        <Locale.IMetNoteSignedIn name={name} /> {yours === null ? <Locale.TheySeeNoName name={name} /> : <Locale.TheySeeName name={name} yours={yours} />}
      </Note>
      {yours !== null && !seenName(nickname) ? (
        <>
          <Note>
            <Locale.ThatIsLegalName />
          </Note>
          <Stack row>
            <TextLink href={idHref(site.issuer, '/account', place.locale)}>
              <Locale.GoToAccount />
            </TextLink>
            <TextLink href={signInHref(place, `/${address}`)}>
              <Locale.CheckAgain />
            </TextLink>
          </Stack>
        </>
      ) : null}
    </>
  )
}

/**
 * The address on a member's name tag. What it shows goes by who looks: a
 * member finds that person's page, and what the two can do together; their own
 * is where they log hours from; and anybody else sees what they go by, and can
 * say that they met, which is how somebody new names who brought them.
 */
export default async function TagAddressPage({ params }: { params: Params }) {
  const { tenant, locale, username: address } = await params
  const place = { tenant, locale }
  await readInTheirLanguage(place, `/${address}`)
  const seen = await atTag(tenant, address)
  if (seen.as === 'nobody') return <Nobody />
  if (seen.as === 'on-hold') redirect(href('/', place))
  if (isElsewhere(seen.username, address)) redirect(href(pathOf(seen.username), place))
  const { site, session, member, advisor, settingUp } = await viewerOf(tenant)
  if (seen.as === 'member') return <PersonSheet person={seen.person} isInList={(await listAccess(tenant)).isOpen} friendship={seen.friendship} whose={member!.id} place={place} />

  const { name, met } = seen
  return (
    // A member has the languages in their account menu.
    <Guest name={name} brand={await brandOf(site, place)} language={member ? undefined : <LanguageSwitch signedIn={Boolean(session)} />}>
      {met === 'may-say' ? (
        // To a route of its own, which a browser goes through whether or not it runs JavaScript: it ends at the id service.
        <form method="post" action={href('/auth/met', place)}>
          <input type="hidden" name="address" value={decodeURIComponent(address)} />
          <input type="hidden" name="locale" value={locale} />
          <Stack tight>
            <Stack row>
              <Button type="submit" variant="solid" size="lg">
                <Locale.IMet name={name} />
              </Button>
              {session ? null : (
                <Button variant="text" render={<a href={signInHref(place, `/${address}`)} />} nativeButton={false}>
                  <Locale.AlreadyMember />
                </Button>
              )}
            </Stack>
            {session ? (
              <NamedAs name={name} site={site} place={place} session={session} address={address} />
            ) : (
              <Note>
                <Locale.IMetNote name={name} />
              </Note>
            )}
          </Stack>
        </form>
      ) : null}
      {met === 'waiting' || met === 'confirmed' ? <p>{met === 'waiting' ? <Locale.NotConfirmedYet name={name} /> : <Locale.ReferredBy name={name} />}</p> : null}
      {met === 'too-many' || met === 'enough' ? <p>{met === 'too-many' ? <Locale.TooMany /> : <Locale.EnoughNamed />}</p> : null}
      {session && !member && !advisor && !settingUp ? (
        <Stack row>
          <Button render={<Link href="/" />} nativeButton={false}>
            <Locale.HowToJoin />
          </Button>
        </Stack>
      ) : null}
    </Guest>
  )
}
