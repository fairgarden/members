'use client'

import { startTransition, useActionState, useCallback, useEffect, useId, useRef, useState, type FormEvent, type ReactNode, type Ref } from 'react'
import { Button } from '@fairgarden/design/actions/button'
import { Alert } from '@fairgarden/design/feedback/alert'
import { Skeleton } from '@fairgarden/design/feedback/skeleton'
import { useToastManager } from '@fairgarden/design/feedback/toast'
import { Field, FieldDescription, FieldError, FieldLabel } from '@fairgarden/design/forms/field'
import { Form, FormActions } from '@fairgarden/design/forms/form'
import { Input } from '@fairgarden/design/forms/input'
import { useText } from '@fairgarden/localization/locale'
import { dayIn } from '@fairgarden/members/lib/hours-written'
import { useLocale } from '@fairgarden/members/lib/link'
import { ANSWERS, askedOf, LONGEST, tidied, typedIn, type Answer, type Typed, type Written } from '@fairgarden/members/lib/profile'
import type { Drawn } from '@fairgarden/members/lib/saving'
import { begunBy, forgetBegun, keepBegun } from '@fairgarden/members/lib/ui/begun'
import { Choices } from '@fairgarden/members/lib/ui/Choices'
import { orUnsent } from '@fairgarden/members/lib/ui/or-unsent'
import { useScripted } from '@fairgarden/members/lib/ui/scripted'
import { Locale } from './_locales'
import type { ProfileState } from './profile/actions'
import styles from './profile-form.module.css'

const NOTHING = Object.fromEntries(ANSWERS.map((answer) => [answer, ''])) as Typed

/** What the organization has of somebody's membership that they can show the others: each is there to turn on only where there is one. */
export interface Showable {
  roles: readonly string[]
  /** When they became a member; null where nobody is signed in any more to say it of. */
  joinedAt: Date | null
}

const NOBODYS: Showable = { roles: [], joinedAt: null }

/** What each box to write in is called, and the question about notice: the only ones that can be too long, or changed to two things. */
const useNames = (): Partial<Record<Answer, string>> => ({
  bio: useText(Locale.AboutYou),
  skills: useText(Locale.Skills),
  notice: useText(Locale.Notice),
})

/** What is said of a box with more in it than fits. */
const useTooLong = (): Record<Written, string> => {
  const { bio = '', skills = '' } = useNames()
  return {
    bio: useText(Locale.TooLong, { box: bio, most: LONGEST.bio }),
    skills: useText(Locale.TooLong, { box: skills, most: LONGEST.skills }),
  }
}

/** Why it was not kept, with what there is to do about it. */
function Refused({
  error,
  answers = [],
  signIn,
  again,
  isRead = true,
}: Pick<ProfileState, 'answers'> & {
  error: NonNullable<ProfileState['error']>
  signIn: string
  again: string
  /** Read out as it comes; not where somebody is taken to the box it is about, which says it. */
  isRead?: boolean
}) {
  const [names, tooLong] = [useNames(), useTooLong()]
  return (
    <Alert {...(isRead ? {} : { role: 'group' })} status="danger" statusLabel={<Locale.StatusError />} title={<Locale.SaveFailed />}>
      {error === 'too-long' ? (
        <>
          {answers.map((answer) => (
            <span key={answer}>{tooLong[answer as Written]} </span>
          ))}
          <Locale.StillHere />
        </>
      ) : error === 'changed' ? (
        <>
          {answers.map((answer) => (
            <span key={answer}>
              <Locale.ChangedMeanwhile box={names[answer] ?? ''} />{' '}
            </span>
          ))}
          <Locale.SaveAgain />
        </>
      ) : error === 'someone-else' ? (
        <>
          <Locale.SomeoneElse />{' '}
          {/* From the start: nothing of theirs is left on it, and nothing to ask whoever is here about. */}
          <a href={again} onClick={forgetBegun}>
            <Locale.LoadAgain />
          </a>
        </>
      ) : error === 'not-sent' ? (
        <Locale.NotSent />
      ) : error === 'failed' ? (
        <Locale.Failed />
      ) : error === 'outdated' ? (
        <Locale.Outdated />
      ) : (
        <>
          <Locale.SignedOut />{' '}
          {/* Beside this page, not in its place: what they wrote is on it. */}
          <a href={signIn} target="_blank">
            <Locale.SignInNewTab />
          </a>
        </>
      )}
    </Alert>
  )
}

