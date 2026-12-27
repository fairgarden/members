/**
 * One or two letters for somebody's name: the first of the first word and of
 * the last, in a script that has capitals. In any other one is enough, and
 * two would be read together, as something else.
 */
export const initialsOf = (name: string, locale: string): string => {
  const letters = new Intl.Segmenter(locale, { granularity: 'grapheme' })
  const firsts = name
    .split(/\s+/)
    .map((word) => [...letters.segment(word)].map(({ segment }) => segment).find((letter) => /[\p{L}\p{N}]/u.test(letter)))
    .filter((letter) => letter !== undefined)
  const [first, last] = [firsts[0], firsts.length > 1 ? firsts[firsts.length - 1] : undefined]
  if (first === undefined) return ''
  const hasCapitals = (letter: string) => letter.toLowerCase() !== letter.toUpperCase()
  return (last !== undefined && hasCapitals(first) && hasCapitals(last) ? first + last : first).toLocaleUpperCase(locale)
}
