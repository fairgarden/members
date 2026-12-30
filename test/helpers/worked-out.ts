/**
 * What somebody can work out who was told several counts, by another way than
 * the service has: every sum of them that is zero for all but two people, and
 * whether it is then zero for those as well.
 */

/** Whom a count was of, each with what they had said by then. */
export type Told = ReadonlyMap<string, string>

/** A fraction, in lowest terms. */
type Fraction = readonly [bigint, bigint]
const [NONE, ONE]: Fraction[] = [[BigInt(0), BigInt(1)], [BigInt(1), BigInt(1)]]
const common = (one: bigint, other: bigint): bigint => (other === NONE[0] ? one : common(other, one % other))
const lowest = (over: bigint, under: bigint): Fraction => {
  const by = common(over, under) * (under < NONE[0] ? BigInt(-1) : BigInt(1)) * (common(over, under) < NONE[0] ? BigInt(-1) : BigInt(1))
  return [over / by, under / by]
}
const times = (one: Fraction, other: Fraction) => lowest(one[0] * other[0], one[1] * other[1])
const less = (one: Fraction, other: Fraction) => lowest(one[0] * other[1] - other[0] * one[1], one[1] * other[1])
const isNone = (one: Fraction) => one[0] === NONE[0]

/** Every way to add these rows up that comes to zero in each column: what is left of the rows' own numbers, once each is zero. */
const comingToZero = (rows: readonly (readonly Fraction[])[]): Fraction[][] => {
  const left = rows.map((row, nth) => ({ row: [...row], of: rows.map((_, other) => (other === nth ? ONE : NONE)) }))
  for (let column = 0; column < (rows[0]?.length ?? 0); column += 1) {
    const at = left.findIndex(({ row }) => !isNone(row[column]))
    if (at < 0) continue
    const [taken] = left.splice(at, 1)
    for (const one of left) {
      if (isNone(one.row[column])) continue
      const share = times(one.row[column], [taken.row[column][1], taken.row[column][0]])
      one.row = one.row.map((value, where) => less(value, times(share, taken.row[where])))
      one.of = one.of.map((value, where) => less(value, times(share, taken.of[where])))
    }
  }
  return left.map(({ of }) => of)
}

/** One or two people whom some sum of these counts is of, and of nobody else. Undefined where there are none. */
export const workedOut = (told: readonly Told[]): string[] | undefined => {
  const columns = [...new Map(told.flatMap((one) => [...one].map(([person, said]) => [`${person} ${said}`, { person, said }] as const))).values()]
  const people = [...new Set(columns.map(({ person }) => person))]
  const numbers = (of: typeof columns) => told.map((one) => of.map(({ person, said }) => (one.get(person) === said ? ONE : NONE)))
  for (const [nth, one] of people.entries()) {
    for (const other of people.slice(nth)) {
      const [theirs, rest] = [columns.filter(({ person }) => person === one || person === other), columns.filter(({ person }) => person !== one && person !== other)]
      const mine = numbers(theirs)
      for (const sum of comingToZero(numbers(rest))) {
        const comes = theirs.map((_, column) => mine.reduce((all, row, at) => less(all, times([BigInt(-1), BigInt(1)], times(sum[at], row[column]))), NONE))
        if (comes.some((value) => !isNone(value))) return [...new Set([one, other])]
      }
    }
  }
  return undefined
}