type Fields = {
  /** What it is filled in with. */
  values: Typed
  /** Which there are, down the page: a box for each thing there is to show. */
  asked: readonly Answer[]
  showable: Showable
  /** The box that something is wrong with, where the page came with that: without JavaScript nothing else takes somebody there. */
  opensAt?: Answer
  /** Each thing somebody answers, drawn covered while it is not known what is in it. */
  answer: (control: ReactNode, shape?: 'round') => ReactNode
}

/** The questions, none of which has to be answered. */
function Questions({ values, asked, showable: { roles, joinedAt }, opensAt, answer }: Fields) {
  const id = useId()
  const locale = useLocale()
  const box = (name: Written) => ({ defaultValue: values[name], autoFocus: opensAt === name })
  const ticked = (answers: readonly Answer[]) => answers.filter((one) => values[one] === 'yes')
  return (
    <>
      <Field name="bio">
        <FieldLabel>
          <Locale.AboutYou />
        </FieldLabel>
        {answer(<Input multiline rows={4} limit={LONGEST.bio} {...box('bio')} />)}
        <FieldError />
      </Field>
      <Field name="skills">
        <FieldLabel>
          <Locale.Skills />
        </FieldLabel>
        {answer(<Input {...box('skills')} autoComplete="off" />)}
        <FieldDescription>
          <Locale.SkillsNote />
        </FieldDescription>
        <FieldError />
      </Field>
      <Choices
        id={`${id}-notice`}
        name="notice"
        kind="one"
        asks={<Locale.Notice />}
        chosen={[values.notice]}
        cover={answer}
        choices={[
          { value: 'weeks', label: <Locale.NoticeWeeks /> },
          { value: 'week', label: <Locale.NoticeWeek /> },
          { value: 'day', label: <Locale.NoticeDay /> },
          // An answer once picked could not be taken back otherwise.
          { value: '', label: <Locale.NoticeUnsaid /> },
        ]}
      />
      <Choices
        id={`${id}-ways`}
        name="ways"
        kind="several"
        asks={<Locale.Ways />}
        chosen={ticked(['way-computer', 'way-phone', 'way-paper', 'way-talking']).map((way) => way.slice('way-'.length))}
        cover={answer}
        choices={[
          { value: 'computer', label: <Locale.WayComputer /> },
          { value: 'phone', label: <Locale.WayPhone /> },
          { value: 'paper', label: <Locale.WayPaper />, note: <Locale.WayPaperNote /> },
          { value: 'talking', label: <Locale.WayTalking />, note: <Locale.WayTalkingNote /> },
        ]}
      />
      <Choices
        id={`${id}-shows`}
        name="shows"
        kind="several"
        asks={<Locale.Shows />}
        note={<Locale.ShowsNote />}
        chosen={ticked(['showsRoles', 'showsSince', 'showsWork'])}
        cover={answer}
        choices={[
          { name: 'showsRoles', value: 'yes', label: <Locale.ShowsRoles />, note: roles.length > 0 ? <bdi>{new Intl.ListFormat(locale, { type: 'unit' }).format(roles)}</bdi> : undefined },
          { name: 'showsSince', value: 'yes', label: <Locale.ShowsSince />, note: joinedAt ? dayIn(locale, joinedAt) : undefined },
          { name: 'showsWork', value: 'yes', label: <Locale.ShowsWork />, note: <Locale.ShowsWorkNote /> },
        ].filter(({ name }) => asked.includes(name as Answer))}
      />
    </>
  )
}

