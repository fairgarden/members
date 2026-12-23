import { Field, FieldDescription, FieldLabel } from '@fairgarden/design/forms/field'
import { Input } from '@fairgarden/design/forms/input'
import { Radio } from '@fairgarden/design/forms/radio'
import { RadioGroup } from '@fairgarden/design/forms/radio-group'
import type from '@fairgarden/design/utils/type.module.css'
import { Locale } from '@fairgarden/members/app/[tenant]/[locale]/[prefs]/[flags]/_locales'
import { LocaleApplicants } from '@fairgarden/members/app/[tenant]/[locale]/[prefs]/[flags]/applicants/_locales'
import type { AskedFact, Facts } from '@fairgarden/members/lib/policy'
import styles from './fact-fields.module.css'

/** Said of somebody partway through a sentence, in the documents: at the start of one here. */
const asLabel = (words: string) => words.charAt(0).toUpperCase() + words.slice(1)

const bare = (words: string) => words.replace(/[.;,]\s*$/, '').trim().toLowerCase()

/** One of a few, or not known yet, which is what each is until somebody says. */
function OneOf({ fact: { id, label, help }, under, value, children }: { fact: AskedFact; under?: string; value: string; children: React.ReactNode }) {
  return (
    <div className={styles.group}>
      <p id={`fact-${id}`} dir="auto" className={type.typeFieldLabel} hidden={under !== undefined && bare(under) === bare(label)}>
        {asLabel(label)}
      </p>
      <RadioGroup className={styles.beside} name={`fact.${id}`} aria-labelledby={`fact-${id}`} defaultValue={value}>
        {children}
        <Radio value="">
          <LocaleApplicants.NotKnownYet />
        </Radio>
      </RadioGroup>
      {help ? (
        <p dir="auto" className={`${type.typeCaption} ${styles.note}`}>
          {help}
        </p>
      ) : null}
    </div>
  )
}

/**
 * What somebody is asked of an applicant, each in the documents' words. `factsIn` reads it back.
 * `under` is what they are shown under, which a question in the same words does not repeat.
 */
export function FactFields({ facts, values, under }: { facts: readonly AskedFact[]; values: Readonly<Facts>; under?: string }) {
  return facts.map((fact) => {
    const value = values[fact.id]
    if (fact.type === 'yes-no') {
      return (
        <OneOf key={fact.id} fact={fact} under={under} value={typeof value === 'boolean' ? (value ? 'yes' : 'no') : ''}>
          <Radio value="yes">
            <Locale.Yes />
          </Radio>
          <Radio value="no">
            <Locale.No />
          </Radio>
        </OneOf>
      )
    }
    if (fact.type === 'choice') {
      return (
        <OneOf key={fact.id} fact={fact} under={under} value={typeof value === 'string' ? value : ''}>
          {(fact.choices ?? []).map((choice) => (
            <Radio key={choice.id} value={choice.id}>
              {asLabel(choice.label)}
            </Radio>
          ))}
        </OneOf>
      )
    }
    return (
      <Field key={fact.id} name={`fact.${fact.id}`}>
        <FieldLabel>
          <span dir="auto">{asLabel(fact.label)}</span>
        </FieldLabel>
        <Input chars={10} inputMode="decimal" autoComplete="off" suffix={fact.unit} defaultValue={typeof value === 'number' ? String(value) : ''} />
        {fact.help ? (
          <FieldDescription>
            <span dir="auto">{fact.help}</span>
          </FieldDescription>
        ) : null}
      </Field>
    )
  })
}
