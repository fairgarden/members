import type http from 'node:http'
import { isDeepStrictEqual } from 'node:util'
import { DRAFTING_VERSION, DRAFTS_PATH, readDraftRequest, type FormPart, type PolicyDraft, type PolicyDraftList } from '@fairgarden/policy/drafting'

/**
 * Stands in for procedure, as far as changing the application goes: it keeps
 * one form, lets members write drafts for whoever has been to its page about
 * that, and takes what is sent. Each person has a draft of their own. For
 * somebody whose address starts with `kept-`, it is in the repository.
 */

const APPLICATION = 'membership.fairgarden.org/policies/application'
/** Its page about members, for whoever members asks about: anybody else can be asked about in between. */
const LETTING = '/apps/members/'
const FORM: FormPart[] = [
  { words: 'Thank you for wanting to join.' },
  { question: { id: 'was-referred', asks: 'Did a member tell you about us?', answer: 'yes-no', required: true } },
  { question: { id: 'who-referred', asks: 'Who was it?', answer: 'line', required: false, when: { question: 'was-referred', is: ['yes'] } } },
  { question: { id: 'why-join', asks: 'Why do you want to be a member?', answer: 'paragraph', required: true } },
]

/** Answers what is asked of procedure, and whether something was. */
export const mockProcedure = (at: string, members: string) => {
  const drafts = new Map<string, PolicyDraft>()
  const letting = new Set<string>()

  const answer = async (req: http.IncomingMessage, res: http.ServerResponse) => {
    const chunks: Buffer[] = []
    for await (const chunk of req) chunks.push(chunk as Buffer)
    const body = Buffer.concat(chunks)
    const request = new Request(new URL(req.url!, at), { method: req.method, headers: req.headers as Record<string, string>, ...(body.length > 0 ? { body } : {}) })
    const asked = await readDraftRequest(request, { audience: at, among: [members] })
    res.setHeader('content-type', 'application/json')
    const say = (status: number, what: object) => {
      res.statusCode = status
      res.end(JSON.stringify(what))
    }
    if (!asked || asked.standard !== APPLICATION) return say(401, { reason: 'Unauthorized' })
    const underway = drafts.get(asked.user)
    const granted = letting.has(asked.user)
    if (req.method === 'GET') {
      return say(200, {
        apiVersion: DRAFTING_VERSION,
        kind: 'PolicyDraftList',
        metadata: {},
        items: granted && underway ? [underway] : [],
        status: { granted, grantUrl: `${at}${LETTING}${encodeURIComponent(asked.user)}`, inForce: { form: FORM, resourceVersion: 'v1', url: `${at}/policies/application` }, ...(asked.user.startsWith('kept-') ? { keptElsewhere: 'repository' } : {}) },
      } satisfies PolicyDraftList)
    }
    if (!granted) return say(403, { reason: 'NotGranted' })
    const sent = asked.body as PolicyDraft
    if (sent.metadata.name !== underway?.metadata.name || sent.metadata.resourceVersion !== (underway?.metadata.resourceVersion ?? 'v1')) return say(409, { reason: 'Conflict' })
    if (isDeepStrictEqual(sent.spec.form, FORM)) return say(422, { reason: 'NothingChanged' })
    const draft: PolicyDraft = {
      ...sent,
      metadata: { name: underway?.metadata.name ?? `draft-${drafts.size + 1}`, resourceVersion: `d${Date.now()}` },
      status: { state: 'review', title: 'The application to join', url: `${at}/drafts/1` },
    }
    drafts.set(asked.user, draft)
    return say(201, draft)
  }

  return (req: http.IncomingMessage, res: http.ServerResponse): boolean => {
    const url = new URL(req.url ?? '/', at)
    if (url.href.startsWith(`${at}${DRAFTS_PATH}`)) {
      answer(req, res).catch((error: unknown) => {
        res.statusCode = 500
        res.end(String(error))
      })
      return true
    }
    // Going there is letting it.
    if (url.href.startsWith(`${at}${LETTING}`)) {
      letting.add(decodeURIComponent(url.pathname.slice(new URL(at).pathname.length + LETTING.length)))
      res.statusCode = 302
      res.setHeader('location', `${members}${url.searchParams.get('back') ?? '/'}`)
      res.end()
      return true
    }
    return false
  }
}