/** The form before it is known what is in it: each answer covered, at its own size. */
export const ProfileFormWaiting = ({ showable, isBegun }: Pick<Fields, 'showable'> & { /** Something in it is not saved, which it will say over the rest. */ isBegun: boolean }) => (
  <Form>
    {isBegun ? <UnsavedNotice is="begun" /> : null}
    <Questions values={NOTHING} asked={askedOf(showable)} showable={showable} answer={(control, shape) => <Skeleton shape={shape}>{control}</Skeleton>} />
    <FormActions>
      <Skeleton shape="round">
        <Button variant="solid">
          <Locale.SaveProfile />
        </Button>
      </Skeleton>
    </FormActions>
  </Form>
)

type Unsaved = 'begun' | 'saved' | 'discarded'

/** Over a form somebody came back to with something in it that is not saved, and what became of that. It stays as tall as it was, so that nothing under it moves. */
function UnsavedNotice({ is, height, onDiscard, ref }: { is: Unsaved; height?: number; onDiscard?: () => void; ref?: Ref<HTMLDivElement> }) {
  const said = { begun: <Locale.NotSavedYet />, saved: <Locale.Saved />, discarded: <Locale.Discarded /> }[is]
  return (
    <div ref={ref} tabIndex={-1} className={styles.unsaved} style={{ minBlockSize: height }}>
      <Alert status={is === 'saved' ? 'success' : 'info'} statusLabel={is === 'saved' ? <Locale.StatusSuccess /> : <Locale.StatusInformation />} title={said}>
        {is === 'begun' ? <Locale.NotSavedYetNote /> : null}
      </Alert>
      {is === 'begun' ? (
        <div>
          <Button size="sm" onClick={onDiscard}>
            <Locale.DiscardChanges />
          </Button>
        </div>
      ) : null}
    </div>
  )
}

/** The form as it is on the page. */
interface Drawing {
  whose: string | null
  /** What it was filled in with. */
  values: Typed
  /** How each answer was before they changed it, and the digest it was drawn with. */
  before: Typed
  drawn: Drawn
  /** Filled in anew with each one. */
  nth: number
  unsaved?: { is: Unsaved; height?: number }
  /** When the refusal came that is about nothing any more. */
  over?: number
}

/** An answer to the form, with how it was on the page as that came. */
interface Answered extends ProfileState {
  sent?: Partial<Typed>
  /** Nobody types while it is on its way: but if they did, that is not to be drawn over. */
  isAsSent?: boolean
  /** How tall the notice over it was, where there was one. */
  height?: number
}

const isSame = (one: Partial<Typed>, other: Partial<Typed>) => ANSWERS.every((answer) => one[answer] === other[answer])

/** What two refusals, one after the other, say was changed elsewhere: the second says no more of what the first did. */
const together = (first: ProfileState['now'], then: ProfileState['now']): ProfileState['now'] => ({ typed: { ...first?.typed, ...then?.typed }, drawn: { ...first?.drawn, ...then?.drawn } })

/** The form once it was answered. Saved, what they sent is how it is from then on. */
const drawnAfter = (was: Drawing, { error, drawn = was.drawn, now, sent, isAsSent, height }: Answered): Drawing => {
  if (error) return { ...was, drawn }
  const before = { ...was.before, ...sent }
  const saved: Drawing = { ...was, before, drawn, unsaved: was.unsaved && { is: 'saved', height } }
  if (!now || Object.keys(now.drawn).length === 0 || !isAsSent) return saved
  // Changed on their phone, say, since this was drawn: a box is not to go on saying what is no longer so.
  const values = { ...before, ...now.typed }
  return { ...saved, values, before: values, drawn: { ...drawn, ...now.drawn }, nth: was.nth + 1 }
}

