import type { ReactNode } from 'react'
import { Checkbox } from '@fairgarden/design/forms/checkbox'
import { CheckboxGroup } from '@fairgarden/design/forms/checkbox-group'
import { Field, FieldDescription, FieldError, FieldLabel } from '@fairgarden/design/forms/field'
import { Input } from '@fairgarden/design/forms/input'
import { Radio } from '@fairgarden/design/forms/radio'
import { RadioGroup } from '@fairgarden/design/forms/radio-group'
import type from '@fairgarden/design/utils/type.module.css'
import { Locale } from '@fairgarden/members/app/[tenant]/[locale]/[prefs]/[flags]/_locales'
import { LONGEST } from '@fairgarden/members/lib/answers'
import type { ApplicationForm, FormPart, Question, Values } from '@fairgarden/members/lib/policy'
import { Words } from './Words'
import styles from './application-fields.module.css'

/** How many answers there can be to a question that others come after: see the rules in the CSS. */
const MOST_NTH = 12

/** The answers to a question that another may be asked after, in the order they are in. */
const answersTo = ({ answer, options = [] }: Question): string[] => (answer === 'yes-no' ? ['yes', 'no'] : options.map(({ id }) => id))

interface Asking {
  values: Values
  /** Those that need an answer and have none, once it was handed in. */
  left: readonly string[]
}

const idOf = (id: string) => `question-${id}`
const noteOf = (id: string) => `question-${id}-note`
const needsOf = (id: string) => `question-${id}-needs`

/** What is said of a group of answers besides its question, for somebody who hears the page. */
const saidOf = ({ id, help }: Question, needs: boolean): string | undefined => [help ? noteOf(id) : undefined, needs ? needsOf(id) : undefined].filter(Boolean).join(' ') || undefined

/** Said by a question: what it needs, once it was handed in without. */
function Needs({ id, children }: { id: string; children: ReactNode }) {
  return (
    <p id={needsOf(id)} className={`${type.typeCaption} ${styles.needs}`}>
      {children}
    </p>
  )
}

/** The words over a group of answers, and what goes under it: a list to pick from has no one box to label. */
function Group({ question, needs, children }: { question: Question; needs: boolean; children: ReactNode }) {
  return (
    <div className={styles.group}>
      <p id={idOf(question.id)} className={type.typeFieldLabel}>
        <span dir="auto">{question.asks}</span>
        {question.required ? null : (
          <>
            {' '}
            <Locale.Optional />
          </>
        )}
      </p>
      {question.help ? (
        <p id={noteOf(question.id)} dir="auto" className={`${type.typeCaption} ${styles.note}`}>
          {question.help}
        </p>
      ) : null}
      {children}
      {needs ? (
        <Needs id={question.id}>
          <Locale.NeedsAnswer />
        </Needs>
      ) : null}
    </div>
  )
}

const LINES = { paragraph: { rows: 4 }, address: { rows: 3, autoComplete: 'street-address' } } as const
const PHONE = { type: 'tel', inputMode: 'tel', autoComplete: 'tel' } as const

