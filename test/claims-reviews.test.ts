import { beforeAll, describe, expect, it } from 'vitest'
import { makeAdvisor } from '@fairgarden/members/lib/advisors'
import { reviewClaims } from '@fairgarden/members/lib/claims-reviews'
import { db } from '@fairgarden/members/lib/db'
import { admitMember, updateProfile } from '@fairgarden/members/lib/members'
import { useDatabase } from './helpers/database'
import { TENANT, useIssuer } from './helpers/issuer'
import { signsIn } from './helpers/signing-in'

describe('claims reviews from the id service', () => {
  useDatabase()
  const { review, strangerKey } = useIssuer()

  beforeAll(async () => {
    await admitMember(TENANT, { sub: 'member-1', email: 'one@example.com', name: 'Member One', status: 'active' })
    await signsIn(TENANT, 'member-1', { name: 'Uno', nickname: 'Uno', shownEmail: 'uno@example.com', shownPhone: '555' })
    await updateProfile(TENANT, 'member-1', { bio: 'Private, never released.' })
  })

  /** As the route under `app/api/[tenant]/` hands it over, on the site it was sent to. */
  const reviewed = (request: Request) => reviewClaims(request, `host~${new URL(request.url).hostname}`)

  const answer = async (request: Request) => {
    const response = await reviewed(request)
    return { status: response.status, body: await response.json() }
  }

  it('answers with the membership, echoing the review it was sent', async () => {
    const request = await review('member-1', { uid: 'review-1' })
    const { status, body } = await answer(request)
    expect(status).toBe(200)
    expect(body).toEqual({
      apiVersion: 'id.fairgarden.org/v1alpha1',
      kind: 'ClaimsReview',
      response: {
        uid: 'review-1',
        claims: {
          membership: {
            status: 'active',
            since: expect.any(String),
            roles: [],
          },
        },
      },
    })
  })

  it('says of an advisor that they are one, with no part in anything', async () => {
    await makeAdvisor(await db(), TENANT, { sub: 'ada', email: 'ada@example.com', name: 'Ada' }, 'Maple Land Trust')
    expect((await answer(await review('ada'))).body.response.claims).toEqual({ membership: { status: 'advisor', since: expect.any(String), roles: [] } })
  })

  it('answers with nothing for someone who is not a member, or claims it does not keep', async () => {
    expect((await answer(await review('stranger'))).body.response.claims).toEqual({})
    expect((await answer(await review('member-1', { claims: ['shoe_size'] }))).body.response.claims).toEqual({})
  })

  it.each([
    ['without a token', async () => new Request('http://members.test/', { method: 'POST', body: '{}' }), 401],
    ['signed by someone else', async () => review('member-1', { signed: { key: strangerKey() } }), 401],
    ['meant for another service', async () => review('member-1', { signed: { audience: 'events' } }), 401],
    ['that is an ID token, not a review', async () => review('member-1', { signed: { typ: 'JWT' } }), 401],
    ['whose body does not match its token', async () => review('member-1', { uid: 'a', tokenUid: 'b' }), 403],
  ])('refuses a review %s', async (_what, make, status) => {
    const response = await reviewed(await make())
    expect(response.status).toBe(status)
    expect(await response.json()).toMatchObject({ kind: 'Status', status: 'Failure', code: status })
  })

  it("never answers for another tenant's members, nor takes one tenant's id service for another's", async () => {
    // Asked by the other site's own id service: it has no such member.
    const there = await answer(await review('member-1', { to: 'other.test', signed: { tenant: 'other.test' } }))
    expect(there.status).toBe(200)
    expect(there.body.response.claims).toEqual({})
    // Signed by this site's id service, but sent to the other site: not its issuer.
    expect((await answer(await review('member-1', { to: 'other.test' }))).status).toBe(401)
    // And the other way: the other site's id service asking here.
    expect((await answer(await review('member-1', { signed: { tenant: 'other.test' } }))).status).toBe(401)
  })

  it.each([
    ['somebody', 'request.subject', () => review('member-1\0')],
    ['a claim', 'request.claims.0', () => review('member-1', { claims: ['member\0ship'] })],
  ] as const)('refuses a NUL in %s, which no database keeps', async (_what, where, make) => {
    const { status, body } = await answer(await make())
    expect([status, body.message]).toEqual([422, `${where} has a character that no text has.`])
  })

  it('refuses a review for a segment the rewrites did not write', async () => {
    const response = await reviewClaims(await review('member-1'), TENANT)
    expect(response.status).toBe(404)
  })
})
