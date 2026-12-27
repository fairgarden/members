'use client'

import { useEffect, useId, useRef, useState, type ReactNode } from 'react'
import { Button } from '@fairgarden/design/actions/button'
import { Link as TextLink } from '@fairgarden/design/actions/link'
import { Alert } from '@fairgarden/design/feedback/alert'
import { Skeleton } from '@fairgarden/design/feedback/skeleton'
import { Locale } from '@fairgarden/members/app/[tenant]/[locale]/[prefs]/[flags]/_locales'
import type { Claimed, Met } from '@fairgarden/members/lib/meetings'
import { Note, Section, Stack } from '@fairgarden/members/lib/ui/Page'
import { useSending } from '@fairgarden/members/lib/ui/sending'
import type { MetState } from '../actions'
import styles from './meetings.module.css'

type Action = (state: MetState, form: FormData) => Promise<MetState>

/** What came of an answer, or why nothing did. */
function CameOf({ state: { is, name = null, error }, again }: { state: MetState; again: string }) {
  if (error) {
    return (
      <Alert status="danger" statusLabel={<Locale.StatusError />} title={<Locale.SaveFailed />}>
        {error === 'signed-out' ? (
          <>
            <Locale.YouAreSignedOut />{' '}
          </>
        ) : null}
        <TextLink href={again}>
          <Locale.LoadAgain />
        </TextLink>
      </Alert>
    )
  }
  if (is === 'yes') return <Alert status="success" statusLabel={<Locale.StatusSuccess />} title={name === null ? <Locale.YouReferredSomebody /> : <Locale.YouReferred name={name} />} />
  const says = is === 'no' ? <Locale.YouDidNotMeet /> : is === 'gone' || name === null ? <Locale.NothingToAnswer /> : <Locale.TakenBack name={name} />
  return <Alert status="info" statusLabel={<Locale.StatusInformation />} title={says} />
}

/**
 * Several things on a page that somebody answers one at a time, each of which
 * says what came of it in its place: nothing under it moves, and whoever is at
 * a keyboard goes on from there. All of them have one answer between them, so
 * that without JavaScript there is a place to say what became of one that is
 * not here any more: `gone`, over the others. It has to be on the page even
 * where there is none of them.
 */
function useInPlace<One extends { id: string }>(all: readonly One[], action: Action, again: string) {
  const { state, came, submit, onSubmit, pending } = useSending<MetState>(action, { back: (sending) => ({ about: String(sending.get('about')) }) })
  /** What came of each here, and how tall it was. */
  const [done, setDone] = useState<Record<string, { state: MetState; height?: number }>>({})
  const [height, setHeight] = useState<number>()
  const places = useRef(new Map<string, HTMLElement>())
  const saysId = useId()

  const [settled, setSettled] = useState(state)
  if (state !== settled) {
    setSettled(state)
    if (state.is && state.about) setDone({ ...done, [state.about]: { state, height } })
  }

  // As they are now, each where it was: one that was answered here stays, and one that has come since is under the others.
  const [there, setThere] = useState(all)
  const now = [
    ...there.flatMap((one) => {
      const fresh = all.find(({ id }) => id === one.id)
      if (fresh && !done[one.id]) return [JSON.stringify(fresh) === JSON.stringify(one) ? one : fresh]
      return done[one.id] || pending || state.about === one.id ? [one] : []
    }),
    ...all.filter(({ id }) => !there.some((one) => one.id === id)),
  ]
  if (now.length !== there.length || now.some((one, index) => one !== there[index])) setThere(now)

  const told = useRef(came.at)
  useEffect(() => {
    if (state.at === undefined || told.current === state.at) return
    told.current = state.at
    // The button they pressed is gone, unless nothing came of it.
    if (!state.error) places.current.get(state.about ?? '')?.focus({ preventScroll: true })
  }, [state])

  return {
    there,
    gone: came.at !== undefined && !there.some(({ id }) => id === came.about) ? <CameOf state={came} again={again} /> : null,
    /** What says it, once it is answered. */
    saysOf: (id: string): ReactNode => (done[id] ? <CameOf state={done[id].state} again={again} /> : null),
    /** Why it was not taken. */
    refusalOf: (id: string): ReactNode => (state.error && state.about === id ? <CameOf key={state.at} state={state} again={again} /> : null),
    placeOf: (id: string) => ({
      ref: (place: HTMLElement | null) => {
        if (place) places.current.set(id, place)
        return () => void places.current.delete(id)
      },
      tabIndex: -1,
      style: { minBlockSize: done[id]?.height },
    }),
    says: (id: string) => `${saysId}-${id}`,
    form: (id: string, buttons: ReactNode) => (
      <form
        action={submit}
        onSubmit={(event) => {
          setHeight(places.current.get(id)?.getBoundingClientRect().height)
          onSubmit(event)
        }}
        aria-busy={pending || undefined}
      >
        <input type="hidden" name="about" value={id} autoComplete="off" />
        {buttons}
      </form>
    ),
  }
}

