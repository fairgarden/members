import type { ReactNode } from 'react'
import { Checkbox } from '@fairgarden/design/forms/checkbox'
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
  /** Beside it, and no part of what is picked: a link about whom or what it is. */
  beside?: ReactNode
}

const classes = (...names: (string | false | undefined)[]) => names.filter(Boolean).join(' ') || undefined
const as = <T extends ReactNode>(there: T, id: string) => (there ? id : undefined)
const both = (...ids: (string | undefined)[]) => ids.filter(Boolean).join(' ') || undefined

/**
 * A question somebody answers by picking: one answer, or any number of them.
 * They are the design system's own radios and checkboxes, which somebody at a
 * keyboard or with a screen reader cannot reach where there is no JavaScript.
 * There, they are the browser's. Those have names of their own, so nothing is
 * sent under one name twice: `chosenIn` reads whichever the form had.
 *
 * Needed as of design 0.1.0-alpha.10. It can go, and the design system's be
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
  /** What is picked to begin with, by its value; a box with a name of its own by that. */
  chosen: readonly string[]
  choices: readonly Choice[]
  /** One under the other; short ones side by side; or in two columns where they fit, as the design system's CheckboxGroup has them. */
  laid?: 'stacked' | 'beside' | 'paired'
  /** What the answers are drawn in while it is not known which are picked. */
  cover?: (control: ReactNode) => ReactNode
}) {
  const isInvalid = needs ? true : undefined
  const isChosen = (choice: Choice) => chosen.includes(choice.name ?? choice.value)
  const names = [...new Set(choices.map((choice) => choice.name ?? name))]
  const answers = `${styles.answers} ${styles[laid]}`

  const drawn =
    kind === 'one' ? (
      <RadioGroup name={name} aria-labelledby={id} aria-describedby={both(as(note, `${id}-note`), as(needs, `${id}-needs`))} aria-invalid={isInvalid} className={laid === 'beside' ? styles.beside : undefined} defaultValue={chosen[0]}>
        {choices.map(({ value, label, note: under }, index) => (
          <Radio key={value} value={value} data-nth={index + 1} description={under} className={under ? styles.noted : undefined}>
            {label}
          </Radio>
        ))}
      </RadioGroup>
    ) : (
      <div className={answers} {...(asks ? { role: 'group', 'aria-labelledby': id, 'aria-describedby': both(as(note, `${id}-note`), as(needs, `${id}-needs`)) } : {})}>
        {/* Not in a `CheckboxGroup`, which sends one that was not ticked to begin with as nothing where the page's JavaScript has yet to come. */}
        {choices.map((choice) => {
          const box = (
            <Checkbox
              key={choice.name ?? choice.value}
              name={choice.name ?? name}
              value={choice.value}
              defaultChecked={isChosen(choice)}
              description={choice.note}
              className={classes(choice.note ? styles.noted : undefined, !choice.beside && choice.isLeftOut && styles.leftOut)}
              aria-invalid={isInvalid}
              aria-describedby={asks ? undefined : as(needs, `${id}-needs`)}
            >
              {choice.label}
            </Checkbox>
          )
          return choice.beside ? (
            <div key={choice.name ?? choice.value} className={classes(styles.withMore, choice.isLeftOut && styles.leftOut)}>
              {box}
              <div className={styles.more}>{choice.beside}</div>
            </div>
          ) : (
            box
          )
        })}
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
        {cover(drawn)}
        {needs ? (
          <p id={`${id}-needs`} className={`${type.typeCaption} ${styles.needs}`}>
            {needs}
          </p>
        ) : null}
      </div>
      <noscript className={styles.plain}>
        <Together className={styles.set} aria-describedby={asks ? both(as(note, `${id}-plain-note`), as(needs, `${id}-plain-needs`)) : undefined}>
          {asks ? <legend className={type.typeFieldLabel}>{asks}</legend> : null}
          {note ? (
            <p id={`${id}-plain-note`} className={`${type.typeCaption} ${styles.note}`}>
              {note}
            </p>
          ) : null}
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
                    aria-invalid={isInvalid}
                    aria-describedby={both(as(choice.note, `${id}-plain-${index}`), asks ? undefined : as(needs, `${id}-plain-needs`))}
                  />
                  <span>{choice.label}</span>
                </label>
                {choice.beside ? <div className={styles.under}>{choice.beside}</div> : null}
                {choice.note ? (
                  <p id={`${id}-plain-${index}`} className={`${type.typeCaption} ${styles.under}`}>
                    {choice.note}
                  </p>
                ) : null}
              </div>
            ))}
          </div>
          {needs ? (
            <p id={`${id}-plain-needs`} className={`${type.typeCaption} ${styles.needs}`}>
              {needs}
            </p>
          ) : null}
        </Together>
      </noscript>
    </div>
  )
}
