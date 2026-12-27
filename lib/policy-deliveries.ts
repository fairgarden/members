import { deliveredPolicies as delivered, receivePolicy } from '@fairgarden/policy/delivery'
import { drizzleDeliveries } from '@fairgarden/policy/drizzle'
import { env, mountedApps, PROCEDURE_PACKAGE, publicUrl, trimSlash } from './config.ts'
import { db } from './db.ts'
import { deliveredPolicies } from './schema.ts'
import { appUrl, resolveSite, type Site } from './site.ts'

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

/** Whose decisions this service asks: what the organization's documents say of membership, and who may change what it goes by from here. */
const ASKS = ['org/fairgarden/membership', 'org/fairgarden/procedure/policies/administering']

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

const store = drizzleDeliveries(db, deliveredPolicies)

export const policies = delivered({ store })

/** When the documents that are in force now were adopted, as far as this service was told: undefined where it never was. */
export const adoptedLast = async (tenant: string): Promise<Date | undefined> => (await store.last(tenant))?.adoptedAt

/** `POST /api/v1alpha1/policydeliveries`: procedure saying which version is in force. */
export const takeDelivery = async (request: Request, segment: unknown): Promise<Response> => {
  const site = resolveSite(segment, request.headers)
  if (!site) return new Response('Not found', { status: 404 })
  return receivePolicy(request, { ...receivingAt(site), only: ASKS, store })
}
