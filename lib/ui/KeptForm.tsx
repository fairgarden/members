'use client'

import { createContext, useContext, useEffect, useRef, useState, type ComponentProps, type ReactNode } from 'react'
import { Field, FieldDescription, FieldError, FieldLabel } from '@fairgarden/design/forms/field'
import { Input } from '@fairgarden/design/forms/input'
import { RadioGroup } from '@fairgarden/design/forms/radio-group'
import { WHOSE, type Kept } from '@fairgarden/members/lib/kept-form'
import { goToBox } from './go-to-box'
import styles from './kept-form.module.css'
import { Stack } from './Page'
import { Refused } from './Refused'
import { useScripted } from './scripted'
import { useSending } from './sending'

/** What the boxes of a form go by: what is wrong with each, what was in it before the page was drawn anew, and which of them that page opens at. */
const Answer = createContext<{ wrong: NonNullable<Kept['wrong']>; typed?: Kept['typed']; opensAt?: string }>({ wrong: {} })

/**
 * A form with something to type in it that leads on to another page. Where it
 * does not, they are still on it, with all of it as it was: see
 * `lib/kept-form.ts`. What is wrong with a box is said under it, by its
 * `KeptField`, and they are taken there, also where the page was drawn anew:
 * without JavaScript, or before that was there.
 *
 * It is the same where the session of whoever wrote it is over, or it never
 * got there. Without JavaScript only their browser can have it then: not
 * every one does, of a page that is not to be stored, and none before they are
 * signed in again, since it asks for that page anew. So they are told to sign
 * in first, and that it may be there (`signInFirst`). It keeps nothing of a box
 * whose `autoComplete` is `off`, so none in here has that by itself.
 */
export function KeptForm({
  action,
  whose,
  ofOthers = false,
  signIn,
  again,
  says = {},
  opensAt,
  children,
}: {
  action: (state: Kept, form: FormData) => Promise<Kept>
  /** The account it was drawn for: it is taken from no other. */
  whose: string
  /**
   * That what is typed is about somebody else, as their name and address. Else
   * a browser has it from then on, to offer on any site to whoever is next at
   * it. With that goes what it would have a page back, so nobody loses
   * what they write of themselves by it; nor does anybody without JavaScript.
   */
  ofOthers?: boolean
  /** Where to sign in again, and where this page is. */
  signIn: string
  again: string
  /** Put under its button for what an answer says that is about no box. */
  says?: Readonly<Record<string, ReactNode>>
  /** The box to go to as they come to the page, where what is wrong is in its address. One that the server sent opens there by itself (`autoFocus`). */
  opensAt?: string
  children: ReactNode
}) {
  const { state, came, isFirst, submit, onSubmit, pending } = useSending<Kept>(action)
  const form = useRef<HTMLFormElement>(null)
  const message = useRef<HTMLDivElement>(null)
  const scripted = useScripted()
  const [settled, setSettled] = useState(state)
  const [wrong, setWrong] = useState(state.wrong ?? {})
  if (state !== settled) {
    setSettled(state)
    setWrong(state.wrong ?? {})
  }

  const told = useRef(came.at)
  useEffect(() => {
    if (state.at === undefined || told.current === state.at) return undefined
    told.current = state.at
    const [box] = Object.keys(state.wrong ?? {})
    if (box) return goToBox(form.current, box)
    message.current?.scrollIntoView({ block: 'nearest' })
    return undefined
  }, [state])
  // Not as the script of a page that the server sent arrives: by then they may be somewhere else on it.
  const [isDrawnHere] = useState(scripted)
  useEffect(() => (isDrawnHere ? goToBox(form.current, opensAt) : undefined), [isDrawnHere, opensAt])

  return (
    <form
      ref={form}
      autoComplete={ofOthers && scripted ? 'off' : undefined}
      action={submit}
      onSubmit={onSubmit}
      onChange={(event) => {
        const { name: box } = event.target as unknown as HTMLInputElement
        setWrong((was) => (box in was ? Object.fromEntries(Object.entries(was).filter(([other]) => other !== box)) : was))
      }}
      aria-busy={pending || undefined}
    >
      <input type="hidden" name={WHOSE} value={whose} autoComplete="off" />
      <Answer value={{ wrong, typed: came.typed, opensAt: isFirst ? Object.keys(came.wrong ?? {})[0] : undefined }}>
        <Stack>
          {children}
          {/* Under the button, which stays where it was pressed. A page that is drawn anew opens here. */}
          {state.error || state.said ? (
            <div key={state.at} ref={message} className={styles.message} {...(isFirst ? { tabIndex: -1, autoFocus: true } : {})}>
              {state.error ? <Refused error={state.error} signIn={signIn} again={again} /> : null}
              {state.said ? says[state.said] : null}
            </div>
          ) : null}
        </Stack>
      </Answer>
    </form>
  )
}

/** A box of a `KeptForm` where that can come back: with what was in it, and what to do where something is wrong with that. */
export function KeptField({
  name,
  label,
  marker,
  note,
  says = {},
  lines,
  type,
  inputMode,
  chars,
  suffix,
  defaultValue,
  ...box
}: {
  name: string
  label: ReactNode
  marker?: ReactNode
  /** Under it, whatever is in it. */
  note?: ReactNode
  /** What to do, for each thing that can be wrong with what is in it. */
  says?: Readonly<Record<string, ReactNode>>
  /** How many there are to write on, where it is more than one. */
  lines?: number
  defaultValue?: string
  required?: boolean
  maxLength?: number
} & Pick<ComponentProps<'input'>, 'type' | 'inputMode'> & { chars?: number; suffix?: string }) {
  const { wrong, typed, opensAt } = useContext(Answer)
  const [begins] = useState(typed?.[name] ?? defaultValue)
  const why = name in wrong ? says[wrong[name]] : undefined
  const all = { ...box, defaultValue: begins, autoFocus: opensAt === name }
  return (
    <Field name={name} invalid={why ? true : undefined}>
      <FieldLabel marker={marker}>{label}</FieldLabel>
      {lines ? <Input multiline rows={lines} {...all} /> : <Input type={type} inputMode={inputMode} chars={chars} suffix={suffix} {...all} />}
      {note ? <FieldDescription>{note}</FieldDescription> : null}
      {why ? <FieldError match>{why}</FieldError> : null}
    </Field>
  )
}

/** Answers to pick from in a `KeptForm`: the one that was picked is so again on a page that is drawn anew. */
export function KeptRadioGroup({ name, defaultValue, ...group }: { name: string } & Omit<ComponentProps<typeof RadioGroup>, 'name'>) {
  const { typed } = useContext(Answer)
  const [begins] = useState(typed?.[name] ?? defaultValue)
  return <RadioGroup {...group} name={name} defaultValue={begins} />
}
