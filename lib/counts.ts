/**
 * What several counts say together. Each is of some people, and one of those
 * can say another thing by the next count. Whoever has them all can add some
 * up and take others away, as often as they like: of {x, a, b} and {x, c, d},
 * less {a, b, c, d}, what x said is left, twice over.
 */

/** How many people a count has to be of, before anything is told of it. */
export const FEWEST = 3

/** Whom a count is of, each with what they said, by some mark of that: the same for the same thing, and another for any other. */
export type Counted = ReadonlyMap<string, string>

type Row = bigint[]
const [NONE, ONE] = [BigInt(0), BigInt(1)]

/**
 * Take each row's first number that isn't zero out of every other, so that it
 * is the only one in its column. In whole numbers, and exactly: each division
 * comes out even (that is Bareiss's way of doing it). What is left are as many
 * rows as don't come down to others, and the column that each begins at.
 */
const reduced = (from: readonly Row[]): { rows: Row[]; begins: number[] } => {
  const rows = [...from]
  const begins: number[] = []
  let last = ONE
  for (let column = 0; column < (rows[0]?.length ?? 0) && begins.length < rows.length; column += 1) {
    const at = begins.length
    const found = rows.findIndex((row, nth) => nth >= at && row[column] !== NONE)
    if (found < 0) continue
    ;[rows[at], rows[found]] = [rows[found], rows[at]]
    const [own, by] = [rows[at], rows[at][column]]
    for (let nth = 0; nth < rows.length; nth += 1) {
      if (nth === at) continue
      const [row, times] = [rows[nth], rows[nth][column]]
      rows[nth] = row.map((value, where) => (value === NONE && (times === NONE || own[where] === NONE) ? NONE : (by * value - times * own[where]) / last))
    }
    last = by
    begins.push(column)
  }
  return { rows: rows.slice(0, begins.length), begins }
}

/** The same counts with at most `FEWEST` of the people who are in the same ones, having said as much each time: whatever comes down to what one of those said is of all of them, and so of as many as it takes. */
const withoutMoreOfTheSame = (counts: readonly Counted[]): Counted[] => {
  const people = [...new Set(counts.flatMap((count) => [...count.keys()]))]
  const among = (person: string) => {
    const said: string[] = []
    return JSON.stringify(counts.map((count) => {
      const what = count.get(person)
      return what === undefined ? -1 : said.includes(what) ? said.indexOf(what) : said.push(what) - 1
    }))
  }
  const enough = new Set([...Map.groupBy(people, among).values()].flatMap((same) => same.slice(0, FEWEST)))
  return counts.map((count) => new Map([...count].filter(([person]) => enough.has(person))))
}

/**
 * Whether some counts, added up and taken away in any way there is, come down
 * to what one or two people said and nobody else: fewer than `FEWEST`.
 *
 * The counts are the rows of a matrix. A person has a column for each thing
 * they said that was counted, with a 1 where it is in that count. What can be
 * worked out by adding and taking away is what the rows come down to: every
 * sum of them, each times any number. One of those is of two people alone when
 * it is zero in every column but theirs, and not in all of theirs. Then, with
 * their columns taken out, some of the rows come down to nothing that did not
 * before: there are fewer that say something of their own, which is the
 * matrix's rank. And the other way around: where the rank is lower without
 * those columns, some sum of the rows is zero without them and wasn't with
 * them. So this looks at every two people, and at nothing else: that is the
 * whole rule, whichever counts it takes and however many.
 *
 * The rows are reduced once. Taking out two people's columns can only be felt
 * by the rows that begin in one of those, for each other keeps the 1 that no
 * other row has. So for each two it is only those few that are looked at. Of
 * 60 people in 20 counts it takes about ten milliseconds, and of 200 in 100
 * about half a second.
 */
export const saysOfFew = (all: readonly Counted[]): boolean => {
  const counts = withoutMoreOfTheSame(all)
  const columns = new Map<string, number>()
  const whose: string[] = []
  for (const count of counts) {
    for (const [person, said] of count) {
      const key = JSON.stringify([person, said])
      if (columns.has(key)) continue
      columns.set(key, whose.length)
      whose.push(person)
    }
  }
  const matrix = counts.map((count) => {
    const row: Row = new Array<bigint>(whose.length).fill(NONE)
    for (const [person, said] of count) row[columns.get(JSON.stringify([person, said]))!] = ONE
    return row
  })
  const { rows, begins } = reduced(matrix)
  const isBegun = new Set(begins)
  const others = whose.flatMap((_, column) => (isBegun.has(column) ? [] : [column]))
  const people = [...new Set(whose)]
  const theirs = Map.groupBy(rows.keys(), (nth) => whose[begins[nth]])

  /** Whether some of these rows come down to nothing in the columns of anybody but these. */
  const comeToNothing = (some: readonly Row[], one: string, other: string): boolean => {
    const [first, ...rest] = some
    if (!first) return false
    const at = others.find((column) => first[column] !== NONE && whose[column] !== one && whose[column] !== other)
    if (at === undefined) return true
    return comeToNothing(rest.map((row) => (row[at] === NONE ? row : row.map((value, where) => value * first[at] - first[where] * row[at]))), one, other)
  }
  return people.some((one, nth) => people.slice(nth).some((other) => comeToNothing([one, ...(other === one ? [] : [other])].flatMap((person) => (theirs.get(person) ?? []).map((row) => rows[row])), one, other)))
}
