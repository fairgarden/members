import type { ReactNode } from 'react'
import { Checkbox } from '@fairgarden/design/forms/checkbox'
import { Field, FieldError } from '@fairgarden/design/forms/field'
import { Radio } from '@fairgarden/design/forms/radio'
import { RadioGroup } from '@fairgarden/design/forms/radio-group'
import type from '@fairgarden/design/utils/type.module.css'
import { plainName } from '@fairgarden/members/lib/chosen'
import styles from './choices.module.css'

/** One of the answers there are to pick from. */
export interface Choice {
  value: string
  label: ReactNode
  /** Under it, what it would mean. */
  note?: ReactNode
  /** Of a box that is an answer by itself, and not one of several to a question: what it is sent as. */
  name?: string
  /** Not shown for now, and still as it was picked: another was looked for. */
  isLeftOut?: boolean
}

const classes = (...names: (string | false | undefined)[]) => names.filter(Boolean).join(' ') || undefined
const as = <T extends ReactNode>(there: T, id: string) => (there ? id : undefined)
const both = (...ids: (string | undefined)[]) => ids.filter(Boolean).join(' ') || undefined

/** What a question still needs: under what it asks and over its answers, with the mark every error of a field has. */
export function Needs({ id, children }: { id: string; children: ReactNode }) {
  return (
    <Field>
      <FieldError id={id} match className={styles.needs}>
        {children}
      </FieldError>
    </Field>
  )
}

/**
 * A question somebody answers by picking: one answer, or any number of them.
 * They are the design system's own radios and checkboxes, which somebody at a
 * keyboard or with a screen reader cannot reach where there is no JavaScript.
 * There, they are the browser's. Those have names of their own, so nothing is
 * sent under one name twice: `chosenIn` reads whichever the form had.
 *
 * Needed as of design 0.1.0-alpha.13. It can go, and the design system's be
 * used as they are, with the first release whose Radio and Checkbox can be
 * reached without scripting, and whose CheckboxGroup sends what was ticked.
 */
export function Choices({
  id,
  name,
  kind,
  asks,
  note,
  needs,
  needsAt,
  opens = false,
  chosen,
  choices,
  laid = 'stacked',
  cover = (control) => control,
}: {
  /** What the question goes by on the page: one of its own. */
  id: string
  name: string
  kind: 'one' | 'several'
  /** The question; none over a single box that says it all. */
  asks?: ReactNode
  /** Under the question. */
  note?: ReactNode
  /** What it still needs, where it was sent without. */
  needs?: ReactNode
  /** Where that is said once for several questions, over them all: the id of its `Needs`. */
  needsAt?: string
  /** That a page which is drawn anew for it opens there: at the answer that is picked, or else the first. */
  opens?: boolean
  /** What is picked to begin with, by its value; a box with a name of its own by that. */
  chosen: readonly string[]
  choices: readonly Choice[]
  /** One under the other; short ones side by side; in two columns where they fit, as the design system's CheckboxGroup has them; or many short ones in as many as fit, close together. */
  laid?: 'stacked' | 'beside' | 'paired' | 'many'
  /** What the answers are drawn in while it is not known which are picked. */
  cover?: (control: ReactNode) => ReactNode
}) {
  const isInvalid = needs || needsAt ? true : undefined
  // Under a single box that says it all, there being no question to put it under.
  const isLast = !asks && choices.length === 1
  const [needsBy, plainNeedsBy] = [needsAt ?? as(needs, `${id}-needs`), needsAt ?? as(needs, `${id}-plain-needs`)]
  const said = (at: string) => (needs ? <Needs id={at}>{needs}</Needs> : null)
  const isChosen = (choice: Choice) => chosen.includes(choice.name ?? choice.value)
  const names = [...new Set(choices.map((choice) => choice.name ?? name))]
  const answers = `${styles.answers} ${styles[laid]}`
  const opensAt = opens ? Math.max(choices.findIndex(isChosen), 0) : undefined

  const drawn =
    kind === 'one' ? (
      <RadioGroup name={name} aria-labelledby={id} aria-describedby={both(as(note, `${id}-note`), needsBy)} aria-invalid={isInvalid} className={laid === 'beside' ? styles.beside : undefined} defaultValue={chosen[0]}>
        {choices.map(({ value, label, note: under }, index) => (
          <Radio key={value} value={value} data-nth={index + 1} autoFocus={opensAt === index} description={under} className={under ? styles.noted : undefined}>
            {label}
          </Radio>
        ))}
      </RadioGroup>
    ) : (
      <div className={answers} {...(asks ? { role: 'group', 'aria-labelledby': id, 'aria-describedby': both(as(note, `${id}-note`), needsBy) } : {})}>
        {/* Not in a `CheckboxGroup`, which sends one that was not ticked to begin with as nothing where the page's JavaScript has yet to come. */}
        {choices.map((choice, index) => (
          <Checkbox
            key={choice.name ?? choice.value}
            autoFocus={opensAt === index}
            name={choice.name ?? name}
            value={choice.value}
            defaultChecked={isChosen(choice)}
            description={choice.note}
            className={classes(choice.note ? styles.noted : undefined, choice.isLeftOut && styles.leftOut)}
            aria-invalid={isInvalid}
            aria-describedby={asks ? undefined : needsBy}
          >
            {choice.label}
          </Checkbox>
        ))}
      </div>
    )

  const Together = asks ? 'fieldset' : 'div'
  return (
    <div className={styles.group}>
      <div className={styles.drawn}>
        {asks ? (
          <p id={id} className={type.typeFieldLabel}>
            {asks}
          </p>
        ) : null}
        {note ? (
          <p id={`${id}-note`} className={`${type.typeCaption} ${styles.note}`}>
            {note}
          </p>
        ) : null}
        {isLast ? null : said(`${id}-needs`)}
        {cover(drawn)}
        {isLast ? said(`${id}-needs`) : null}
      </div>
      <noscript className={styles.plain}>
        <Together className={styles.set} aria-describedby={asks ? both(as(note, `${id}-plain-note`), plainNeedsBy) : undefined}>
          {asks ? <legend className={type.typeFieldLabel}>{asks}</legend> : null}
          {note ? (
            <p id={`${id}-plain-note`} className={`${type.typeCaption} ${styles.note}`}>
              {note}
            </p>
          ) : null}
          {isLast ? null : said(`${id}-plain-needs`)}
          {/* That the form had these, whether or not any is picked. */}
          {names.map((one) => (
            <input key={one} type="hidden" name={plainName(one)} value="" />
          ))}
          <div className={answers}>
            {choices.map((choice, index) => (
              <div key={choice.name ?? choice.value} className={styles.choice}>
                <label className={styles.label}>
                  <input
                    type={kind === 'one' ? 'radio' : 'checkbox'}
                    name={plainName(choice.name ?? name)}
                    value={choice.value}
                    defaultChecked={isChosen(choice)}
                    autoFocus={opensAt === index}
                    aria-invalid={isInvalid}
                    aria-describedby={both(as(choice.note, `${id}-plain-${index}`), asks ? undefined : plainNeedsBy)}
                  />
                  <span>{choice.label}</span>
                </label>
                {choice.note ? (
                  <p id={`${id}-plain-${index}`} className={`${type.typeCaption} ${styles.under}`}>
                    {choice.note}
                  </p>
                ) : null}
              </div>
            ))}
          </div>
          {isLast ? said(`${id}-plain-needs`) : null}
        </Together>
      </noscript>
    </div>
  )
}
