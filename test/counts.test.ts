import { describe, expect, it } from 'vitest'
import { saysOfFew } from '@fairgarden/members/lib/counts'
import { workedOut } from './helpers/worked-out'

/** What several counts come down to, once somebody adds them up and takes them away. */

/** Counts of people by one letter each, who said what they always do, unless there is a number behind it: `x`, `x2`. */
const of = (...counts: string[]) => counts.map((count) => new Map(count.split(' ').map((one) => [one[0], one.slice(1)] as const)))

describe('several counts', () => {
  it.each<[string, string[], boolean]>([
    ['say nothing of few by themselves', ['x a b'], false],
    ['nor do two of other people', ['x a b', 'c d e'], false],
    ['say it of whoever is in one of two alone', ['x a b c', 'a b c'], true],
    ['of two people that way', ['x y a b c', 'a b c'], true],
    ['and not of three', ['x y z a b c', 'a b c'], false],
    ['say it of whoever is in two of three, twice over', ['x a b', 'x c d', 'a b c d'], true],
    ['with more people in each', ['x a b c d', 'x e f g h', 'a b c d e f g h'], true],
    ['and of two whom nobody would think of: b and e, of four counts', ['a b c x', 'a d e x', 'b d f x', 'c e f x'], true],
    ['where one of them said something else by the next', ['x a b c', 'x2 a b c'], true],
    ['where three did, and not where they are all of them', ['x a b c', 'x2 a2 b2 c'], false],
    ['where three did, whose change is in two others too', ['x a b c', 'x2 a2 b2 c', 'a b d e f', 'a2 b2 d e f'], true],
    ['the same count again says nothing more', ['x a b', 'x a b'], false],
    ['nor does one that is two others together', ['a b c', 'd e f', 'a b c d e f'], false],
  ])('%s', (_, counts, is) => {
    expect(workedOut(of(...counts)) !== undefined).toBe(is)
    expect(saysOfFew(of(...counts))).toBe(is)
  })

  it('come down to few just where another way of finding out says so', () => {
    let seed = 20261229
    const random = () => (seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648
    const found = { few: 0, many: 0 }
    for (let round = 0; round < 400; round += 1) {
      const [people, maps, change] = [4 + Math.floor(random() * 6), 2 + Math.floor(random() * 4), random() * 0.3]
      const said = Array.from({ length: people }, () => 0)
      const counts = Array.from({ length: maps }, () => {
        for (let one = 0; one < people; one += 1) if (random() < change) said[one] = Math.floor(random() * 3)
        const share = 0.4 + random() * 0.6
        return new Map(said.flatMap((what, one) => (random() < share ? [[`p${one}`, String(what)] as const] : [])))
      }).filter((count) => count.size >= 3)
      const is = workedOut(counts) !== undefined
      expect(saysOfFew(counts), JSON.stringify(counts.map((count) => [...count]))).toBe(is)
      found[is ? 'few' : 'many'] += 1
    }
    // Both came up, and often.
    expect(Math.min(found.few, found.many)).toBeGreaterThan(50)
  })

  it('of a whole organization are gone through while somebody waits', () => {
    const people = Array.from({ length: 200 }, (_, nth) => `p${nth}`)
    const counts = Array.from({ length: 30 }, (_, map) => new Map(people.filter((_, nth) => (nth * 7 + map * nth * nth + map) % 5 < 3).map((one) => [one, ''] as const)))
    const from = performance.now()
    saysOfFew(counts)
    expect(performance.now() - from).toBeLessThan(2_000)
  })
})
