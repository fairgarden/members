import type { ReactNode } from 'react'
import { Button } from '@fairgarden/design/actions/button'
import { Alert } from '@fairgarden/design/feedback/alert'
import { Radio } from '@fairgarden/design/forms/radio'
import { Field, FieldDescription, FieldLabel } from '@fairgarden/design/forms/field'
import { Input } from '@fairgarden/design/forms/input'
import { RadioGroup } from '@fairgarden/design/forms/radio-group'
import type from '@fairgarden/design/utils/type.module.css'
import { Locale } from '@fairgarden/members/app/[tenant]/[locale]/[prefs]/[flags]/_locales'
import { answerKind, bringFounders, invite } from '@fairgarden/members/app/[tenant]/[locale]/[prefs]/[flags]/roll/actions'
import { href, idHref, signInHref, type Place } from '@fairgarden/members/lib/href'
import { Link } from '@fairgarden/members/lib/link'
import { LONGEST, peopleIn } from '@fairgarden/members/lib/member-list'
import { missingFrom, rollOf } from '@fairgarden/members/lib/organization'
import { foundersIn, hasRules, mayConfirm, whoConfirms } from '@fairgarden/members/lib/policy'
import { procedureUrl } from '@fairgarden/members/lib/policy-deliveries'
import { wordsOfListed } from '@fairgarden/members/lib/positions'
import type { Session } from '@fairgarden/members/lib/session'
import type { Site } from '@fairgarden/members/lib/site'
import { KeptForm } from '@fairgarden/members/lib/ui/KeptForm'
import { LanguageSwitch } from '@fairgarden/members/lib/ui/LanguageSwitch'
import { Note, Page, Stack } from '@fairgarden/members/lib/ui/Page'
import { RequirementState } from '@fairgarden/members/lib/ui/Requirements'
import { SentNotice } from './InvitationNotices'
import styles from './set-up.module.css'

/** One of the things there are to do, and whether it is done. */
function Step({ title, met, children }: { title: ReactNode; met: boolean; children: ReactNode }) {
  return (
    <section className={styles.step}>
      <div className={styles.title}>
        <h2 className={type.typeSubhead}>{title}</h2>
        <RequirementState met={met} />
      </div>
      {children}
    </section>
  )
}

/** Whether they are one of the group, and whether it has members already: the two decide the rest. */
function KindForm({ place }: { place: Place }) {
  return (
    <form action={answerKind.bind(null, place)} className={styles.step}>
      <h2 id="whose-question" className={type.typeSubhead}>
        <Locale.WhoseQuestion />
      </h2>
      <RadioGroup name="whose" aria-labelledby="whose-question" defaultValue="own">
        <Radio value="own" description={<Locale.WhoseOwnNote />}>
          <Locale.WhoseOwn />
        </Radio>
        <Radio value="other" description={<Locale.WhoseOtherNote />}>
          <Locale.WhoseOther />
        </Radio>
      </RadioGroup>
      <h2 id="kind-question" className={type.typeSubhead}>
        <Locale.KindQuestion />
      </h2>
      <RadioGroup name="kind" aria-labelledby="kind-question" defaultValue="existing">
        <Radio value="existing" description={<Locale.KindExistingNote />}>
          <Locale.KindExisting />
        </Radio>
        <Radio value="new" description={<Locale.KindNewNote />}>
          <Locale.KindNew />
        </Radio>
      </RadioGroup>
      <Stack row>
        <Button type="submit" variant="solid" size="lg">
          <Locale.Continue />
        </Button>
      </Stack>
    </form>
  )
}

/** An answer they gave, with a button that gives the other in its place. */
function Said({ place, whose, kind, children }: { place: Place; whose: 'own' | 'other'; kind: 'existing' | 'new'; children: ReactNode }) {
  return (
    <form action={answerKind.bind(null, place)}>
      <input type="hidden" name="whose" value={whose} />
      <input type="hidden" name="kind" value={kind} />
      <Stack row>
        <Note>{children}</Note>
        <Button type="submit" variant="text">
          <Locale.ChangeAnswer />
        </Button>
      </Stack>
    </form>
  )
}

/**
 * The first page for whoever opened the site: the rules to join by, who the
 * members are, and then inviting them, which is what opens it to anybody else.
 */
