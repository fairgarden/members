/**
 * Reading a list of members as people have one: pasted from a spreadsheet, or
 * typed with a person on each line. Free of imports, so the page can read it
 * as it is typed.
 */

export interface Person {
  name: string
  /** Lowercase. */
  email: string | null
  /** What they are, as the organization calls it. */
  roles: string[]
  since: Date | null
}

const EMAIL = /[^\s<>,;:"()]+@[^\s<>,;:"()]+\.[^\s<>,;:"()]+/
/** The same as the id service takes. */
export const emailIn = (value: string): string | null => EMAIL.exec(value)?.[0].toLowerCase() ?? null

const MOST_ROLES = 20
/** How long anything said of somebody may be. */
export const LONGEST = 120
/** How long a list may be to paste. */
export const LONGEST_LIST = 400_000
export const rolesIn = (value: string): string[] => [...new Set(value.split(/[,;/،、，；]/).map((role) => role.trim().slice(0, LONGEST)).filter(Boolean))].slice(0, MOST_ROLES)

/** `2019-04-12`, or `4/12/2019`: the month first, unless that is no month. */
export const dayIn = (value: string): Date | null => {
  const text = value.trim()
  const parts = /^(\d{4})-(\d{1,2})-(\d{1,2})$/.exec(text)?.slice(1).map(Number) ?? undefined
  const slashed = /^(\d{1,2})[/.](\d{1,2})[/.](\d{4})$/.exec(text)?.slice(1).map(Number)
  const [year, month, day] = parts ?? (slashed ? (slashed[0] > 12 ? [slashed[2], slashed[1], slashed[0]] : [slashed[2], slashed[0], slashed[1]]) : [])
  if (!year || !month || !day) return null
  // Noon, so it is that day wherever it is read.
  const date = new Date(Date.UTC(year, month - 1, day, 12))
  return date.getUTCMonth() === month - 1 && date.getUTCDate() === day && year > 1800 && date.getTime() <= Date.now() + 86_400_000 ? date : null
}

/** The cells of a line: between tabs, as from a spreadsheet, or else between commas or semicolons, any of them in quotes. */
const cellsOf = (line: string): string[] => {
  if (line.includes('\t')) return line.split('\t').map((cell) => cell.replace(/^"(.*)"$/, '$1').replaceAll('""', '"').trim())
  const cell = line.includes(';') && !line.includes(',') ? /\s*(?:"((?:[^"]|"")*)"\s*|([^;]*))(;|$)/y : /\s*(?:"((?:[^"]|"")*)"\s*|([^,]*))(,|$)/y
  const cells: string[] = []
  for (let found = cell.exec(line); found; found = found[3] ? cell.exec(line) : null) cells.push((found[1]?.replaceAll('""', '"') ?? found[2]).trim())
  // Quotes that close nowhere: as it stands.
  return cell.lastIndex > 0 || cells.length > 0 ? cells : [line.trim()]
}

type Column = 'name' | 'first' | 'last' | 'email' | 'roles' | 'since'
const HEADINGS: Record<Column, RegExp> = {
  first: /^(first|given) ?name$/i,
  last: /^(last|family) ?name$|^surname$/i,
  name: /^(full |member )?names?$|^members?$/i,
  email: /^e-?mail( address)?$/i,
  roles: /^(roles?|title|positions?|offices?)$/i,
  since: /^(since|joined|date joined|join date|member since|start(ed)?)$/i,
}

/** What each column holds, where the first line says so. */
const columnsIn = (cells: readonly string[]): (Column | undefined)[] | undefined => {
  const columns = cells.map((cell) => (Object.keys(HEADINGS) as Column[]).find((column) => HEADINGS[column].test(cell.trim())))
  return columns.some((column) => column === 'name' || column === 'first') ? columns : undefined
}

/**
 * Everybody in a pasted list. Where the first line names the columns, each
 * cell is what its column says. Otherwise what comes before an address is a
 * name, and what comes after it is what they are, with a date for when they
 * joined.
 */
export const peopleIn = (text: string): Person[] => {
  const lines = text.split(/\r?\n/).filter((line) => line.trim() !== '')
  if (lines.length === 0) return []
  const columns = columnsIn(cellsOf(lines[0]))
  const people = lines.slice(columns ? 1 : 0).map((line): Person => {
    const cells = cellsOf(line.replace(/^\s*(?:[-*•]|\d+[.)])\s+/, ''))
    if (columns) {
      const under = (column: Column) => cells.filter((_, index) => columns[index] === column).join(' ').trim()
      return { name: under('name') || `${under('first')} ${under('last')}`.trim(), email: emailIn(under('email')), roles: rolesIn(under('roles')), since: dayIn(under('since')) }
    }
    const at = cells.findIndex((cell) => EMAIL.test(cell))
    const before = at < 0 ? cells.slice(0, 1) : cells.slice(0, at)
    // “Ana Ruiz <ana@example.org>”, in one.
    const beside = at < 0 ? '' : cells[at].replace(EMAIL, '').replace(/[<>():"]/g, '').trim()
    const after = cells.slice(at < 0 ? 1 : at + 1)
    return {
      name: [...before, beside].filter(Boolean).join(' '),
      email: at < 0 ? null : emailIn(cells[at]),
      roles: rolesIn(after.filter((cell) => !dayIn(cell)).join(',')),
      since: after.map(dayIn).find((day) => day !== null) ?? null,
    }
  })
  return people.map((person) => ({ ...person, name: (person.name || person.email || '').replace(/\s+/g, ' ').slice(0, LONGEST) })).filter(({ name }) => name !== '')
}
