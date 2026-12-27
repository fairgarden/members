import { AsyncLocalStorage } from 'node:async_hooks'
import { subscribe } from 'node:diagnostics_channel'
import type { IncomingMessage } from 'node:http'

/**
 * The day that a test is on. Dues and hours turn on the month and the year,
 * and a test that goes by today's is another one each day it runs: those are
 * on a day of their own, and once more on each of the days that a year turns
 * on. The clock runs on from there. The servers and the databases in them go
 * by it too, as whoever starts them loads this file in them: see
 * `playwright.config.ts`.
 */

export interface Moment {
  at: string
  /** Where the clock on the wall is. */
  zone: string
}

export const ORDINARY = 'May 19'
export const MOMENTS: Record<string, Moment> = {
  [ORDINARY]: { at: '2027-05-19T15:00:00Z', zone: 'UTC' },
  'January 5': { at: '2027-01-05T15:00:00Z', zone: 'UTC' },
  'October 31': { at: '2027-10-31T15:00:00Z', zone: 'UTC' },
  // Where it is already January 1 by the service's own clock.
  'late on December 31 in America': { at: '2028-01-01T06:30:00Z', zone: 'America/Los_Angeles' },
}

/** What a process is told of it: how many milliseconds ahead of its own clock it is. */
export const SHIFT = 'TEST_CLOCK_SHIFT'

/** What a request says of itself, to be answered as it would have been so many milliseconds from now, or before: a page that is opened as a year ends, and sent back in the next. */
export const AS_OF = 'x-test-as-of'

/** Set the clock ahead, once. It stands by itself: a browser is given it as it is. */
export const setAhead = (by: number, more: () => number = () => 0): void => {
  const mark = Symbol.for('test clock')
  const holder = globalThis as unknown as Record<symbol, unknown>
  if (!by || holder[mark]) return
  holder[mark] = true
  const Real = Date
  const now = () => Real.now() + by + more()
  globalThis.Date = new Proxy(Real, {
    construct: (target, args, as) => Reflect.construct(target, args.length === 0 ? [now()] : args, as === globalThis.Date ? target : as),
    apply: () => new Real(now()).toString(),
    get: (target, key) => (key === 'now' ? now : Reflect.get(target, key)),
  })
}

const asOf = new AsyncLocalStorage<number>()
if (process.env[SHIFT]) {
  subscribe('http.server.request.start', (message) => asOf.enterWith(Number((message as { request: IncomingMessage }).request.headers[AS_OF] ?? 0)))
  setAhead(Number(process.env[SHIFT]), () => asOf.getStore() ?? 0)
}
