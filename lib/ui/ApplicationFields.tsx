import { Field, FieldDescription, FieldError, FieldLabel } from '@fairgarden/design/forms/field'
import { Input } from '@fairgarden/design/forms/input'
import type from '@fairgarden/design/utils/type.module.css'
import { Locale } from '@fairgarden/members/app/[tenant]/[locale]/[prefs]/[flags]/_locales'
import { boxOfQuestion, LONGEST } from '@fairgarden/members/lib/answers'
import type { ApplicationForm, FormPart, Question, Values } from '@fairgarden/members/lib/policy'
import { Choices } from './Choices'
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
  /** The first of those, which the page opens at. */
  first?: string
}

const LINES = { paragraph: { rows: 4 }, address: { rows: 3, autoComplete: 'street-address' } } as const
const PHONE = { type: 'tel', inputMode: 'tel', autoComplete: 'tel' } as const

/** One question, by how it is answered. `answersIn` in `answers.ts` reads it back. */
function OneQuestion({ question, values, left, first }: Asking & { question: Question }) {
  const { id, asks, answer, required, help, options = [] } = question
  const name = boxOfQuestion(id)
  const value = values[id]
  const needs = left.includes(id)
  if (answer === 'agree') {
    return (
      <Choices
        id={`question-${id}`}
        name={name}
        kind="several"
        needs={needs ? <Locale.NeedsAgreement /> : undefined}
        opens={id === first}
        chosen={value === 'yes' ? ['yes'] : []}
        choices={[{ value: 'yes', label: <span dir="auto">{asks}</span>, note: help ? <span dir="auto">{help}</span> : undefined }]}
      />
    )
  }
  if (answer === 'yes-no' || answer === 'one' || answer === 'several') {
    const choices = answer === 'yes-no' ? [{ value: 'yes', label: <Locale.Yes /> }, { value: 'no', label: <Locale.No /> }] : options.map((option) => ({ value: option.id, label: <span dir="auto">{option.label}</span> }))
    return (
      <Choices
        id={`question-${id}`}
        name={name}
        kind={answer === 'several' ? 'several' : 'one'}
        asks={
          <>
            <span dir="auto">{asks}</span>
            {required ? null : (
              <>
                {' '}
                <Locale.Optional />
              </>
            )}
          </>
        }
        note={help ? <span dir="auto">{help}</span> : undefined}
        needs={needs ? <Locale.NeedsAnswer /> : undefined}
        opens={id === first}
        chosen={Array.isArray(value) ? value : typeof value === 'string' ? [value] : []}
        choices={choices}
        laid={answer === 'yes-no' ? 'beside' : answer === 'several' ? 'paired' : 'stacked'}
      />
    )
  }
  const typed = { maxLength: LONGEST[answer], defaultValue: typeof value === 'string' ? value : '', autoFocus: id === first }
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

/** The first question on the page that needs an answer and has none. */
export const firstLeft = ({ parts }: Pick<ApplicationForm, 'parts'>, left: readonly string[]): string | undefined => parts.flatMap((part) => ('question' in part && left.includes(part.question.id) ? part.question.id : []))[0]

/**
 * The organization's application, as its documents have it: its headings, its
 * words, and its questions. One that is only for whoever answered another so
 * is under that one, and shown once they do; without JavaScript, or further
 * down the page, it is always there, and says whom it is for.
 */
export async function ApplicationFields({ form, ...given }: Omit<Asking, 'first'> & { form: Pick<ApplicationForm, 'parts' | 'questions'> }) {
  const asking = { ...given, first: firstLeft(form, given.left) }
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
