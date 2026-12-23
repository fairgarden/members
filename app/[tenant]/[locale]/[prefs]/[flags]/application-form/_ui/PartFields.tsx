import { Checkbox } from '@fairgarden/design/forms/checkbox'
import { Field, FieldDescription, FieldLabel } from '@fairgarden/design/forms/field'
import { Input } from '@fairgarden/design/forms/input'
import { Radio } from '@fairgarden/design/forms/radio'
import { RadioGroup } from '@fairgarden/design/forms/radio-group'
import { Select } from '@fairgarden/design/forms/select'
import type from '@fairgarden/design/utils/type.module.css'
import { Locale } from '@fairgarden/members/app/[tenant]/[locale]/[prefs]/[flags]/_locales'
import { ANSWER_KINDS, answersOf, isPicked, MOST, questionsIn, whenValue, type FormPart, type FormQuestion, type PartKind } from '@fairgarden/members/lib/form-drafts'
import { LocaleApplicationForm } from '../_locales'
import styles from '../application-form.module.css'
import { KINDS, nameOfPart } from './PartList'

/** The questions before this one that can decide whom it is for, by each answer there is to them. */
const whenOptions = async (question: FormQuestion | undefined, before: readonly FormQuestion[]) => {
  const [everyone, yes, no] = await Promise.all([LocaleApplicationForm.WhenEveryone.text(), Locale.Yes.text(), Locale.No.text()])
  const words = ({ answer, options = [] }: FormQuestion, id: string) => (answer === 'yes-no' ? (id === 'yes' ? yes : no) : (options.find((option) => option.id === id)?.label ?? id))
  const choice = async (other: FormQuestion, is: string[]) => ({
    value: whenValue({ question: other.id!, is }),
    label: await LocaleApplicationForm.WhenAnswered.text({ asked: nameOfPart({ question: other }), answer: is.map((id) => words(other, id)).join(', ') }),
  })
  const each = await Promise.all(before.flatMap((other) => answersOf(other).map((id) => choice(other, [id]))))
  // Asked after any of several answers, as the documents can have it: kept, where it is not changed.
  const [now, after] = [question?.when, before.find(({ id }) => id !== undefined && id === question?.when?.question)]
  const several = now && after && now.is.length > 1 ? [await choice(after, now.is)] : []
  return [{ value: '', label: everyone }, ...several, ...each]
}

async function QuestionFields({ question, before }: { question: FormQuestion | undefined; before: readonly FormQuestion[] }) {
  const when = await whenOptions(question, before)
  const now = question?.when ? whenValue(question.when) : ''
  return (
    <>
      <Field name="asks">
        <FieldLabel>
          <LocaleApplicationForm.Asks />
        </FieldLabel>
        <Input multiline rows={2} required maxLength={MOST.asks} defaultValue={question?.asks} />
      </Field>
      <div className={styles.group}>
        <div className={styles.kinds}>
          <p id="answered-with" className={type.typeFieldLabel}>
            <LocaleApplicationForm.AnsweredWith />
          </p>
          <RadioGroup name="answer" aria-labelledby="answered-with" defaultValue={question?.answer ?? 'line'}>
            {ANSWER_KINDS.map((kind) => (
              <Radio key={kind} value={kind} {...(isPicked(kind) ? { 'data-picked': '' } : {})}>
                {KINDS[kind]}
              </Radio>
            ))}
          </RadioGroup>
        </div>
        <div className={styles.options}>
          <Field name="options">
            <FieldLabel>
              <LocaleApplicationForm.Options />
            </FieldLabel>
            <Input multiline rows={5} defaultValue={question?.options?.map(({ label }) => label).join('\n')} />
            <FieldDescription>
              <LocaleApplicationForm.OptionsNote />
            </FieldDescription>
          </Field>
        </div>
      </div>
      <Checkbox name="required" value="yes" defaultChecked={question?.required ?? false}>
        <LocaleApplicationForm.IsNeeded />
      </Checkbox>
      <Field name="help">
        <FieldLabel marker={<Locale.Optional />}>
          <LocaleApplicationForm.Help />
        </FieldLabel>
        <Input multiline rows={2} maxLength={MOST.help} defaultValue={question?.help} />
        <FieldDescription>
          <LocaleApplicationForm.HelpNote />
        </FieldDescription>
      </Field>
      {when.length > 1 ? (
        <Field name="when">
          <FieldLabel nativeLabel={false}>
            <LocaleApplicationForm.When />
          </FieldLabel>
          <Select items={when} defaultValue={when.some(({ value }) => value === now) ? now : ''} />
        </Field>
      ) : null}
    </>
  )
}

/** One part of the application: `after` is how many are before it, of the others. `partIn` in `form-drafts.ts` reads it back. */
export async function PartFields({ kind, part, others, after }: { kind: PartKind; part?: FormPart; others: readonly FormPart[]; after: number }) {
  const first = await LocaleApplicationForm.PlaceFirst.text()
  const places = [{ value: '0', label: first }, ...(await Promise.all(others.map(async (other, index) => ({ value: String(index + 1), label: await LocaleApplicationForm.PlaceAfter.text({ part: nameOfPart(other) }) }))))]
  return (
    <>
      {kind === 'heading' ? (
        <Field name="heading">
          <FieldLabel>
            <LocaleApplicationForm.Heading />
          </FieldLabel>
          <Input required maxLength={MOST.heading} defaultValue={part && 'heading' in part ? part.heading : undefined} />
        </Field>
      ) : kind === 'words' ? (
        <Field name="words">
          <FieldLabel>
            <LocaleApplicationForm.Words />
          </FieldLabel>
          <Input multiline rows={6} required maxLength={MOST.words} defaultValue={part && 'words' in part ? part.words : undefined} />
          <FieldDescription>
            <LocaleApplicationForm.WordsNote />
          </FieldDescription>
        </Field>
      ) : (
        <QuestionFields question={part && 'question' in part ? part.question : undefined} before={questionsIn(others.slice(0, after))} />
      )}
      {places.length > 1 ? (
        <Field name="place">
          <FieldLabel nativeLabel={false}>
            <LocaleApplicationForm.Place />
          </FieldLabel>
          <Select items={places} defaultValue={String(after)} />
        </Field>
      ) : null}
    </>
  )
}
