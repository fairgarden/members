import { LONGEST } from './member-list.ts'
import { isClear } from './names.ts'

/** Roles as somebody writes them down for a member. Free of anything that only runs on the server: the form is a browser's too. */

/** More roles than anybody has: nobody is given another beyond these. A list that the organization was set up with can have more. */
export const MOST_ROLES = 12
export const LONGEST_ROLE = LONGEST

/** Roles as they are kept: each once, where one written in capitals and not is one. */
export const rolesFrom = (roles: readonly string[]): string[] => {
  const all = roles.map((role) => role.normalize('NFC').replace(/\s+/g, ' ').trim()).filter(Boolean)
  return all.filter((role, at) => all.findIndex((one) => one.toLowerCase() === role.toLowerCase()) === at)
}

/** The roles somebody wrote in one box, with a comma between two. */
export const rolesWritten = (value: string): string[] => rolesFrom(value.split(/[,;/،、，；]/))

export type RolesWrong = 'too-many' | 'too-long' | 'unclear'

/** What keeps some roles from being given: `written` are those that nobody has here, and no document names. */
export const rolesWrong = (all: readonly string[], written: readonly string[], had: readonly string[]): RolesWrong | undefined =>
  written.some((role) => role.length > LONGEST_ROLE) ? 'too-long' : written.some((role) => !isClear(role)) ? 'unclear' : all.length > Math.max(MOST_ROLES, had.length) ? 'too-many' : undefined
