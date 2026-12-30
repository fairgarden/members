import { createHash } from 'node:crypto'
import { and, desc, eq, isNotNull, lt, sql } from 'drizzle-orm'
import type { PolicySource } from '@fairgarden/policy'
import { deliveredPolicies as delivered, receivePolicy, type DeliveryStore } from '@fairgarden/policy/delivery'
import { drizzleDeliveries } from '@fairgarden/policy/drizzle'
import { env, mountedApps, PROCEDURE_PACKAGE, publicUrl, trimSlash } from './config.ts'
import { db, type Executor } from './db.ts'
import { deliveredPolicies, keptDocuments, meetingResults } from './schema.ts'
import { appUrl, resolveSite, type Site } from './site.ts'
import { PACKAGES } from './standards.ts'

/**
 * The organization's policy as its documents have it now, not only as they
 * were when this service was deployed. Procedure, where they are drafted and
 * adopted, says when there is another version, in a request signed with its
 * own keys. This service sends back what it was deployed with, is given that
 * with the documents in force put into it, and keeps it: what it needs to
 * decide, and the whole of it to show. So it decides by itself, whether or
 * not procedure can be reached then. The contract is `@fairgarden/policy`'s:
 * see its `delivery.ts`. `policy.ts` decides by it.
 */

/**
 * Procedure's URL for a site. `FG_MEMBERS_PROCEDURE_URL` says, with
 * `{tenant}` standing for the tenant's hostname where each has its own; or it
 * is mounted beside this one in a monolith, where it is as it works that out
 * itself. Undefined where there is none, and nothing is ever delivered.
 */
export const procedureUrl = (site: Site): string | undefined => {
  const configured = env('FG_MEMBERS_PROCEDURE_URL')
  if (configured) return trimSlash(configured.replaceAll('{tenant}', site.tenant))
  const procedure = mountedApps()[PROCEDURE_PACKAGE]
  if (!procedure) return undefined
  return site.single ? `${trimSlash(env('FG_PROCEDURE_URL') ?? publicUrl())}${procedure.mount}` : appUrl(site, procedure.mount, procedure.tenant === true)
}

export const receivingAt = (site: Site) => ({ tenant: site.tenant, audience: site.url, issuer: procedureUrl(site) })

/** What a delivery is kept under: what it was built on, and what was asked for of it. */
const ASKED = `#${createHash('sha256').update(JSON.stringify([...PACKAGES].sort())).digest('base64url').slice(0, 16)}`

/**
 * What decides in a delivered policy has only what this service asked for as
 * it came. Another release can ask more, and be deployed with the same policy
 * as the one before it: nothing would be fetched again, and what it asks
 * besides would go unanswered for as long as the documents stay as they are.
 * So a delivery is kept by what was asked for, too. Until there is one for
 * this release, what an older one was given decides by the whole of it, which
 * leaves nothing out.
 */
const keptByWhatIsAsked = (kept: DeliveryStore): DeliveryStore => ({
  peek: (tenant, base) => kept.peek(tenant, base + ASKED),
  find: async (tenant, base) => {
    const found = (await kept.find(tenant, base + ASKED)) ?? (await kept.find(tenant, base))
    return found && { ...found, minified: found.minified && (found.base.endsWith(ASKED) ? found.minified : found.whole) }
  },
  last: (tenant) => kept.last(tenant),
  keep: (given) => kept.keep({ ...given, base: given.base + ASKED }),
})

const store = keptByWhatIsAsked(drizzleDeliveries(db, deliveredPolicies))

export const policies = delivered({ store })

/** A version of the organization's documents, and the whole of it, to be read only where that is not kept yet. */
export interface Documents {
  revision: string
  whole: () => Promise<Uint8Array | undefined>
}

const isAsked = (tenant: string, revision: string) => and(eq(keptDocuments.tenant, tenant), eq(keptDocuments.revision, revision))

/**
 * Keep the documents that something is about to be held against, for it to be
 * held against the same ones again as it is put right. Nothing else here does
 * that: what is delivered next takes the place of what was delivered, and the
 * site can be deployed with others. Before it is written down that anything
 * was: see `forgetDocuments`.
 */
export const keepDocuments = async (tenant: string, { revision, whole }: Documents): Promise<void> => {
  const database = await db()
  const now = { askedAt: sql`now()` }
  const known = await database.update(keptDocuments).set(now).where(isAsked(tenant, revision)).returning({ revision: keptDocuments.revision })
  if (known.length > 0) return
  const all = await whole().catch((error: unknown) => console.error('[members] the documents that a decision goes by could not be kept', error))
  if (all) await database.insert(keptDocuments).values({ tenant, revision, whole: all }).onConflictDoUpdate({ target: [keptDocuments.tenant, keptDocuments.revision], set: now })
}

/** Forget the documents that nothing goes by any more that can still be put right: what was done is for good once the minutes are approved, or after a year, and what was not done is put right within two, or by whatever is in force. A day is left for what is only just being told. */
export const forgetDocuments = async (database: Executor): Promise<void> => {
  const { tenant, documents, done, toldAt } = meetingResults
  const isGoneBy = sql`exists (select 1 from ${meetingResults} where ${and(eq(tenant, keptDocuments.tenant), eq(documents, keptDocuments.revision), sql`${done} ->> 'is' is distinct from 'for-good'`, sql`${toldAt} > now() - interval '2 years'`)})`
  await database.delete(keptDocuments).where(and(lt(keptDocuments.askedAt, sql`now() - interval '1 day'`), sql`not ${isGoneBy}`))
}

/** A version of the documents that isn't in force any more, or is only for another deployment: undefined where it isn't here. */
export const olderSource = async (tenant: string, revision: string): Promise<PolicySource | undefined> => {
  const database = await db()
  const [asked] = await database.select({ whole: keptDocuments.whole }).from(keptDocuments).where(isAsked(tenant, revision))
  if (asked) return { engine: 'bundle', source: asked.whole, allowUnsigned: true }
  const { base, minified, whole } = deliveredPolicies
  const [found] = await database.select({ base, minified, whole }).from(deliveredPolicies).where(and(eq(deliveredPolicies.tenant, tenant), eq(deliveredPolicies.revision, revision), isNotNull(whole))).orderBy(desc(deliveredPolicies.receivedAt)).limit(1)
  const all = found?.whole
  // As above: what decides has only what the release it came to had asked for.
  return all ? { engine: 'bundle', source: (found.base.endsWith(ASKED) && found.minified) || all, whole: () => all, allowUnsigned: true } : undefined
}

/** When the documents that are in force now were adopted, as far as this service was told: undefined where it never was. */
export const adoptedLast = async (tenant: string): Promise<Date | undefined> => (await store.last(tenant))?.adoptedAt

/** The version that this site was given last, for whichever deployment. Undefined where none ever came, or none decides here: where its environment has it run another policy, or nobody delivers any. */
export const deliveredLast = async (site: Site): Promise<string | undefined> => (env('FG_POLICY_BUNDLE') || env('FG_POLICY_OPA_URL') || !procedureUrl(site) ? undefined : (await store.last(site.tenant))?.revision)

/** `POST /api/v1alpha1/policydeliveries`: procedure saying which version is in force. */
export const takeDelivery = async (request: Request, segment: unknown): Promise<Response> => {
  const site = resolveSite(segment, request.headers)
  if (!site) return new Response('Not found', { status: 404 })
  return receivePolicy(request, { ...receivingAt(site), only: PACKAGES, store })
}