/** One question, by how it is answered. `answersIn` in `answers.ts` reads it back. */
function OneQuestion({ question, values, left }: Asking & { question: Question }) {
  const { id, asks, answer, required, help, options = [] } = question
  const name = `answer.${id}`
  const value = values[id]
  const needs = left.includes(id)
  if (answer === 'agree') {
    return (
      <div className={styles.group}>
        <Checkbox name={name} value="yes" defaultChecked={value === 'yes'} aria-invalid={needs || undefined} aria-describedby={needs ? needsOf(id) : undefined} description={help ? <span dir="auto">{help}</span> : undefined}>
          <span dir="auto">{asks}</span>
        </Checkbox>
        {needs ? (
          <Needs id={id}>
            <Locale.NeedsAgreement />
          </Needs>
        ) : null}
      </div>
    )
  }
  if (answer === 'yes-no' || answer === 'one') {
    const picks = answer === 'yes-no' ? [{ id: 'yes', label: <Locale.Yes key="yes" /> }, { id: 'no', label: <Locale.No key="no" /> }] : options.map((option) => ({ id: option.id, label: <span dir="auto">{option.label}</span> }))
    return (
      <Group question={question} needs={needs}>
        <RadioGroup name={name} aria-labelledby={idOf(id)} aria-describedby={saidOf(question, needs)} aria-invalid={needs || undefined} className={answer === 'yes-no' ? styles.beside : undefined} defaultValue={typeof value === 'string' ? value : undefined}>
          {picks.map((pick, index) => (
            <Radio key={pick.id} value={pick.id} data-nth={index + 1}>
              {pick.label}
            </Radio>
          ))}
        </RadioGroup>
      </Group>
    )
  }
  if (answer === 'several') {
    return (
      <Group question={question} needs={needs}>
        <CheckboxGroup aria-labelledby={idOf(id)} aria-describedby={saidOf(question, needs)} defaultValue={Array.isArray(value) ? value : []}>
          {options.map((option) => (
            <Checkbox key={option.id} name={name} value={option.id}>
              <span dir="auto">{option.label}</span>
            </Checkbox>
          ))}
        </CheckboxGroup>
      </Group>
    )
  }
  const typed = { maxLength: LONGEST[answer], defaultValue: typeof value === 'string' ? value : '' }
  return (
    <div className={styles.group}>
      <Field name={name} invalid={needs || undefined}>
        <FieldLabel marker={required ? undefined : <Locale.Optional />}>
          <span dir="auto">{asks}</span>
        </FieldLabel>
        {answer === 'paragraph' || answer === 'address' ? <Input multiline {...LINES[answer]} {...typed} /> : <Input {...(answer === 'phone' ? PHONE : {})} {...typed} />}
        {help ? (
          <FieldDescription>
            <span dir="auto">{help}</span>
          </FieldDescription>
        ) : null}
        {needs ? (
          <FieldError match>
            <Locale.NeedsAnswer />
          </FieldError>
        ) : null}
      </Field>
    </div>
  )
}

type Laid = { part: FormPart; then: Question[] }

/** Each question with those that come straight after it and are asked only after some answer to it: shown as that is picked. */
const laidOut = (parts: readonly FormPart[]): Laid[] => {
  const laid: Laid[] = []
  for (const part of parts) {
    const last = laid.at(-1)
    const over = last && 'question' in last.part ? last.part.question : undefined
    if ('question' in part && over && part.question.when?.question === over.id && answersTo(over).length <= MOST_NTH) last!.then.push(part.question)
    else laid.push({ part, then: [] })
  }
  return laid
}

/**
 * The organization's application, as its documents have it: its headings, its
 * words, and its questions. One that is only for whoever answered another so
 * is under that one, and shown once they do; without JavaScript, or further
 * down the page, it is always there, and says whom it is for.
 */
export async function ApplicationFields({ form, ...asking }: Asking & { form: Pick<ApplicationForm, 'parts' | 'questions'> }) {
  const questionBy = (id: string) => form.questions.find((question) => question.id === id)
  const [yes, no] = await Promise.all([Locale.Yes.text(), Locale.No.text()])
  const wordsOf = (question: Question, answer: string) => (question.answer === 'yes-no' ? (answer === 'yes' ? yes : no) : (question.options?.find(({ id }) => id === answer)?.label ?? answer))
  const onlyAfter = ({ when }: Question) => {
    const other = when && questionBy(when.question)
    return other && when.is[0] ? (
      <p className={`${type.typeCaption} ${styles.note}`}>
        <Locale.OnlyAfter question={other.asks} answer={wordsOf(other, when.is[0])} />
      </p>
    ) : null
  }
  return laidOut(form.parts).map(({ part, then }, index) => {
    if ('heading' in part) {
      return (
        <h2 key={index} dir="auto" className={`${type.typeSubhead} ${styles.heading}`}>
          {part.heading}
        </h2>
      )
    }
    if ('words' in part) {
      return (
        <div key={index} dir="auto">
          <Words>{part.words}</Words>
        </div>
      )
    }
    const { question } = part
    if (then.length === 0) {
      return (
        <div key={question.id} className={styles.group}>
          {question.when ? onlyAfter(question) : null}
          <OneQuestion question={question} {...asking} />
        </div>
      )
    }
    return (
      <div key={question.id} className={styles.with}>
        <OneQuestion question={question} {...asking} />
        {then.map((next) => (
          <div key={next.id} className={styles.then} data-when={answersTo(question).flatMap((answer, nth) => (next.when!.is.includes(answer) ? [nth + 1] : [])).join(' ')}>
            <div className={styles.unscripted}>{onlyAfter(next)}</div>
            <OneQuestion question={next} {...asking} />
          </div>
        ))}
      </div>
    )
  })
}
