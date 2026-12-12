import { randomBytes } from 'node:crypto'
import { and, desc, eq, gt, isNull, sql } from 'drizzle-orm'
import { db } from './db.ts'
import type { AdmittedStatus } from './policy.ts'
import { members, referrals } from './schema.ts'

export type Member = typeof members.$inferSelect
export type Referral = typeof referrals.$inferSelect

/** What to call a member on their own pages: as they asked to be, or by what they shared. */
export const nameOf = ({ nickname, name, email }: Member): string | null => nickname ?? name ?? email

/*
 * Every member and referral belongs to one tenant — the site they joined —
 * and every function here takes the tenant whose rows it may touch. The
 * same `sub` on two sites is two people, since each site has its own id
 * service, and their memberships never meet.
 */

/**
 * On sign-in: refresh what the id service told us about a member. Signing in
 * does not make anyone one; joining does, when the policy admits them. The
 * last email address they shared stays until they share another.
 */
export const refreshMember = async (
  tenant: string,
  sub: string,
  { email, name }: { email?: string | null; name: string | null }
): Promise<Member | undefined> => {
  const database = await db()
  const [member] = await database
    .update(members)
    .set({ ...(email ? { email } : {}), name, updatedAt: sql`now()` })
    .where(and(eq(members.tenant, tenant), eq(members.sub, sub)))
    .returning()
  return member
}

export class ReferralUnavailableError extends Error {
  constructor() {
    super('That referral link has been used, or has expired.')
    this.name = 'ReferralUnavailableError'
  }
}

/** Someone joined while this was deciding: whatever made them a member stands. */
class AlreadyMember extends Error {}

/**
 * Make someone a member, as the policy admitted them, using up the referral
 * they joined with. Joining again — from a second tab, say — changes nothing,
 * and uses up no referral.
 */
export const admitMember = async (
  tenant: string,
  applicant: {
  sub: string
  email?: string | null
  name: string | null
  status: AdmittedStatus
  referral?: string
}
): Promise<Member> => {
  const database = await db()
  try {
    return await database.transaction(async (tx) => {
      let referredBy: string | null = null
      if (applicant.referral) {
        const [used] = await tx
          .update(referrals)
          .set({ usedBy: applicant.sub, usedAt: sql`now()` })
          .where(
            and(
              eq(referrals.tenant, tenant),
              eq(referrals.id, applicant.referral),
              isNull(referrals.usedBy),
              gt(referrals.expiresAt, sql`now()`)
            )
          )
          .returning()
        if (!used) throw new ReferralUnavailableError()
        referredBy = used.referrer
      }
      const [member] = await tx
        .insert(members)
        .values({
          tenant,
          sub: applicant.sub,
          email: applicant.email,
          name: applicant.name,
          status: applicant.status,
          referredBy,
        })
        .onConflictDoNothing()
        .returning()
      // Undoes claiming the referral.
      if (!member) throw new AlreadyMember()
      return member
    })
  } catch (error) {
    if (!(error instanceof AlreadyMember)) throw error
    return (await findMember(tenant, applicant.sub))!
  }
}

export const findMember = async (tenant: string, sub: string): Promise<Member | undefined> => {
  const database = await db()
  const [member] = await database
    .select()
    .from(members)
    .where(and(eq(members.tenant, tenant), eq(members.sub, sub)))
  return member
}

export interface ProfileUpdate {
  nickname: string | null
  bio: string | null
}

export const updateProfile = async (tenant: string, sub: string, update: ProfileUpdate): Promise<Member> => {
  const database = await db()
  const [member] = await database
    .update(members)
    .set({ ...update, updatedAt: sql`now()` })
    .where(and(eq(members.tenant, tenant), eq(members.sub, sub)))
    .returning()
  return member
}

/**
 * The `membership` claim, which the id service passes to other services a
 * member lets see it.
 */
export const membershipClaim = (member: Member) => ({
  status: member.status,
  since: member.joinedAt.toISOString(),
  roles: member.roles,
  ...(member.nickname ? { nickname: member.nickname } : {}),
})

const REFERRAL_DAYS = 30

/** A link a member gives someone they vouch for; used once, within 30 days. */
export const createReferral = async (tenant: string, referrer: string): Promise<Referral> => {
  const [referral] = await (await db())
    .insert(referrals)
    .values({
      tenant,
      id: randomBytes(16).toString('base64url'),
      referrer,
      expiresAt: sql`now() + ${REFERRAL_DAYS} * interval '1 day'`,
    })
    .returning()
  return referral
}

/** A member's referral links, newest first. */
export const referralsOf = async (tenant: string, referrer: string): Promise<Referral[]> =>
  (await db())
    .select()
    .from(referrals)
    .where(and(eq(referrals.tenant, tenant), eq(referrals.referrer, referrer)))
    .orderBy(desc(referrals.createdAt))
    .limit(20)

/** A referral link that can still be used, and who gave it. */
export const findReferral = async (
  tenant: string,
  code: string
): Promise<{ referral: Referral; referrer: Member } | undefined> => {
  const [row] = await (await db())
    .select({ referral: referrals, referrer: members })
    .from(referrals)
    .innerJoin(members, and(eq(members.tenant, referrals.tenant), eq(members.sub, referrals.referrer)))
    .where(
      and(
        eq(referrals.tenant, tenant),
        eq(referrals.id, code),
        isNull(referrals.usedBy),
        gt(referrals.expiresAt, sql`now()`)
      )
    )
  return row
}
