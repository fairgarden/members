import { cpSync, mkdirSync, mkdtempSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { exportJWK, generateKeyPair, type JWK } from 'jose'
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { rebuild } from '@fairgarden/policy/build'
import { announcePolicy, answerBundleRequest, BUNDLES_PATH, readBundleRequest } from '@fairgarden/policy/delivery'
import { useServices } from './helpers/asking'
import { useDatabase } from './helpers/database'
import { hasOpa, organization } from './helpers/organization'
import { all, rule, type Documents } from './helpers/rules'

/** Which documents a decision of a meeting is put right by, months later: those it was first held against, whatever was deployed or delivered since. */

const [ELM, OAK] = ['elm.example', 'oak.example']
const DAY = '2027-01-12'

/** So many people make a quorum. That is all that one version says otherwise than another. */
const quorumOf = (people: number): Documents =>
  rule('a-quorum', {
    title: 'A quorum',
    standard: 'meetings.fairgarden.org/policies/quorum',
    facts: { 'members-present': { type: 'number', label: 'the members present' } },
    asks: { there: { by: ['members-present'], is: `facts["members-present"] >= ${people}`, reason: `It takes ${people} members.` } },
  })
const SUSPENDING = rule('suspending-rights', {
  title: 'Suspending somebody’s rights',
  standard: 'membership.fairgarden.org/policies/sanctions',
  facts: { heard: { type: 'yes-no', label: 'they were heard' } },
  asks: { heard: { by: ['heard'], is: 'facts.heard == true', reason: 'They speak for themselves first.' } },
})

const DONE = { state: 'Done' }
/** What the documents say where so many weren't there. */
const takes = (people: number) => ({ state: 'Refused', reason: 'DocumentsSayNo', message: `documents-say-no It takes ${people} members.` })

describe.skipIf(!hasOpa)('the documents that a decision went by', () => {
  const database = useDatabase()
  let services: Awaited<ReturnType<typeof useServices>>
  let app: Awaited<ReturnType<typeof load>>
  let key: { sign: JWK & { kid: string }; published: JWK }
  /** What was built with a quorum of 5, and of 15. */
  let [five, fifteen]: Record<string, string>[] = []

  beforeAll(async () => {
    ;[five, fifteen] = [5, 15].map((people) => organization(all(SUSPENDING, quorumOf(people))))
    services = await useServices({ meetings: `https://${ELM}/meetings`, 'meetings-of-oak': `https://${OAK}/meetings` })
    const pair = await generateKeyPair('ES256', { extractable: true })
    const named = { kid: 'procedure', alg: 'ES256' }
    key = { sign: { ...(await exportJWK(pair.privateKey)), ...named }, published: { ...(await exportJWK(pair.publicKey)), ...named } }
  }, 60_000)

  /** Which version is in force at procedure, and what makes a quorum by it. */
  let inForce: { version: number; adoptedAt: Date; people: number }
  const answers = async (request: Request, issuer: string): Promise<Response> => {
    const wanted = (await readBundleRequest(request, { issuer, keys: [key.published] }))!
    const { people, ...adopted } = inForce
    const built = await rebuild({ from: wanted.from, change: (sources) => new Map([...sources].map(([file, text]) => [file, file.endsWith('a-quorum.rego') ? text.replaceAll(/\b(?:5|15)\b/g, String(people)) : text])) })
    const [minified, whole] = built.revision === built.from ? [null, null] : [await built.minified(wanted.only), await built.whole()]
    built.close()
    return answerBundleRequest({ base: built.from, ...adopted, revision: built.revision, minified, whole })
  }

  beforeEach(async () => {
    services.publish()
    const others = fetch
    vi.stubGlobal('fetch', async (url: string | URL, init?: RequestInit) => {
      const { origin, pathname } = new URL(url)
      if (pathname === '/procedure/auth/jwks') return Response.json({ keys: [key.published] })
      if (pathname === `/procedure${BUNDLES_PATH}`) return answers(new Request(url, init), `${origin}/procedure`)
      return pathname.startsWith('/procedure') ? new Response('', { status: 503 }) : others(url, init)
    })
    vi.spyOn(console, 'warn').mockImplementation(() => undefined)
    for (const table of ['delivered_policies', 'kept_documents', 'meeting_results', 'changes', 'signals', 'members', 'policy_decisions']) await database.pool.query(`delete from members_${table}`)
    await database.pool.query(`insert into members_members (tenant, sub, name, status, roles) select tenant, sub, sub, 'active', '[]' from unnest($1::text[]) as tenant, unnest(array['ben', 'cam', 'dee']) as sub`, [[ELM, OAK]])
  })
  afterEach(() => {
    vi.unstubAllGlobals()
    vi.unstubAllEnvs()
    vi.restoreAllMocks()
  })

  const load = async (env: Record<string, string> = {}) => {
    vi.resetModules()
    vi.unstubAllEnvs()
    for (const name of Object.keys(process.env)) if (name.startsWith('FG_POLICY_')) vi.stubEnv(name, undefined)
    for (const [name, value] of Object.entries({
      FG_MEMBERS_ID_URL: 'https://{tenant}/id',
      FG_MEMBERS_PROCEDURE_URL: 'https://{tenant}/procedure',
      FG_MEMBERS_SERVICE_MEETINGS_URL: 'https://{tenant}/meetings',
      FG_MEMBERS_SECRET: 'a-test-secret',
      FG_TENANT: '',
      FG_MEMBERS_URL: '',
      VERCEL_ENV: '',
      ...env,
    })) vi.stubEnv(name, value)
    const [results, deliveries, policy, { resolveSite }] = await Promise.all([
      import('@fairgarden/members/lib/meeting-results'),
      import('@fairgarden/members/lib/policy-deliveries'),
      import('@fairgarden/members/lib/policy'),
      import('@fairgarden/members/lib/site'),
    ])
    return { ...results, ...deliveries, ...policy, here: resolveSite(`host~${ELM}`, new Headers({ host: ELM }))! }
  }
  /** Another process, of a site deployed with some documents: they are beside it, with nothing of them in its environment. */
  const deploy = async (env: Record<string, string>) => {
    const root = mkdtempSync(path.join(tmpdir(), 'deployed-'))
    mkdirSync(path.join(root, '.policy'))
    cpSync(env.FG_POLICY_BUNDLE, path.join(root, '.policy/policies.min.tar.br'))
    cpSync(env.FG_POLICY_WHOLE_BUNDLE, path.join(root, '.policy/policies.tar.gz'))
    vi.spyOn(process, 'cwd').mockReturnValue(root)
    app = await load()
  }
  /** Another process of the same. */
  const restart = async () => {
    app = await load()
  }
  /** Procedure puts a version into force, and tells this service. */
  const adopt = async (version: number, people: number, tenant = ELM) => {
    inForce = { version, adoptedAt: new Date(Date.UTC(2026, 11, version)), people }
    const { people: _people, ...announced } = inForce
    const to = `https://${tenant}`
    const said = await announcePolicy({
      issuer: `${to}/procedure`,
      key: key.sign,
      to,
      ...announced,
      fetch: async (url, init) => app.takeDelivery(new Request(url as string, { ...init, headers: { ...(init?.headers as Record<string, string>), host: tenant } }), `host~${tenant}`),
    })
    expect(said).toMatchObject({ accepted: true, version })
    await restart()
  }

  const vote = (present: number) => ({ for: present - 1, against: 1, present, entitled: 20 })
  /** The members suspend somebody, with so many there. */
  const told = async (uid: string, revision: number, member: string, present: number, more: Record<string, unknown> = {}, tenant = ELM) => {
    const spec = { uid, revision, meeting: { body: 'membership', name: 'Annual meeting', heldOn: DAY, url: `https://${tenant}/meetings/k7m2qp` }, action: 'put-on-hold', values: { member, because: 'As the members agreed.', 'fact.heard': 'yes' }, vote: vote(present), ...more }
    const request = await services.request(tenant === ELM ? 'meetings' : 'meetings-of-oak', tenant, '/api/v1alpha1/meetingresults', 'fg-action+jwt', { apiVersion: 'members.fairgarden.org/v1alpha1', kind: 'MeetingResult', spec }, { sub: uid, iat: Math.floor(new Date().getTime() / 1000) })
    const body = await (await app.takeMeetingResult(request, `host~${tenant}`, async (word, args) => (args ? `${word} ${Object.values(args).flat().join(' | ')}` : word), () => undefined)).json()
    expect(body, JSON.stringify(body)).toMatchObject({ kind: 'MeetingResult', status: { revision } })
    const { revision: _revision, by: _by, ...answer } = body.status
    return answer
  }
  const statusOf = async (sub: string, tenant = ELM) => (await database.pool.query('select status from members_members where tenant = $1 and sub = $2', [tenant, sub])).rows[0].status
  const kept = async () => (await database.pool.query('select tenant, revision from members_kept_documents order by tenant, asked_at')).rows as { tenant: string; revision: string }[]

  /** Ben is suspended with 11 there, and Cam wrongly with 3. Then all of it changes, and each is put right. */
  const isPutRightBy = async (people: number, other: number, change: () => Promise<void>) => {
    expect(people).toBeLessThan(other)
    expect(await told('ben.1', 1, 'ben', 11)).toEqual(DONE)
    expect(await told('cam.1', 1, 'cam', 3)).toEqual(takes(people))
    await change()
    // Whatever is first told now goes by what is in force now.
    expect(await told('dee.1', 1, 'dee', 11)).toEqual(takes(other))

    expect(await told('ben.1', 2, 'ben', 10)).toEqual(DONE)
    expect(await told('cam.1', 2, 'cam', 11)).toEqual(DONE)
    expect([await statusOf('ben'), await statusOf('cam')]).toEqual(['suspended', 'suspended'])
    expect(await told('ben.1', 3, 'ben', 4)).toEqual(takes(people))
    expect(await statusOf('ben')).toBe('active')
    expect(await told('ben.1', 4, 'ben', 10, { approved: true })).toEqual(DONE)
    expect(await statusOf('ben')).toBe('suspended')
  }

  it('are there where its environment has it run others since', async () => {
    app = await load(five)
    await isPutRightBy(5, 15, async () => {
      app = await load(fifteen)
    })
  })

  it('are there where it was deployed with others since', async () => {
    await deploy(five)
    await adopt(1, 5)
    await isPutRightBy(5, 15, async () => {
      await deploy(fifteen)
      await adopt(1, 15)
    })
  })

  it('are there where it was deployed with them, and the organization adopted others since', async () => {
    await deploy(five)
    await adopt(1, 5)
    await isPutRightBy(5, 15, () => adopt(2, 15))
  })

  it('are there where the organization adopted them, and others since, once and again', async () => {
    await deploy(five)
    await adopt(1, 6)
    await isPutRightBy(6, 12, async () => {
      await adopt(2, 15)
      await adopt(3, 12)
      // Those are gone from what procedure delivered: that has one for each deployment.
      expect((await database.pool.query('select version from members_delivered_policies')).rows).toEqual([{ version: 3 }])
    })
  })

  it('are those that it was held against, where others come at the very moment that it is told', async () => {
    await deploy(five)
    await adopt(1, 15)
    await adopt(2, 6)
    // The first is what there is, and the second comes as soon as that is kept, in a process that looks again each time.
    await database.pool.query('create table arriving as select * from members_delivered_policies')
    await adopt(3, 15)
    await database.pool.query(`
      create function others_come() returns trigger language plpgsql as $$ begin
        update members_delivered_policies as kept set version = 4, adopted_at = now(), revision = a.revision, minified = a.minified, whole = a.whole from arriving as a where kept.tenant = a.tenant;
        return null;
      end $$;
      create trigger others_come after insert on members_kept_documents for each statement execute function others_come()`)
    const really = Date.now.bind(Date)
    let looks = 0
    vi.spyOn(Date, 'now').mockImplementation(() => really() + (looks += 1) * 60_000)
    try {
      expect(await told('ben.1', 1, 'ben', 11)).toEqual(takes(15))
      expect((await database.pool.query('select version from members_delivered_policies')).rows).toEqual([{ version: 4 }])
      expect(await told('cam.1', 1, 'cam', 11)).toEqual(DONE)
      expect(await told('ben.1', 2, 'ben', 12)).toEqual(takes(15))
    } finally {
      await database.pool.query('drop trigger others_come on members_kept_documents; drop function others_come(); drop table arriving')
    }
  })

  describe('are kept', () => {
    /** So many days go by for them, and what nothing goes by is forgotten with the first that is decided then. */
    const daysLater = async (days: number) => {
      await database.pool.query(`update members_kept_documents set asked_at = asked_at - $1 * interval '1 day'`, [days])
      await database.pool.query(`update members_meeting_results set told_at = told_at - $1 * interval '1 day'`, [days])
      await forgetful()
    }
    const forgetful = async () => {
      await restart()
      await app.mayConfirm(app.here, { sub: 'maya', roles: ['President'] }, 'Preview')
    }

    it('once for each version, and only as long as something can be put right that went by it', async () => {
      await deploy(five)
      await adopt(1, 6)
      await told('ben.1', 1, 'ben', 11)
      await told('cam.1', 1, 'cam', 3)
      expect(await kept()).toHaveLength(1)
      await adopt(2, 15)
      await told('dee.1', 1, 'dee', 11)
      const [first, second] = await kept()
      expect(await kept()).toHaveLength(2)

      await daysLater(100)
      expect(await kept()).toEqual([first, second])
      // What was done is for good once the minutes are approved. What was refused can still come to be done.
      await told('ben.1', 2, 'ben', 11, { approved: true })
      await daysLater(2)
      expect(await kept()).toEqual([first, second])
      await told('cam.1', 2, 'cam', 11, { approved: true })
      expect(await statusOf('cam')).toBe('suspended')
      await daysLater(2)
      expect(await kept()).toEqual([second])
      await daysLater(2 * 365)
      expect(await kept()).toEqual([])
    })

    it('until the next annual meeting approves the minutes, which can be more than a year later', async () => {
      await deploy(five)
      await told('ben.1', 1, 'ben', 11)
      await told('cam.1', 1, 'cam', 11)
      await deploy(fifteen)
      await daysLater(371)
      expect(await told('ben.1', 2, 'ben', 10, { approved: true })).toEqual(DONE)
      expect(await told('cam.1', 2, 'cam', 4)).toEqual(takes(5))
      expect([await statusOf('ben'), await statusOf('cam')]).toEqual(['suspended', 'active'])
    })

    it('for no more than about 15 months where nobody ever says that they are approved', async () => {
      await deploy(five)
      await told('ben.1', 1, 'ben', 11)
      await daysLater(460)
      expect(await told('ben.1', 2, 'ben', 4)).toMatchObject({ state: 'Refused', reason: 'CannotBeUndone' })
      expect(await statusOf('ben')).toBe('suspended')
    })

    it('for a decision that is only just being told', async () => {
      await deploy(five)
      await told('ben.1', 1, 'ben', 11)
      await told('ben.1', 2, 'ben', 11, { approved: true })
      expect(await kept()).toHaveLength(1)
      // Another is about to be held against the same, and is not written down before it was.
      await database.pool.query(`update members_kept_documents set asked_at = asked_at - interval '30 days'`)
      await app.keepDocuments(ELM, (await app.documentsAt(app.here))!)
      await forgetful()
      expect(await kept()).toHaveLength(1)
      await daysLater(2)
      expect(await kept()).toHaveLength(0)
    })

    it('by each site for itself, also where two have the same', async () => {
      await deploy(five)
      expect(await told('ben.1', 1, 'ben', 11)).toEqual(DONE)
      expect(await told('ben.1', 1, 'ben', 11, {}, OAK)).toEqual(DONE)
      const both = await kept()
      expect(both).toEqual([{ tenant: ELM, revision: both[0].revision }, { tenant: OAK, revision: both[0].revision }])
      await told('ben.1', 2, 'ben', 11, { approved: true })
      await daysLater(2)
      expect(await kept()).toEqual([both[1]])
      await deploy(fifteen)
      expect(await told('ben.1', 2, 'ben', 10, {}, OAK)).toEqual(DONE)
      expect(await told('cam.1', 1, 'cam', 10, {}, OAK)).toEqual(takes(15))
    })
  })

  it('are those in force where none can be had: a decision of before they were kept is held against them', async () => {
    await deploy(five)
    await adopt(1, 6)
    await told('ben.1', 1, 'ben', 11)
    await database.pool.query('delete from members_kept_documents')
    await adopt(2, 15)
    expect(await told('ben.1', 2, 'ben', 10)).toEqual(takes(15))
  })
})