/**
 * What a member tells the others about themselves: an ordinary form, which an
 * action on the server answers. It is one member's, and sends how each answer
 * was drawn, so that only what they changed is saved: see `saveProfile`.
 *
 * Whatever comes of it, what they typed is still there; following a link and
 * coming back too. Without JavaScript the page comes back with the answer over
 * the form; with it they are where they pressed the button, and the answer is
 * there.
 */
export function ProfileForm({
  action,
  whose,
  values,
  drawn,
  showable,
  signIn,
  again,
}: {
  /** `keepProfile`, for the site this is on. */
  action: (state: ProfileState, form: FormData) => Promise<ProfileState>
  /** The member's `id`; null where nobody is signed in any more, and they had this open. */
  whose: string | null
  /** What they have told so far, and a digest of each: see `drawnFor`. */
  values: Typed | null
  drawn: Drawn
  showable: Showable
  /** Where to sign in again. */
  signIn: string
  /** Where this page is. */
  again: string
}) {
  const scripted = useScripted()
  const { add } = useToastManager()
  const form = useRef<HTMLFormElement>(null)
  const notice = useRef<HTMLDivElement>(null)
  const refusal = useRef<HTMLDivElement>(null)

  const send = async (before: Answered, sending: FormData): Promise<Answered> => {
    const sent = typedIn(sending)
    const answer = await orUnsent(action, (error, at): ProfileState => ({ error, at }))(before, sending)
    return { ...answer, sent, now: answer.error && before.error ? together(before.now, answer.now) : answer.now, isAsSent: form.current !== null && isSame(typedIn(new FormData(form.current)), sent), height: notice.current?.offsetHeight }
  }
  const [state, submit, pending] = useActionState<Answered, FormData>(scripted ? send : action, {})
  // The answer the page came with, where it was sent without JavaScript.
  const [came] = useState(state)
  const [drawing, setDrawing] = useState<Drawing>(() => {
    const now = values ?? NOTHING
    // As they sent it, and theirs: whoever has signed in since is somebody else.
    if (came.error) {
      const before = came.whose === whose ? now : NOTHING
      return { whose: came.whose || null, before, values: { ...before, ...came.typed }, drawn: came.drawn ?? {}, nth: 0 }
    }
    const begun = whose === null ? undefined : begunBy(whose)
    if (!begun) return { whose, before: now, values: now, drawn, nth: 0 }
    return { whose, before: { ...now, ...begun.before }, values: { ...now, ...begun.typed }, drawn: { ...drawn, ...begun.drawn }, nth: 0, unsaved: { is: 'begun' } }
  })

  const [settled, setSettled] = useState(state)
  if (state !== settled) {
    setSettled(state)
    setDrawing((was) => drawnAfter(was, state))
  }

  /** Keep what they changed for as long as the page is there: see `begun.ts`. */
  const remember = useCallback(() => {
    if (form.current === null || drawing.whose === null) return
    const typed = typedIn(new FormData(form.current))
    const changed = ANSWERS.filter((answer) => {
      const value = typed[answer]
      return drawing.drawn[answer] !== undefined && value !== undefined && tidied(answer, value) !== tidied(answer, drawing.before[answer])
    })
    const only = (from: Partial<Record<Answer, string>>) => Object.fromEntries(changed.map((answer) => [answer, from[answer]]))
    keepBegun({ whose: drawing.whose, typed: only(typed), before: only(drawing.before), drawn: only(drawing.drawn) })
  }, [drawing])
  // As the page's JavaScript arrives too: they may have begun by then.
  useEffect(remember, [remember])

  const told = useRef(came.at)
  useEffect(() => {
    if (state.at === undefined || told.current === state.at) return undefined
    told.current = state.at
    if (!state.error) {
      add({ id: 'saved', status: 'success', title: <Locale.Saved /> })
      return undefined
    }
    const box = state.error === 'too-long' && state.answers?.[0] ? form.current?.elements.namedItem(state.answers[0]) : undefined
    if (!(box instanceof HTMLInputElement || box instanceof HTMLTextAreaElement)) {
      refusal.current?.scrollIntoView({ block: 'nearest' })
      return undefined
    }
    // Base UI goes there too, just after this, and selects all of it: the next key they press would be all that is left. Then to the end of it.
    const frame = requestAnimationFrame(() => {
      box.focus()
      box.setSelectionRange(box.value.length, box.value.length)
    })
    return () => cancelAnimationFrame(frame)
  }, [state, add])

  // React empties a form once its action is over, whatever came of it. This sends it without that.
  const sent = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (pending) return
    const sending = new FormData(event.currentTarget, (event.nativeEvent as SubmitEvent).submitter)
    startTransition(() => submit(sending))
  }

  const discard = () => {
    const height = notice.current?.offsetHeight
    // As it is kept, which may be other than when this page was made: a refusal for that says how it is.
    const now = { ...(values ?? NOTHING), ...(state.error ? state.now?.typed : undefined) }
    forgetBegun()
    setDrawing((was) => ({ whose, before: now, values: now, drawn: { ...drawn, ...(state.error ? state.now?.drawn : undefined) }, nth: was.nth + 1, unsaved: { is: 'discarded', height }, over: state.at }))
    notice.current?.focus()
  }

  const isFirst = state === came
  const isOver = !isFirst && state.at === drawing.over
  const error = isFirst ? (came.error ?? (values === null ? 'signed-out' : undefined)) : isOver ? undefined : state.error
  const refused = error ? <Refused error={error} answers={state.answers} signIn={signIn} again={again} isRead={isFirst || error !== 'too-long'} /> : null
  const tooLong = useTooLong()
  // By the form and not by each Field: marked as wrong by itself, one stops the form from being sent again once it is put right.
  // The same from one drawing to the next, or what is said of a box comes back as somebody types in it.
  const wrongIn = (of: ProfileState) => ({ of, errors: of.error === 'too-long' ? Object.fromEntries((of.answers ?? []).map((answer) => [answer, tooLong[answer as Written]])) : undefined })
  const [wrong, setWrong] = useState(() => wrongIn(state))
  if (wrong.of !== state) setWrong(wrongIn(state))
  return (
    <Form ref={form} errors={isOver ? undefined : wrong.errors} action={submit} onSubmit={sent} onChange={() => setTimeout(remember)} busy={pending}>
      <input type="hidden" name="whose" value={drawing.whose ?? ''} autoComplete="off" />
      <input type="hidden" name="drawn" value={JSON.stringify(drawing.drawn)} autoComplete="off" />
      {drawing.unsaved ? <UnsavedNotice ref={notice} {...drawing.unsaved} onDiscard={discard} /> : null}
      {!isFirst ? null : (refused ?? (came.at !== undefined ? <Alert status="success" statusLabel={<Locale.StatusSuccess />} title={<Locale.Saved />} /> : null))}
      <Questions
        key={drawing.nth}
        values={drawing.values}
        asked={ANSWERS.filter((answer) => drawing.drawn[answer] !== undefined)}
        showable={drawing.whose === whose ? showable : NOBODYS}
        opensAt={came.error === 'too-long' ? came.answers?.[0] : undefined}
        answer={(control) => control}
      />
      <FormActions>
        <Button type="submit" variant="solid" aria-busy={pending || undefined}>
          {pending ? <Locale.Saving /> : <Locale.SaveProfile />}
        </Button>
      </FormActions>
      {/* Under the button, which stays where it was pressed. Each time anew, so that it is read out each time, and once. */}
      {isFirst || !refused ? null : (
        <div ref={refusal} key={state.at} className={styles.refused}>
          {refused}
        </div>
      )}
    </Form>
  )
}
