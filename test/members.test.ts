import { eq, sql } from 'drizzle-orm'
import { describe, expect, it } from 'vitest'
import { db } from '@fairgarden/members/lib/db'
import { declaredMigrations, migrate, rollback } from '@fairgarden/distribution/migrations'
import {
  admitMember,
  createReferral,
  findMember,
  findReferral,
  membershipClaim,
  ReferralUnavailableError,
  referralsOf,
  updateProfile,
} from '@fairgarden/members/lib/members'
import { referrals } from '@fairgarden/members/lib/schema'
import { ROOT, useDatabase } from './helpers/database'
import { signsIn } from './helpers/signing-in'

const TENANT = 'one.test'
const OTHER = 'other.test'

describe('members', () => {
  const database = useDatabase()

  it('are made by joining, not by signing in, and refreshed on sign-in after', async () => {
    expect(await signsIn(TENANT, 'sub-1', { email: 'first@example.com', name: 'First Name' })).toBeUndefined()
    expect(await findMember(TENANT, 'sub-1')).toBeUndefined()

    const first = await admitMember(TENANT, { sub: 'sub-1', email: 'first@example.com', name: 'First Name', status: 'probationary' })
    expect(first).toMatchObject({ status: 'probationary', roles: [], nickname: null, referredBy: null })
    // Joining again changes nothing.
    expect(await admitMember(TENANT, { sub: 'sub-1', email: 'first@example.com', name: null, status: 'active' })).toEqual(first)

    const again = await signsIn(TENANT, 'sub-1', { email: 'changed@example.com', name: 'Another Name' })
    expect(again).toMatchObject({ email: 'changed@example.com', name: 'Another Name', joinedAt: first.joinedAt })
    // Sharing it no longer is not having none: the last one they gave stays, for everybody is in the list, and somebody may have to write to them.
    for (const none of [null, undefined]) expect(await signsIn(TENANT, 'sub-1', { email: none, name: none })).toMatchObject({ email: 'changed@example.com', name: 'Another Name' })
    expect(await signsIn(TENANT, 'sub-1', { email: false, name: 'Back' })).toMatchObject({ email: 'changed@example.com', name: 'Back' })
  })

  it('may have no email address, where an OPA server of the organization’s own let them in without one', async () => {
    const joined = await admitMember(TENANT, { sub: 'sub-quiet', email: null, name: 'Quiet', status: 'active' })
    expect(joined).toMatchObject({ email: null, name: 'Quiet' })
  })

  it('keep what they tell the community', async () => {
    await admitMember(TENANT, { sub: 'sub-2', email: 'second@example.com', name: 'Second', status: 'active' })
    await updateProfile(TENANT, 'sub-2', { bio: 'Hello' })
    expect(await findMember(TENANT, 'sub-2')).toMatchObject({ bio: 'Hello' })
  })

  it('release their membership, and no name with it, nor anything they tell or show the other members', async () => {
    await signsIn(TENANT, 'sub-2', { name: 'Second', nickname: 'Two', shownEmail: 'two@example.com', shownPhone: '555' })
    await updateProfile(TENANT, 'sub-2', { skills: ['Carpentry'], notice: 'week', ways: ['paper'], showsRoles: true, showsSince: true })
    const member = (await findMember(TENANT, 'sub-2'))!
    expect(membershipClaim(member)).toEqual({
      status: 'active',
      since: member.joinedAt.toISOString(),
      roles: [],
    })
  })

  it('refer others with links that work once', async () => {
    const referral = await createReferral(TENANT, 'sub-2')
    expect(referral.id).toMatch(/^[\w-]{22}$/)
    expect(await findReferral(TENANT, referral.id)).toMatchObject({ referral: { id: referral.id }, referrer: { sub: 'sub-2' } })

    const joined = await admitMember(TENANT, { sub: 'sub-3', email: 'third@example.com', name: null, status: 'active', referral: referral.id })
    expect(joined.referredBy).toBe('sub-2')
    expect(await findReferral(TENANT, referral.id)).toBeUndefined()
    expect((await referralsOf(TENANT, 'sub-2'))[0]).toMatchObject({ usedBy: 'sub-3' })

    await expect(
      admitMember(TENANT, { sub: 'sub-4', email: 'fourth@example.com', name: null, status: 'active', referral: referral.id })
    ).rejects.toThrow(ReferralUnavailableError)
    // Nobody joins on a used link.
    expect(await findMember(TENANT, 'sub-4')).toBeUndefined()
  })

  it('refer only until a link expires', async () => {
    const referral = await createReferral(TENANT, 'sub-2')
    await (await db()).update(referrals).set({ expiresAt: sql`now() - interval '1 minute'` }).where(eq(referrals.tenant, TENANT))
    expect(await findReferral(TENANT, referral.id)).toBeUndefined()
  })

  it("keep each tenant's members apart: one sub, two memberships, neither seen on the other site", async () => {
    await admitMember(TENANT, { sub: 'shared', email: 'here@example.com', name: 'Here', status: 'active' })
    expect(await findMember(OTHER, 'shared')).toBeUndefined()
    expect(await signsIn(OTHER, 'shared', { email: 'there@example.com', name: null })).toBeUndefined()
    expect(await updateProfile(OTHER, 'shared', { bio: 'Intruder' })).toBeUndefined()
    const there = await admitMember(OTHER, { sub: 'shared', email: 'there@example.com', name: null, status: 'probationary' })
    expect(there.status).toBe('probationary')
    expect(await findMember(TENANT, 'shared')).toMatchObject({ email: 'here@example.com', status: 'active', bio: null })

    // A referral is good on its own site alone, and nobody elsewhere can use it up.
    const referral = await createReferral(TENANT, 'shared')
    expect(await findReferral(OTHER, referral.id)).toBeUndefined()
    await expect(
      admitMember(OTHER, { sub: 'newcomer', email: 'n@example.com', name: null, status: 'active', referral: referral.id })
    ).rejects.toThrow(ReferralUnavailableError)
    expect(await findReferral(TENANT, referral.id)).toBeDefined()
    expect(await referralsOf(OTHER, 'shared')).toEqual([])
  })

  it('roll back to nothing and forward again', async () => {
    const migrations = declaredMigrations(ROOT)!
    expect(await rollback(database.pool, migrations.directory, migrations, { to: '0' })).toEqual([
      '0030_notices_by_letter',
      '0029_emails',
      '0028_kept_documents',
      '0027_documents_asked',
      '0026_meeting_results',
      '0025_ended_committees',
      '0024_counted',
      '0023_positions',
      '0022_committees',
      '0021_times_for_volunteering',
      '0020_availability',
      '0019_signals',
      '0018_worked_together',
      '0017_home',
      '0016_dues_and_standing',
      '0015_name_tags',
      '0014_volunteer_hours',
      '0013_profiles',
      '0012_turned-down',
      '0011_advisors',
      '0010_applications',
      '0009_setting_up',
      '0008_applications',
      '0007_delivered_policies',
      '0006_client_keys',
      '0005_unverified_email',
      '0004_tenants',
      '0003_policy_revisions',
      '0002_referrals',
      '0001_policy_decisions',
      '0000_init',
    ])
    expect(await migrate(database.pool, migrations.directory, migrations)).toEqual([
      '0000_init',
      '0001_policy_decisions',
      '0002_referrals',
      '0003_policy_revisions',
      '0004_tenants',
      '0005_unverified_email',
      '0006_client_keys',
      '0007_delivered_policies',
      '0008_applications',
      '0009_setting_up',
      '0010_applications',
      '0011_advisors',
      '0012_turned-down',
      '0013_profiles',
      '0014_volunteer_hours',
      '0015_name_tags',
      '0016_dues_and_standing',
      '0017_home',
      '0018_worked_together',
      '0019_signals',
      '0020_availability',
      '0021_times_for_volunteering',
      '0022_committees',
      '0023_positions',
      '0024_counted',
      '0025_ended_committees',
      '0026_meeting_results',
      '0027_documents_asked',
      '0028_kept_documents',
      '0029_emails',
      '0030_notices_by_letter',
    ])
  })
})
