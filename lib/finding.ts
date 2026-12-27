/** Finding somebody in a list as their name is typed. Free of imports: it runs in the browser. */

/** What somebody can be found by. */
export interface Findable {
  name: string | null
  roles: readonly string[]
  skills: readonly string[]
}

/** The same however it is typed: small letters or capitals, with accents or without. */
const plain = (text: string): string => text.normalize('NFKD').replace(/\p{Diacritic}/gu, '').toLowerCase()

/** Each word typed, to look for. */
export const wordsIn = (typed: string): string[] => plain(typed).split(/\s+/).filter(Boolean)

/** Everything somebody can be found by, to look in: made once, as the list is, and not for each letter typed. */
export const lookedInFor = ({ name, roles, skills }: Findable): string => plain([name ?? '', ...roles, ...skills].join('\n'))

/** Whether every word is somewhere in it, whole or in part. */
export const isFound = (lookedIn: string, words: readonly string[]): boolean => words.every((word) => lookedIn.includes(word))

/** Which of their skills somebody was found by, to say why they are there. */
export const skillsFound = ({ skills }: Findable, words: readonly string[]): string[] =>
  words.length === 0 ? [] : skills.filter((skill) => words.some((word) => plain(skill).includes(word)))
