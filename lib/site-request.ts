import { headers } from 'next/headers'
import { notFound } from 'next/navigation'
import { after } from 'next/server'
import { policies, receivingAt } from './policy-deliveries.ts'
import { tellAfter } from './signals.ts'
import { resolveSite, type Site } from './site.ts'

/**
 * The site a page or server action is for, from its tenant segment and the
 * request; not found for a segment the rewrites did not write. Once they have
 * their page, whether this deployment has the policy in force is looked into,
 * and procedure is told what it has yet to be told: see `policy-deliveries.ts`
 * and `signals.ts`. Apart from `site.ts` so the CLI, which loads
 * that natively, never loads Next.
 */
export const siteOf = async (segment: unknown): Promise<Site> => {
  const site = resolveSite(segment, await headers()) ?? notFound()
  after(() => policies.look(receivingAt(site)).catch((error: unknown) => console.error('[members] whether the policy is the one in force could not be looked into', error)))
  after(() => tellAfter(site))
  return site
}
