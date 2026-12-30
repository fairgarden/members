import { after } from 'next/server'
import { and, eq, lte } from 'drizzle-orm'
import { isPreview } from './config.ts'
import { db } from './db.ts'
import { sendAfter, sendEmails } from './emails.ts'
import { endHolds, endHoldsAfter, whereHoldsAreOver } from './holds.ts'
import { withoutValues } from './log.ts'
import { now } from './outbox.ts'
import { emails, signals } from './schema.ts'
import { tellAfter, tellServices } from './signals.ts'
import { resolveSite, siteToDo, type Site } from './site.ts'

/** The other services are told what they have yet to be, and emails go: see `outbox.ts`. It never throws. */
export const tellAndSend = async (site: Site): Promise<void> => {
  await Promise.all([tellAfter(site), sendAfter(site)])
}

/** The same once whoever came by has their answer; and before it, whoever's hold is over is what they were before, which they are told of as well. */
export const afterwards = (site: Site): void => {
  after(() => endHoldsAfter(site.tenant).then(() => tellAndSend(site)))
}

/** Each by itself: that one can't be told keeps nothing from the others. */
const each = (what: () => Promise<void>) => what().catch((error: unknown) => console.error('[members] what was due could not be done', withoutValues(error)))

/** The same on every site there is, as far as anything is due there. */
export const doAllThatIsDue = async (at: Site | undefined): Promise<void> => {
  const sitesOf = (tenants: readonly string[]) => tenants.flatMap((tenant) => siteToDo(at, tenant) ?? [])
  await each(async () => {
    for (const { tenant } of sitesOf(await whereHoldsAreOver())) await each(() => endHolds(tenant))
  })
  const database = await db()
  const waiting = await Promise.all([
    database.selectDistinct({ tenant: emails.tenant }).from(emails).where(and(eq(emails.preview, isPreview()), lte(emails.nextAt, now))),
    database.selectDistinct({ tenant: signals.tenant }).from(signals).where(lte(signals.nextAt, now)),
  ])
  const [toWrite, toTell] = waiting.map((rows) => sitesOf(rows.map(({ tenant }) => tenant)))
  for (const site of toTell) await each(() => tellServices(site))
  for (const site of toWrite) await each(() => sendEmails(site))
}

/**
 * `/api/webhooks/due`: that, for a schedule to call now and then, so that
 * nothing waits for somebody to come by. Who asks is nothing to it: it is told
 * nothing, and nothing is done sooner than its time.
 */
export const doWhatIsDue = (request: Request, segment: unknown): Response => {
  const at = resolveSite(segment, request.headers)
  after(() => each(() => doAllThatIsDue(at)))
  return new Response(null, { status: 202 })
}