export async function SetUp({
  site,
  place,
  session,
  kind,
  advises,
  search,
}: {
  site: Site
  place: Place
  session: Session
  kind: 'existing' | 'new' | null
  /** They do it for a group they are not in. */
  advises: boolean
  search: { sent?: string; failed?: string }
}) {
  if (!kind) {
    return (
      <Page title={<Locale.SetUp />} lede={<Locale.SetUpLede />}>
        <KindForm place={place} />
        <LanguageSwitch signedIn />
      </Page>
    )
  }

  const isNew = kind === 'new'
  const procedure = procedureUrl(site)
  const [rules, listed, founders] = await Promise.all([hasRules(site), rollOf(site.tenant), isNew ? foundersIn(site) : undefined])
  const named = missingFrom(listed, peopleIn(founders ?? ''))
  const without = listed.filter(({ email }) => email === null)
  // They gave the id service one, which it tells nobody until they have verified it.
  const unverified = session.email === null && without.some(({ claimedBy }) => claimedBy === session.sub)
  const missing = without.length - (unverified ? 1 : 0)
  // Only once there are rules is it known who may.
  const [confirms, confirmer] = rules
    ? await Promise.all([Promise.all(listed.map((person) => mayConfirm(site, { sub: 'listed', roles: wordsOfListed(person) }, 'Preview'))).then((each) => each.includes(true)), whoConfirms(site)])
    : [true, undefined]
  const ruled = rules && (!isNew || !procedure || founders !== undefined)
  const everyone = listed.length > without.length && named.length === 0 && confirms
  return (
    <Page title={<Locale.SetUp />} lede={<Locale.SetUpLede />}>
      <SentNotice {...search} />
      {procedure ? (
        <Step title={<Locale.Rules />} met={ruled}>
          <p>{isNew ? <Locale.RulesNewNote /> : <Locale.RulesExistingNote />}</p>
          <Stack row>
            <Button variant={ruled ? undefined : 'solid'} render={<a href={procedure} />} nativeButton={false}>
              <Locale.OpenProcedure />
            </Button>
          </Stack>
        </Step>
      ) : null}
      <Step title={<Locale.YourMembers />} met={everyone}>
        <p>
          <Locale.PeopleListed listed={listed.length} />
          {missing > 0 ? (
            <>
              {' '}
              <Locale.WithoutAddress missing={missing} />
            </>
          ) : null}
        </p>
        {unverified ? (
          <Stack tight>
            <p>
              <Locale.JoinEmailUnverified />
            </p>
            <Stack row>
              <Button render={<a href={idHref(site.issuer, '/account', place.locale)} />} nativeButton={false}>
                <Locale.GoToAccount />
              </Button>
              <Button variant="text" render={<a href={signInHref(place, '/')} />} nativeButton={false}>
                <Locale.CheckAgain />
              </Button>
            </Stack>
          </Stack>
        ) : null}
        {named.length > 0 ? (
          <form action={bringFounders.bind(null, place)}>
            <Stack tight>
              <p>
                <Locale.FoundersNamed named={named.length} />
              </p>
              <Stack row>
                <Button type="submit" variant="solid">
                  <Locale.BringFounders />
                </Button>
              </Stack>
            </Stack>
          </form>
        ) : null}
        {confirms ? null : (
          <Alert status="warning" statusLabel={<Locale.StatusWarning />} title={<Locale.NobodyConfirms />}>
            {confirmer ? <Locale.WhoConfirms who={confirmer} /> : null}
          </Alert>
        )}
        <Stack row>
          <Button variant={everyone || named.length > 0 ? undefined : 'solid'} render={<Link href="/roll" />} nativeButton={false}>
            <Locale.SeeList />
          </Button>
        </Stack>
      </Step>
      <section className={styles.step}>
        <h2 className={type.typeSubhead}>
          <Locale.Invitations />
        </h2>
        <p>{advises ? <Locale.InvitationsNoteAdvisor /> : <Locale.InvitationsNote />}</p>
        {ruled && everyone ? (
          <KeptForm action={invite.bind(null, place)} whose={session.sub} signIn={signInHref(place, '/')} again={href('/', place)}>
            {advises ? (
              <Field name="organization">
                <FieldLabel marker={<Locale.Optional />}>
                  <Locale.FromOrganization />
                </FieldLabel>
                <Input maxLength={LONGEST} autoComplete="organization" />
                <FieldDescription>
                  <Locale.FromOrganizationNote />
                </FieldDescription>
              </Field>
            ) : null}
            <Stack row>
              <Button type="submit" variant="solid" size="lg">
                <Locale.InviteEveryone />
              </Button>
            </Stack>
          </KeptForm>
        ) : (
          <Note>
            <Locale.InviteLater />
          </Note>
        )}
      </section>
      <Stack tight>
        <Said place={place} whose={advises ? 'other' : 'own'} kind={isNew ? 'existing' : 'new'}>
          {isNew ? <Locale.SaidNew /> : <Locale.SaidExists />}
        </Said>
        <Said place={place} whose={advises ? 'own' : 'other'} kind={kind}>
          {advises ? <Locale.SaidOther /> : <Locale.SaidOwn />}
        </Said>
      </Stack>
      <LanguageSwitch signedIn />
    </Page>
  )
}

/** For anybody else who has an account already, until it is set up. */
export function NotOpen() {
  return (
    <Page title={<Locale.NotOpen />} lede={<Locale.NotOpenLede />}>
      <LanguageSwitch signedIn />
    </Page>
  )
}
