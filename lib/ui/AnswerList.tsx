import { Locale } from '@fairgarden/members/app/[tenant]/[locale]/[prefs]/[flags]/_locales'
import type { Answered } from '@fairgarden/members/lib/answers'
import styles from './answer-list.module.css'

/** An answer in words: what was picked by what it was called then, and what was written as it was. */
function Said({ answer, value, options = [] }: Answered) {
  if (answer === 'yes-no' || answer === 'agree') return value === 'yes' ? <Locale.Yes /> : <Locale.No />
  const picked = (id: string) => options.find((option) => option.id === id)?.label ?? id
  if (Array.isArray(value)) return <bdi>{value.map(picked).join(' · ')}</bdi>
  return answer === 'one' ? <bdi>{picked(value)}</bdi> : <LineBreaks>{value}</LineBreaks>
}

function LineBreaks({ children }: { children: string }) {
  return (
    <span dir="auto" style={{ whiteSpace: 'pre-line' }}>
      {children}
    </span>
  )
}

/** What somebody answered on the application, each under the question as they were asked it: either may be as long as a paragraph. */
export function AnswerList({ answers }: { answers: readonly Answered[] }) {
  return (
    <dl className={styles.answers}>
      {answers.map((one) => (
        <div key={one.id}>
          <dt dir="auto">{one.asks}</dt>
          <dd>
            <Said {...one} />
          </dd>
        </div>
      ))}
    </dl>
  )
}
