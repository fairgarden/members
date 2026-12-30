import { headers } from 'next/headers'
import { notFound } from 'next/navigation'
import { after } from 'next/server'
import { endHoldsAfter } from './holds.ts'
import { policies, receivingAt } from './policy-deliveries.ts'
import { tellAfter } from './signals.ts'
import { resolveSite, type Site } from './site.ts'

/**
 * The site a page or server action is for, from its tenant segment and the
 * request; not found for a segment the rewrites did not write. Once they have
 * their page, whether this deployment has the policy in force is looked into,
 * whoever's hold is over is what they were before, and the other services are
 * told what they have yet to be told: see `policy-deliveries.ts`, `holds.ts`
 * and `signals.ts`. Apart from `site.ts` so the CLI, which loads
 * that natively, never loads Next.
 */
export const siteOf = async (segment: unknown): Promise<Site> => {
  const site = resolveSite(segment, await headers()) ?? notFound()
  after(() => policies.look(receivingAt(site)).catch((error: unknown) => console.error('[members] whether the policy is the one in force could not be looked into', error)))
  after(() => endHoldsAfter(site.tenant).then(() => tellAfter(site)))
  return site
}

/** Once another service has the answer to what it told this one, whoever that is about is told of to the services they are signed in to: see `signals.ts`. */
export const tellOnceAnswered = (request: Request, segment: unknown): void => {
  const site = resolveSite(segment, request.headers)
  if (site) after(() => tellAfter(site))
}