/** Whether they met somebody, who may have given no name. */
export const asks = (name: string | null) => (name === null ? <Locale.DidYouMeetSomebody /> : <Locale.DidYouMeet name={name} />)
/** Neither is the one to press: a yes can't be taken back. */
const Answers = () => (
  <Stack row>
    <Button type="submit" name="answer" value="yes">
      <Locale.WeMet />
    </Button>
    <Button type="submit" name="answer" value="no">
      <Locale.WeDidNotMeet />
    </Button>
  </Stack>
)

/** On the page of a member's reminders: each person who wants to join and says that they met. */
export function DidYouMeet({ claimed, action, again }: { claimed: readonly Claimed[]; action: Action; /** Where this page is. */ again: string }) {
  const { there, gone, saysOf, refusalOf, placeOf, says, form } = useInPlace(claimed, action, again)
  return (
    <>
      {gone}
      {there.map(({ id, name }) => (
        <Section key={id} within id={`met-${id}`} title={asks(name)} aria-describedby={says(id)} {...placeOf(id)}>
          <div id={says(id)}>
            {saysOf(id) ?? (
              <Note>
                <Locale.DidYouMeetNote />
              </Note>
            )}
          </div>
          {saysOf(id) ? null : form(id, <Answers />)}
          {refusalOf(id)}
        </Section>
      ))}
    </>
  )
}

/** To whoever said so: whom they are waiting for, and which name each was told. That one said no is not in it. */
export function NotConfirmedYet({ met, action, again }: { met: readonly Met[]; action: Action; again: string }) {
  const { there, gone, saysOf, refusalOf, placeOf, says, form } = useInPlace(met.filter(({ isConfirmed }) => !isConfirmed), action, again)
  return (
    <>
      {gone}
      {there.length === 0 ? null : (
        <ul className={styles.waiting}>
          {there.map((one) => (
            <li key={one.id} {...placeOf(one.id)}>
              {saysOf(one.id) ?? (
                <>
                  <Waiting {...one} id={says(one.id)} />
                  {form(
                    one.id,
                    <Button type="submit" size="sm" aria-describedby={says(one.id)}>
                      <Locale.TakeBack />
                    </Button>
                  )}
                </>
              )}
              {refusalOf(one.id)}
            </li>
          ))}
        </ul>
      )}
    </>
  )
}

const Waiting = ({ id, name, given }: { id?: string; name: string; given: string | null }) => (
  <p id={id}>
    <Locale.NotConfirmedYet name={name} /> {given === null ? <Locale.NamedNothing /> : <Locale.NamedAs yours={given} />}
  </p>
)

const covered = (button: ReactNode) => <Skeleton shape="round">{button}</Skeleton>

/** The same two as they will be, on a page that is on its way. */
export const DidYouMeetWaiting = ({ claimed }: { claimed: readonly Claimed[] }) =>
  claimed.map(({ id, name }) => (
    <Section key={id} within title={asks(name)}>
      <Note>
        <Locale.DidYouMeetNote />
      </Note>
      <Stack row>
        {covered(
          <Button>
            <Locale.WeMet />
          </Button>
        )}
        {covered(
          <Button>
            <Locale.WeDidNotMeet />
          </Button>
        )}
      </Stack>
    </Section>
  ))

export const NotConfirmedYetWaiting = ({ met }: { met: readonly Met[] }) =>
  met.length === 0 ? null : (
    <ul className={styles.waiting}>
      {met.map((one) => (
        <li key={one.id}>
          <Waiting name={one.name} given={one.given} />
          <div>
            {covered(
              <Button size="sm">
                <Locale.TakeBack />
              </Button>
            )}
          </div>
        </li>
      ))}
    </ul>
  )
