import { findAdvisor, takeUpAdvising } from './advisors.ts'
import type { Member } from './members.ts'
import { takePlace } from './organization.ts'
import type { Session } from './session.ts'

/**
 * Whatever is waiting for somebody by the address they have proven is theirs:
 * their place on the list of members, or as an advisor. Looked for when they
 * sign in, and whenever somebody signed in is no member yet: the list may have
 * been opened, or put right, since they were last here.
 */
export const arrive = async (session: Session, { isMember = false } = {}): Promise<Member | undefined> => {
  const { tenant } = session
  const placed = await takePlace(tenant, session)
  if (placed) return placed
  if (!isMember && !(await findAdvisor(tenant, session.sub))) await takeUpAdvising(tenant, session)
  return undefined
}
