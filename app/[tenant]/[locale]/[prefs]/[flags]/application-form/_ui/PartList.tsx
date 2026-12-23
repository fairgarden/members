import type { ReactNode } from 'react'
import { Button } from '@fairgarden/design/actions/button'
import { Link as TextLink } from '@fairgarden/design/actions/link'
import type from '@fairgarden/design/utils/type.module.css'
import { isUnfinished, questionsIn, type AnswerKind, type FormPart, type FormQuestion } from '@fairgarden/members/lib/form-drafts'
import type { Place } from '@fairgarden/members/lib/href'
import { Link } from '@fairgarden/members/lib/link'
import { LocaleApplicationForm } from '../_locales'
import { movePart } from '../actions'
import styles from '../application-form.module.css'

export const KINDS: Record<AnswerKind, ReactNode> = {
  line: <LocaleApplicationForm.KindLine />,
  paragraph: <LocaleApplicationForm.KindParagraph />,
  phone: <LocaleApplicationForm.KindPhone />,
  address: <LocaleApplicationForm.KindAddress />,
  'yes-no': <LocaleApplicationForm.KindYesNo />,
  one: <LocaleApplicationForm.KindOne />,
  several: <LocaleApplicationForm.KindSeveral />,
  agree: <LocaleApplicationForm.KindAgree />,
}

const LONGEST = 70

/** What a part is called where it is one of many: its words, or how they start. */
export const nameOfPart = (part: FormPart): string => {
  const words = ('question' in part ? part.question.asks : 'heading' in part ? part.heading : part.words).replace(/\s+/g, ' ').trim()
  return words.length > LONGEST ? `${words.slice(0, LONGEST).replace(/\s+\S*$/, '')}…` : words
}

function About({ question, asked }: { question: FormQuestion; asked: string | undefined }) {
  return (
    <>
      {KINDS[question.answer]}
      {question.required && question.answer !== 'agree' ? (
        <>
          {' · '}
          <LocaleApplicationForm.Needed />
        </>
      ) : null}
      {asked ? (
        <>
          {' · '}
          <LocaleApplicationForm.FollowsOn asked={asked} />
        </>
      ) : null}
    </>
  )
}

/** Each part of the application in its order: its words go to where it is changed, and the buttons beside them move it. */
export function PartList({ place, seen, parts }: { place: Place; seen: number; parts: readonly FormPart[] }) {
  const questions = questionsIn(parts)
  return (
    <ol className={styles.parts}>
      {parts.map((part, index) => {
        const name = nameOfPart(part)
        return (
          <li key={'question' in part ? part.question.id : index} className={styles.part}>
            <div className={styles.about}>
              <TextLink render={<Link href={`/application-form/${index + 1}`} />} className={'heading' in part ? type.typeFieldLabel : type.typeBodyUi}>
                <span dir="auto">{name}</span>
              </TextLink>
              <p className={`${type.typeCaption} ${styles.note}`}>
                {'question' in part ? (
                  <About question={part.question} asked={questions.find(({ id }) => id !== undefined && id === part.question.when?.question)?.asks} />
                ) : 'heading' in part ? (
                  <LocaleApplicationForm.AHeading />
                ) : (
                  <LocaleApplicationForm.SomeWords />
                )}
              </p>
              {isUnfinished(part) ? (
                <p className={`${type.typeCaption} ${styles.needs}`}>
                  <LocaleApplicationForm.TooFew />
                </p>
              ) : null}
            </div>
            <form action={movePart.bind(null, place, seen, index, -1)}>
              <Button type="submit" variant="text" iconOnly icon="arrow_upward" disabled={index === 0}>
                <LocaleApplicationForm.MoveUp part={name} />
              </Button>
            </form>
            <form action={movePart.bind(null, place, seen, index, 1)}>
              <Button type="submit" variant="text" iconOnly icon="arrow_downward" disabled={index === parts.length - 1}>
                <LocaleApplicationForm.MoveDown part={name} />
              </Button>
            </form>
          </li>
        )
      })}
    </ol>
  )
}
