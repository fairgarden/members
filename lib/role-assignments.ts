import { and, eq } from 'drizzle-orm'
import { noLongerAdvises } from './advisors.ts'
import { keepChange } from './changes.ts'
import { withoutValues } from './log.ts'
import { operate, Refused } from './operator.ts'
import { addressNow, settle } from './people.ts'
import { hold } from './revocations.ts'
import { applications, members } from './schema.ts'
import { signsInAgain } from './signals.ts'
import { resolveSite } from './site.ts'

/**
 * `POST /api/v1alpha1/roleassignments`: whoever runs the deployment saying
 * what somebody is to the organization, by the email address they sign in
 * with. Where the documents have somebody confirm what an applicant has done,
 * there has to be a first one who may. Whoever asked to join and is not a
 * member becomes one; see `operator.ts` for how the request is known.
 */

const VERSION = 'members.fairgarden.org/v1alpha1'
const MOST_ROLES = 20
const LONGEST = 80

const answer = (status: number, body: unknown) => Response.json(body, { status, headers: { 'Cache-Control': 'no-store' } })

const failure = (code: number, reason: string, message: string) =>
  answer(code, { apiVersion: 'v1', kind: 'Status', metadata: {}, status: 'Failure', code, reason, message })

/** What is asked for, or what is wrong with it. It is done once, so a field misspelt has to be said. */
const read = (body: unknown): { email: string; roles: string[] } | string => {
  const isObject = (value: unknown): value is Record<string, unknown> => typeof value === 'object' && value !== null && !Array.isArray(value)
  if (!isObject(body) || !isObject(body.spec)) return 'Send a RoleAssignment with a spec.'
  if ((body.apiVersion ?? VERSION) !== VERSION || (body.kind ?? 'RoleAssignment') !== 'RoleAssignment') return `Send a ${VERSION} RoleAssignment.`
  const { email, roles, ...others } = body.spec
  const [unknown] = Object.keys(others)
  if (unknown !== undefined) return `spec.${unknown} means nothing here: there are email and roles.`
  if (typeof email !== 'string' || !email.includes('@')) return 'spec.email is the address they sign in with.'
  if (!Array.isArray(roles) || roles.length > MOST_ROLES || !roles.every((role): role is string => typeof role === 'string' && role.trim() !== '' && role.length <= LONGEST)) {
    return 'spec.roles is a list of what they are, as the organization’s documents call it: ["President"]. It takes the place of the roles they have.'
  }
  return { email: email.trim(), roles: [...new Set(roles.map((role) => role.trim()))] }
}

export const assignRoles = async (request: Request, tenant: unknown): Promise<Response> => {
  const site = resolveSite(tenant, request.headers)
  if (!site) return failure(404, 'NotFound', 'There is no such site.')
  const spec = read(await request.json().catch(() => undefined))
  if (typeof spec === 'string') return failure(422, 'Invalid', spec)

  try {
    const member = await operate(request, `give somebody on ${site.tenant} the roles ${JSON.stringify(spec.roles)}`, async (tx) => {
      const isThem = (table: typeof members | typeof applications) => and(eq(table.tenant, site.tenant), eq(table.email, spec.email))
      const found = await tx.select({ sub: members.sub }).from(members).where(isThem(members))
      // Nothing is changed, so the token is not used up.
      if (found.length > 1) throw new Refused(404, 'NotFound', `More than one member on ${site.tenant} has signed in with ${spec.email}.`)
      const nobody = () => new Refused(404, 'NotFound', `Nobody who is a member of ${site.tenant}, or asked to be, has signed in with ${spec.email}.`)
      const [whom] = found.length === 1 ? found : await tx.select({ sub: applications.sub }).from(applications).where(isThem(applications))
      if (!whom) throw nobody()
      const { sub } = whom
      await hold(tx, site.tenant, sub)
      const theirs = (table: typeof members | typeof applications) => and(eq(table.tenant, site.tenant), eq(table.sub, sub))
      // As they are now: whoever asked may have joined just before.
      const [before] = await tx.select({ status: members.status, roles: members.roles }).from(members).where(theirs(members)).for('no key update')
      if (before) {
        const [member] = await tx.update(members).set({ roles: spec.roles, updatedAt: new Date() }).where(theirs(members)).returning()
        await keepChange(tx, 'operator', member, before)
        await signsInAgain(tx, site.tenant, sub)
        return member
      }
      const [asked] = await tx.delete(applications).where(theirs(applications)).returning()
      if (!asked) throw nobody()
      const { email, name, referredBy } = asked
      // Nobody joins without, whoever has them join: and whoever this is was named by it.
      if (!(await addressNow(site.tenant, asked, tx)).emailVerified) throw new Refused(404, 'NotFound', `${email} is not verified any more as the address of whoever asked to join with it.`)
      const [made] = await tx.insert(members).values({ tenant: site.tenant, sub, email, name, referredBy, status: 'active', roles: spec.roles }).returning()
      await settle(tx, site.tenant, sub, {})
      await noLongerAdvises(site.tenant, sub, tx)
      await keepChange(tx, 'operator', made)
      await signsInAgain(tx, site.tenant, sub)
      return made
    })
    return answer(201, {
      apiVersion: VERSION,
      kind: 'RoleAssignment',
      metadata: { creationTimestamp: new Date().toISOString() },
      spec,
      status: { member: { name: member.sub, status: member.status, roles: member.roles } },
    })
  } catch (error) {
    if (error instanceof Refused) return failure(error.code, error.reason, error.message)
    console.error('[members] giving somebody roles failed', withoutValues(error))
    return failure(500, 'InternalError', 'Something went wrong.')
  }
}
