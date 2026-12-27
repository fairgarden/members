import { chosenIn, isAsked } from './chosen.ts'
import { isSeen, seenName } from './names.ts'

/**
 * What a member tells the others about themselves, and reading it from the
 * form they fill in. Free of anything that only runs on the server: the form
 * is drawn by it in the browser too, and drizzle-kit loads the schema, which
 * takes its types from here.
 */

/** How long before somebody is to help out they need to know. Each is as good as the others. */
export const NOTICES = ['weeks', 'week', 'day'] as const
export type Notice = (typeof NOTICES)[number]

/** How somebody likes to take part. */
export const WAYS = ['computer', 'phone', 'paper', 'talking'] as const
export type Way = (typeof WAYS)[number]

export interface Profile {
  bio: string | null
  skills: string[]
  notice: Notice | null
  ways: Way[]
  /** What the others see beside their name that they did not write here: off until they turn it on. */
  showsRoles: boolean
  showsSince: boolean
  /** On the others' first page, what they volunteered for: their words and the day, never how long. */
  showsWork: boolean
}

/** Each answer in the form, down the page. A box is one of its own, so that ticking one says nothing of the others. */
export const ANSWERS = ['bio', 'skills', 'notice', 'way-computer', 'way-phone', 'way-paper', 'way-talking', 'showsRoles', 'showsSince', 'showsWork'] as const
export type Answer = (typeof ANSWERS)[number]

/** The form as it stands: words as they were typed, and `yes` or nothing for a box. */
export type Typed = Record<Answer, string>

/** How long each may be, in characters. Of skills, what is kept: not what is between them. */
export const LONGEST = { bio: 1000, skills: 500 } as const
export type Written = keyof typeof LONGEST
const isWritten = (answer: Answer): answer is Written => Object.hasOwn(LONGEST, answer)

const wayOf = (answer: Answer): Way | undefined => WAYS.find((way) => answer === `way-${way}`)

/** Which of them somebody is asked: whether to show their roles only where they have any. */
export const askedOf = ({ roles }: { roles: readonly string[] }): Answer[] => ANSWERS.filter((answer) => answer !== 'showsRoles' || roles.length > 0)

/** What was sent, as it was typed; nothing of an answer that was not in it. A browser sends each line's end as two characters, which nobody typed, and no database keeps a NUL. */
export const typedIn = (form: FormData): Partial<Typed> => {
  const ways = chosenIn(form, 'ways')
  const typed: Partial<Typed> = {}
  for (const answer of ANSWERS) {
    const way = wayOf(answer)
    if (way) typed[answer] = ways.includes(way) ? 'yes' : ''
    else if (answer === 'notice') {
      if (isAsked(form, answer)) typed[answer] = chosenIn(form, answer)[0] ?? ''
    } else if (isWritten(answer)) {
      const value = form.get(answer)
      if (typeof value === 'string') typed[answer] = value.replaceAll('\r\n', '\n').replaceAll('\0', '')
    } else typed[answer] = chosenIn(form, answer).length > 0 ? 'yes' : ''
  }
  return typed
}

/** Between two things in a list, in any of the languages here. Not a slash, which is within one: "audio/video". */
const BETWEEN = /[,;،؛、，；\n]/

/** Each thing in a list typed with commas, once, as it was first written. */
export const skillsIn = (value: string): string[] => {
  const skills = value.split(BETWEEN).flatMap((skill) => seenName(skill.replace(/\s+/g, ' ')) ?? [])
  const said = skills.map((skill) => skill.toLowerCase())
  return skills.filter((_, index) => said.indexOf(said[index]) === index)
}

/** The comma a list is written with, for a language that has its own. */
const COMMAS: Partial<Record<string, string>> = { ar: '، ', ur: '، ', 'zh-Hans': '、', 'zh-Hant': '、' }

/** What a member has told so far, as the form has it. */
export const typedOf = (profile: Profile, locale: string): Typed => {
  const box = (is: boolean) => (is ? 'yes' : '')
  return {
    bio: (profile.bio ?? '').replaceAll('\r\n', '\n'),
    skills: profile.skills.join(COMMAS[locale] ?? ', '),
    notice: profile.notice ?? '',
    'way-computer': box(profile.ways.includes('computer')),
    'way-phone': box(profile.ways.includes('phone')),
    'way-paper': box(profile.ways.includes('paper')),
    'way-talking': box(profile.ways.includes('talking')),
    showsRoles: box(profile.showsRoles),
    showsSince: box(profile.showsSince),
    showsWork: box(profile.showsWork),
  }
}

/** An answer as it is kept, with nothing around it that nobody sees: the same however it was typed, so that two can be told apart. */
export const tidied = (answer: Answer, value: string): string => {
  if (answer === 'bio') return isSeen(value) ? value.trim() : ''
  if (answer === 'skills') return skillsIn(value).join('\n')
  if (answer === 'notice') return NOTICES.find((notice) => notice === value) ?? ''
  return value === 'yes' ? 'yes' : ''
}

/** Whether there is more of an answer than there is room for: cutting it short would lose what they wrote. */
export const isTooLong = (answer: Answer, value: string): boolean => {
  if (!isWritten(answer)) return false
  const kept = tidied(answer, value)
  return (answer === 'skills' ? kept.replaceAll('\n', '').length : kept.length) > LONGEST[answer]
}

/** What to keep, of a form with every answer in it. */
export const profileIn = (typed: Typed): Profile => ({
  bio: tidied('bio', typed.bio) || null,
  skills: skillsIn(typed.skills),
  notice: (tidied('notice', typed.notice) || null) as Notice | null,
  ways: WAYS.filter((way) => typed[`way-${way}`] === 'yes'),
  showsRoles: typed.showsRoles === 'yes',
  showsSince: typed.showsSince === 'yes',
  showsWork: typed.showsWork === 'yes',
})

/** Where in a profile an answer is kept. */
export const keptIn = (answer: Answer): keyof Profile => (wayOf(answer) ? 'ways' : (answer as keyof Profile))
