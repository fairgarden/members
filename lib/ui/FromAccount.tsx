import type { ReactNode } from 'react'
import { Button } from '@fairgarden/design/actions/button'
import { Alert } from '@fairgarden/design/feedback/alert'
import { Locale } from '@fairgarden/members/app/[tenant]/[locale]/[prefs]/[flags]/_locales'
import type { Member } from '@fairgarden/members/lib/members'
import type { NotShown } from '@fairgarden/members/lib/shown'
import { Note, Section, Stack } from './Page'
import { Tellings, Told } from './Told'

/** What a member lets the others see of how to reach them, and the way to change it. */
export interface Showing extends Pick<Member, 'shownEmail' | 'shownPhone'> {
  /** Where the id service asks them, where it can. */
  change?: string
  /** Nobody else sees their page for now. */
  isOnHold: boolean
}

/** What became of the last time they were asked, where that is not what they chose. What others can see turns on it, so each says what is so. */
function Outcome({ told, signIn }: { told: NotShown; signIn: string }) {
  const { title, words } = {
    unreachable: { title: <Locale.NothingChanged />, words: <Locale.AccountUnreachable /> },
    refused: { title: <Locale.NothingChanged />, words: <Locale.ShowingFailed /> },
    'someone-else': { title: <Locale.PageUnchanged />, words: <Locale.ShowingSomeoneElse /> },
    unfinished: {
      title: <Locale.NotChangedYet />,
      words: (
        <>
          <Locale.ShowingUnfinished />{' '}
          <a href={signIn}>
            <Locale.SignInAgain />
          </a>
        </>
      ),
    },
  }[told]
  return (
    <Alert status="warning" statusLabel={<Locale.StatusWarning />} title={title}>
      {words}
    </Alert>
  )
}

const Shown = ({ what, isOnHold }: { what: string | null; isOnHold: boolean }) => {
  if (what === null) return <Locale.NotShown />
  return isOnHold ? <Locale.ShownLater what={what} /> : <Locale.ShownOnPage what={what} />
}

/**
 * Under their profile: what the others see of them that their account keeps,
 * and the ways to change it, which are elsewhere. While the page is on its
 * way it is only the name, which is known; nothing under that moves it.
 */
export function FromAccount({
  id,
  goesBy,
  showing,
  outcome,
  children,
}: {
  id?: string
  /** The name they go by, or null where they share none that shows. */
  goesBy: string | null
  /** Where there is anything shown, or the id service can ask about it. */
  showing?: Showing
  outcome?: { told: NotShown; signIn: string }
  /** The way to their account. */
  children?: ReactNode
}) {
  return (
    <div id={id}>
      <Section title={<Locale.FromAccount />}>
        {outcome ? <Outcome {...outcome} /> : null}
        <Note>
          <Locale.FromAccountNote />
        </Note>
        <Tellings>
          <Told isSmall label={<Locale.GoesBy />}>
            {goesBy === null ? <Locale.NoName /> : <bdi>{goesBy}</bdi>}
          </Told>
          {showing ? (
            <>
              <Told isSmall label={<Locale.EmailAddress />}>
                <Shown what={showing.shownEmail} isOnHold={showing.isOnHold} />
              </Told>
              <Told isSmall label={<Locale.PhoneNumber />}>
                <Shown what={showing.shownPhone} isOnHold={showing.isOnHold} />
              </Told>
            </>
          ) : null}
        </Tellings>
        {children || showing?.change ? (
          <Stack row>
            {showing?.change ? (
              <Button render={<a href={showing.change} />} nativeButton={false}>
                {showing.shownEmail === null && showing.shownPhone === null ? <Locale.ShareContact /> : <Locale.ChangeContact />}
              </Button>
            ) : null}
            {children}
          </Stack>
        ) : null}
      </Section>
    </div>
  )
}
