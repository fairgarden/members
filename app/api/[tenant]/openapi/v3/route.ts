import { resolveSite } from '@fairgarden/members/lib/site'

// The OpenAPI 3.1 document for this service's API on a site: the claims
// reviews the site's id service sends, whose schema is the id service's own,
// referenced rather than copied so the two cannot drift; the organization's
// policy, which procedure delivers, and which anyone can have as far as it is
// members' own; what the id service says has changed of somebody; what procedure
// has every member told; what meetings and procedure
// ask to plan a meeting, when members are free and who sits on what; what a
// meeting can have members do, and what one decided; and, for
// whoever runs the deployment, replacing the keys
// members signs in with, and saying what somebody is to the organization.
export const GET = async (request: Request, { params }: { params: Promise<{ tenant: string }> }) => {
  const site = resolveSite((await params).tenant, request.headers)
  if (!site) return Response.json({ kind: 'Status', code: 404, reason: 'NotFound' }, { status: 404 })
  const { url, issuer } = site
  const review = { $ref: `${issuer}/api/openapi/v3#/components/schemas/ClaimsReview` }
  const statusSchema = { $ref: `${issuer}/api/openapi/v3#/components/schemas/Status` }
  const rotation = {
    type: 'object',
    required: ['spec'],
    properties: {
      apiVersion: { const: 'members.fairgarden.org/v1alpha1' },
      kind: { const: 'KeyRotation' },
      spec: {
        type: 'object',
        additionalProperties: false,
        properties: { retire: { type: 'boolean', default: false }, allTenants: { type: 'boolean', default: false } },
      },
      status: {
        type: 'object',
        readOnly: true,
        properties: {
          replaced: {
            type: 'array',
            items: { type: 'object', properties: { tenant: { type: 'string' }, name: { type: 'string' } } },
          },
        },
      },
    },
  }
  const delivery = {
    type: 'object',
    properties: {
      apiVersion: { const: 'policy.fairgarden.org/v1alpha1' },
      kind: { const: 'PolicyDelivery' },
      request: {
        type: 'object',
        required: ['uid', 'version', 'adoptedAt'],
        properties: { uid: { type: 'string' }, version: { type: 'integer' }, adoptedAt: { type: 'string', format: 'date-time' } },
      },
      response: {
        type: 'object',
        readOnly: true,
        properties: {
          uid: { type: 'string' },
          accepted: { type: 'boolean', description: 'Whether members has that version now, or a later one.' },
          reason: { type: 'string' },
          version: { type: 'integer' },
          revision: { type: 'string' },
          deployed: { type: 'string', description: 'The revision it was deployed with.' },
        },
      },
    },
  }
  const version = {
    type: 'object',
    additionalProperties: false,
    required: ['subject', 'html', 'text'],
    properties: { subject: { type: 'string', maxLength: 500 }, html: { type: 'string', description: 'The whole email, as an HTML document: it is sent as it is.' }, text: { type: 'string', description: 'The same in plain text.' } },
  }
  const notice = {
    type: 'object',
    required: ['apiVersion', 'kind', 'spec'],
    properties: {
      apiVersion: { const: 'members.fairgarden.org/v1alpha1' },
      kind: { const: 'Notice' },
      spec: {
        type: 'object',
        additionalProperties: false,
        required: ['idempotencyKey', 'versions'],
        properties: {
          idempotencyKey: { type: 'string', maxLength: 150, description: 'What procedure knows it by. The first that comes with a key is the one that is sent, however often it is asked for. One that has `Failed` is tried anew.' },
          about: { type: 'string', maxLength: 150, description: 'What procedure knows the thing by that it is of, such as a draft. What has not gone of an earlier one about the same is taken back: the emails that wait, and the letters that nobody has mailed.' },
          mailbox: { type: 'string', description: 'What it is about, in a word, which is in the address it is from where the organization has one for each thing.' },
          campaign: { type: 'string', maxLength: 100 },
          tags: { type: 'array', items: { type: 'string', maxLength: 40 } },
          versions: { type: 'object', required: ['en'], additionalProperties: version, description: 'What it says, by language. Whoever reads another gets it in English.' },
        },
      },
      status: {
        type: 'object',
        readOnly: true,
        properties: {
          phase: { enum: ['Sending', 'Sent', 'Failed'], description: '`Sending` while it is on its way to somebody. `Sent` once it has been sent to everybody it could be, and `Failed` where that is nobody.' },
          recipients: { type: 'integer', description: 'How many members with an account there are, who are not on hold.' },
          waiting: { type: 'integer', description: 'How many of them it has yet to be sent to, while it is `Sending`. Left out where that can’t be asked now.' },
          letters: { type: 'integer', description: 'How many of those have theirs on paper, as a letter that somebody is still to print and mail. Whose they are is not said. Left out where there are none.' },
          unreached: { type: 'integer', description: 'How many members it could not be sent to, once it is not. Those with no account yet, who are only on the list that the organization had before, are counted here.' },
          sentAt: { type: 'string', format: 'date-time', description: 'When it had been sent to all the others: when the last email went, and not when somebody asked.' },
          mailedOn: { type: 'string', format: 'date', description: 'The day the last letter was mailed, as whoever mailed it says. It had been sent to everybody by the later of the two. Left out where there was none.' },
        },
      },
    },
  }
  const day = { enum: ['monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday', 'sunday'] }
  const clock = { type: 'string', description: 'As on a clock where the organization is, by the half hour; `24:00` is midnight at the end of the day.', examples: ['18:30'] }
  const free = { type: 'integer', minimum: 0, description: 'How many are free for all of it.' }
  const availability = {
    type: 'object',
    required: ['apiVersion', 'kind', 'spec'],
    properties: {
      apiVersion: { const: 'members.fairgarden.org/v1alpha1' },
      kind: { const: 'AvailabilityReview' },
      spec: {
        type: 'object',
        additionalProperties: false,
        required: ['purpose', 'accounts', 'minutes'],
        properties: {
          purpose: { enum: ['Meeting', 'WorkDay'] },
          accounts: { type: 'array', maxItems: 10_000, items: { type: 'string', minLength: 1, maxLength: 255 }, description: 'Who is to come, each by their account at the id service. Whoever is no member, or on hold, is left out.' },
          minutes: { type: 'integer', minimum: 1, maximum: 480 },
          from: { ...clock, default: '08:00' },
          to: { ...clock, default: '22:00' },
        },
      },
      status: {
        type: 'object',
        readOnly: true,
        required: ['of', 'answered', 'slots', 'suggested'],
        properties: {
          of: { type: 'integer', description: 'How many of them are members who are not on hold. With a `reason`, how many accounts were asked about: nothing is said of them then.' },
          answered: { type: 'integer', description: 'How many of those are counted in what is told, by what they said. 0 with a `reason`, whether or not anybody has said when they are free.' },
          reason: { enum: ['TooFew', 'TooAlike'], description: 'Why there are no slots: fewer than three have answered, or it would say something of fewer than three people, once it is put together with what was told in the past seven days.' },
          countedAt: { type: 'string', format: 'date-time', description: 'When they were counted: up to seven days ago.' },
          slots: { type: 'array', items: { type: 'object', required: ['day', 'starts', 'free'], properties: { day, starts: clock, free } } },
          suggested: { type: 'array', maxItems: 3, items: { type: 'object', required: ['day', 'starts', 'ends', 'free'], properties: { day, starts: clock, ends: clock, free } } },
        },
      },
    },
  }
  const roster = {
    type: 'object',
    required: ['apiVersion', 'kind', 'spec'],
    properties: {
      apiVersion: { const: 'members.fairgarden.org/v1alpha1' },
      kind: { const: 'RosterReview' },
      spec: {
        type: 'object',
        additionalProperties: false,
        required: ['body'],
        properties: { body: { type: 'string', pattern: '^(membership|officers|board|executive|committee:[a-z][a-z0-9-]{0,59})$', examples: ['committee:tools'] } },
      },
      status: {
        type: 'object',
        readOnly: true,
        required: ['people'],
        properties: {
          people: {
            type: 'array',
            description: 'Members who are not on hold.',
            items: {
              type: 'object',
              required: ['account', 'name', 'positions', 'chairs', 'keepsMinutes', 'votes'],
              properties: {
                account: { type: 'string', description: 'At the id service.' },
                name: { type: ['string', 'null'], description: 'What they go by; null for somebody who gave no name.' },
                positions: { type: 'array', items: { type: 'string' }, description: 'The roles that put them on it.' },
                chairs: { type: 'boolean' },
                keepsMinutes: { type: 'boolean' },
                votes: { type: 'boolean' },
              },
            },
          },
          withoutAccount: { type: 'integer', description: 'Of the membership alone: how many the organization has on its list who have made no account yet.' },
        },
      },
    },
  }
  const uid = { type: 'string', pattern: '^[\\w.:-]{1,100}$', description: 'What the decision goes by, whichever way it is put right.' }
  const revision = { type: 'integer', minimum: 1, description: 'Higher each time the decision is put right. One that is not higher than the last changes nothing.' }
  const meeting = {
    type: 'object',
    required: ['body', 'name', 'heldOn', 'url'],
    properties: {
      body: roster.properties.spec.properties.body,
      name: { type: 'string', maxLength: 200, examples: ['Annual meeting'] },
      heldOn: { type: 'string', format: 'date' },
      url: { type: 'string', format: 'uri', description: 'Where its minutes are, at the service that sends this.' },
    },
  }
  const accounts = (description: string) => ({ type: 'array', maxItems: 1000, items: { type: 'string', minLength: 1, maxLength: 255 }, description })
  const result = {
    type: 'object',
    required: ['apiVersion', 'kind', 'spec'],
    properties: {
      apiVersion: { const: 'members.fairgarden.org/v1alpha1' },
      kind: { const: 'CommitteeResult' },
      spec: {
        type: 'object',
        additionalProperties: false,
        required: ['uid', 'revision', 'meeting', 'committee'],
        properties: {
          uid,
          revision,
          meeting,
          committee: { type: 'object', required: ['name'], properties: { id: { type: 'string', description: 'What the organization’s documents have it by, where they do.' }, name: { type: 'string', maxLength: 200 } } },
          created: { const: true, description: 'The meeting created it.' },
          joined: accounts('Who is on it from then on, each by their account at the id service.'),
          left: accounts('Who no longer is.'),
        },
      },
      status: {
        type: 'object',
        readOnly: true,
        required: ['revision', 'notMembers', 'committee'],
        properties: {
          revision: { type: 'integer', description: 'The one that holds: a higher one, where that was told before.' },
          notMembers: { type: 'array', items: { type: 'string' }, description: 'Whom it names who are no members here. It holds for them once they are.' },
          committee: { type: 'object', properties: { id: { type: 'string', description: 'What it goes by here: `committee:` and this is who a roster is asked about.' }, name: { type: 'string' } } },
          reason: { const: 'NobodyLeft', description: 'There where it took the last one off a committee who could let people in by it. It is done all the same, and `message` says what to do.' },
          message: { type: 'string', description: 'For whoever runs the meeting, in the language of `Accept-Language`.' },
        },
      },
    },
  }
  const action = { type: 'string', enum: ['accept-applicant', 'put-on-hold', 'take-off-hold', 'end-membership', 'change-tier'] }
  const actions = {
    type: 'object',
    required: ['apiVersion', 'kind', 'items'],
    properties: {
      apiVersion: { const: 'members.fairgarden.org/v1alpha1' },
      kind: { const: 'MeetingActionList' },
      metadata: { type: 'object' },
      items: {
        type: 'array',
        description: 'None where the organization has no documents that say whose it is.',
        items: {
          type: 'object',
          required: ['id', 'title', 'undo', 'asks'],
          properties: {
            id: action,
            title: { type: 'string', description: 'In the language of `Accept-Language`, as is all that people read here.', examples: ['Accept somebody as a member'] },
            undo: { type: 'boolean', description: 'Whether it can be put back as it was. Where it can’t, it waits until the minutes are approved.' },
            asks: {
              type: 'array',
              items: {
                type: 'object',
                required: ['name', 'kind', 'title'],
                properties: {
                  name: { type: 'string', description: 'What its answer goes by in `values`. One that starts with `fact.` is asked by the organization’s documents.', examples: ['applicant', 'fact.came-to-a-meeting'] },
                  kind: { enum: ['person', 'position', 'committee', 'amount', 'date', 'words', 'one-of'], description: 'A person is given by their account at the id service.' },
                  title: { type: 'string' },
                  options: { type: 'array', description: 'For `one-of`.', items: { type: 'object', required: ['value', 'title'], properties: { value: { type: 'string' }, title: { type: 'string' } } } },
                  unit: { type: 'string', description: 'What an amount is of.', examples: ['hours'] },
                  help: { type: 'string' },
                  optional: { const: true, description: 'It can be left out. What the documents turn out to need besides is said in the answer to the decision.' },
                },
              },
            },
          },
        },
      },
    },
  }
  const count = { type: 'integer', minimum: 0 }
  const decision = {
    type: 'object',
    required: ['apiVersion', 'kind', 'spec'],
    properties: {
      apiVersion: { const: 'members.fairgarden.org/v1alpha1' },
      kind: { const: 'MeetingResult' },
      spec: {
        type: 'object',
        additionalProperties: false,
        required: ['uid', 'revision', 'meeting', 'action'],
        properties: {
          uid,
          revision,
          meeting,
          action,
          values: { type: 'object', maxProperties: 100, additionalProperties: { type: ['string', 'number'] }, description: 'What the action asks for, each by its `name`. With none, it was not decided after all, and what was done is put back.' },
          vote: { type: 'object', required: ['for', 'against', 'present', 'entitled'], properties: { for: count, against: count, present: count, entitled: count }, description: 'Only where it was counted: `for` and `against` together no more than `present`, and `present` no more than `entitled`.' },
          approved: { type: 'boolean', default: false, description: 'The minutes are approved. What can’t be undone is done then, and nothing changes any more.' },
        },
      },
      status: {
        type: 'object',
        readOnly: true,
        required: ['revision', 'state'],
        properties: {
          revision: { type: 'integer', description: 'The one that holds.' },
          state: { enum: ['Done', 'Waiting', 'Refused'] },
          reason: {
            enum: ['AlreadySo', 'NobodyLeft', 'MinutesNotApproved', 'NotTheirsToDecide', 'DocumentsSayNo', 'NotAllSaid', 'VoteNotCounted', 'NotCarried', 'NotWaiting', 'StillChanging', 'AddressUnproven', 'NotAMember', 'OnHold', 'Lapsed', 'ChangedSince', 'CannotBeUndone'],
            description: '`AlreadySo` is of what is done, and `MinutesNotApproved` of what waits. `NobodyLeft` is of either: with it, nobody is left who can let people in, and `message` says what to do. The rest are why it is refused.',
          },
          message: { type: 'string', description: 'The reason in words for people, in the language of `Accept-Language`.' },
          by: { type: 'array', description: 'The policies that said no.', items: { type: 'object', required: ['policy', 'title'], properties: { policy: { type: 'string' }, title: { type: 'string' } } } },
        },
      },
    },
  }
  return Response.json({
    openapi: '3.1.0',
    info: {
      title: 'Members API',
      version: 'v1alpha1',
      description: 'What the members service answers. Resources follow Kubernetes API conventions.',
    },
    servers: [{ url }],
    paths: {
      '/api/v1alpha1/claimsreviews': {
        post: {
          operationId: 'createClaimsReview',
          summary: 'Supply the membership claims for a person',
          description:
            'Called by the id service when a person shares the `membership` scope with a service, or is shown what they would share.',
          security: [{ idService: [] }],
          requestBody: { required: true, content: { 'application/json': { schema: review } } },
          responses: {
            200: { description: 'The review, answered', content: { 'application/json': { schema: review } } },
            default: { description: 'An error', content: { 'application/json': { schema: statusSchema } } },
          },
          'x-kubernetes-action': 'create',
          'x-kubernetes-group-version-kind': { group: 'id.fairgarden.org', version: 'v1alpha1', kind: 'ClaimsReview' },
        },
      },
      '/api/v1alpha1/policies/{name}/bundle': {
        get: {
          operationId: 'readPolicyBundle',
          summary: 'Download the organization’s policy on membership',
          description:
            'What members goes by on who may join and what a member is, as an Open Policy Agent bundle: any `opa` reads it, so anyone can check a decision for themselves. What the organization keeps to itself is left out. `current`, or the revision in force.',
          security: [],
          parameters: [{ name: 'name', in: 'path', required: true, schema: { type: 'string' } }],
          responses: {
            200: { description: 'The bundle', content: { 'application/gzip': {} } },
            default: { description: 'An error', content: { 'application/json': { schema: statusSchema } } },
          },
          'x-kubernetes-action': 'get',
          'x-kubernetes-group-version-kind': { group: 'policy.fairgarden.org', version: 'v1alpha1', kind: 'PolicyBundle' },
        },
      },
      '/api/v1alpha1/policydeliveries': {
        post: {
          operationId: 'createPolicyDelivery',
          summary: 'Say which version of the organization’s policy is in force',
          description:
            'Called by procedure when something is adopted. Members fetches the policy from there, with the same token, and answers once it has kept it.',
          security: [{ procedure: [] }],
          requestBody: { required: true, content: { 'application/json': { schema: delivery } } },
          responses: {
            200: { description: 'What members has now, in `response`', content: { 'application/json': { schema: delivery } } },
            default: { description: 'An error', content: { 'application/json': { schema: statusSchema } } },
          },
          'x-kubernetes-action': 'create',
          'x-kubernetes-group-version-kind': { group: 'policy.fairgarden.org', version: 'v1alpha1', kind: 'PolicyDelivery' },
        },
      },
      '/api/v1alpha1/securityevents': {
        post: {
          operationId: 'receiveSecurityEvent',
          summary: 'Say that somebody’s sessions are over, or what they share has changed',
          description:
            'Called by the id service, with a security event as RFC 8935 pushes them: CAEP’s `session-revoked`, of all of somebody’s sessions or those of one sign-in, or `token-claims-change`, with what they let this service know now. Taken twice, it is the same as once.',
          security: [],
          requestBody: { required: true, content: { 'application/secevent+jwt': { schema: { type: 'string', description: 'A JWT, signed with a key that the id service publishes; typ secevent+jwt, and this site’s members URL as its audience.' } } } },
          responses: {
            202: { description: 'Taken' },
            400: { description: 'Not one to take, with why in `err`', content: { 'application/json': { schema: { type: 'object', properties: { err: { type: 'string' }, description: { type: 'string' } } } } } },
            default: { description: 'It could not be taken just now, and is to be sent again', content: { 'application/json': { schema: statusSchema } } },
          },
        },
      },
      '/api/v1alpha1/notices': {
        post: {
          operationId: 'createNotice',
          summary: 'Have every member told of something, by email',
          description:
            'Called by procedure, such as for a change to the bylaws that members vote on. It goes to everybody who is a member and not on hold, in the language they read, and nobody can turn it off. Procedure is told how many that is, and never who. Ask again with the same `spec.idempotencyKey` for as long as `status.phase` is `Sending`. Whoever has theirs on paper is waited for until somebody has mailed it. After two weeks it goes to nobody else.',
          security: [{ noticeFromProcedure: [] }],
          requestBody: { required: true, content: { 'application/json': { schema: notice } } },
          responses: {
            200: { description: 'What became of it: `Sent`, as of `status.sentAt`, or `Failed`', content: { 'application/json': { schema: notice } } },
            202: { description: 'It is on its way: ask again', content: { 'application/json': { schema: notice } } },
            501: { description: 'No service delivers email here', content: { 'application/json': { schema: statusSchema } } },
            503: { description: 'The service that delivers email can’t be asked now: ask again', content: { 'application/json': { schema: statusSchema } } },
            default: { description: 'An error', content: { 'application/json': { schema: statusSchema } } },
          },
          'x-kubernetes-action': 'create',
          'x-kubernetes-group-version-kind': { group: 'members.fairgarden.org', version: 'v1alpha1', kind: 'Notice' },
        },
      },
      '/api/v1alpha1/availabilityreviews': {
        post: {
          operationId: 'createAvailabilityReview',
          summary: 'Ask how many of some members are free, and when',
          description:
            'Called by meetings, or by procedure, to plan a meeting or a work day. It is answered with a map of the week and the best times there are, and never with who. Fewer than three answers are no map, and neither is one that would come down to what fewer than three people said, however the maps of the past seven days are added up with it and taken away.',
          security: [{ service: [] }],
          requestBody: { required: true, content: { 'application/json': { schema: availability } } },
          responses: {
            200: { description: 'The review, answered in `status`', content: { 'application/json': { schema: availability } } },
            default: { description: 'An error', content: { 'application/json': { schema: statusSchema } } },
          },
          'x-kubernetes-action': 'create',
          'x-kubernetes-group-version-kind': { group: 'members.fairgarden.org', version: 'v1alpha1', kind: 'AvailabilityReview' },
        },
      },
      '/api/v1alpha1/committeeresults': {
        post: {
          operationId: 'createCommitteeResult',
          summary: 'Say what a meeting decided of who is on a committee',
          description:
            'Called by meetings alone, once a decision holds: that a committee was created, who joined it and who left it. The same `uid` with a higher `revision` takes the place of all that was said of it before; an older one, or the same again, changes nothing.',
          security: [{ service: [] }],
          parameters: [{ name: 'Accept-Language', in: 'header', schema: { type: 'string' } }],
          requestBody: { required: true, content: { 'application/json': { schema: result } } },
          responses: {
            200: { description: 'Taken, or known already, with what holds in `status`', content: { 'application/json': { schema: result } } },
            422: {
              description: 'Not done, with why in `reason`: `NotTheirsToDecide`, where whoever met can’t decide it by the organization’s documents; `NamedAsOffice`, where the committee has the name of an office; `CommitteeOver`, where the documents no longer have it; or `Invalid`',
              content: { 'application/json': { schema: statusSchema } },
            },
            503: { description: 'The organization’s documents can’t be read just now. Send it again', content: { 'application/json': { schema: statusSchema } } },
            default: { description: 'An error', content: { 'application/json': { schema: statusSchema } } },
          },
          'x-kubernetes-action': 'create',
          'x-kubernetes-group-version-kind': { group: 'members.fairgarden.org', version: 'v1alpha1', kind: 'CommitteeResult' },
        },
      },
      '/api/v1alpha1/meetingactions': {
        get: {
          operationId: 'listMeetingActions',
          summary: 'Ask what a meeting can have members do',
          description:
            'Called by meetings alone. Only what the organization’s documents let whoever meets decide, and nothing that nobody can do here by hand. Who meets is in the token, as `body`, and never in the address. Somebody who is waiting to join is listed only for those who may know.',
          security: [{ meetings: [] }],
          parameters: [{ name: 'Accept-Language', in: 'header', schema: { type: 'string' } }],
          responses: {
            200: { description: 'What there is', content: { 'application/json': { schema: actions } } },
            503: { description: 'The organization’s documents can’t be read just now. Ask again', content: { 'application/json': { schema: statusSchema } } },
            default: { description: 'An error', content: { 'application/json': { schema: statusSchema } } },
          },
          'x-kubernetes-action': 'list',
          'x-kubernetes-group-version-kind': { group: 'members.fairgarden.org', version: 'v1alpha1', kind: 'MeetingAction' },
        },
      },
      '/api/v1alpha1/meetingresults': {
        post: {
          operationId: 'createMeetingResult',
          summary: 'Say what a meeting decided that members does',
          description:
            'Called by meetings alone. Members asks the documents that are in force whether whoever met may decide it, with the vote there was, and does it or says why not. The same `uid` with a higher `revision` takes the place of what was said of it before, all of it or nothing; an older one, or the same again, changes nothing.',
          security: [{ meetings: [] }],
          parameters: [{ name: 'Accept-Language', in: 'header', schema: { type: 'string' } }],
          requestBody: { required: true, content: { 'application/json': { schema: decision } } },
          responses: {
            200: { description: 'What became of it, in `status`: also where it is refused', content: { 'application/json': { schema: decision } } },
            422: { description: 'It is not written as it should be, with why in `message`', content: { 'application/json': { schema: statusSchema } } },
            503: { description: 'The organization’s documents can’t be read just now. Nothing changed. Send it again', content: { 'application/json': { schema: statusSchema } } },
            default: { description: 'An error', content: { 'application/json': { schema: statusSchema } } },
          },
          'x-kubernetes-action': 'create',
          'x-kubernetes-group-version-kind': { group: 'members.fairgarden.org', version: 'v1alpha1', kind: 'MeetingResult' },
        },
      },
      '/api/v1alpha1/rosterreviews': {
        post: {
          operationId: 'createRosterReview',
          summary: 'Ask who sits on a committee, the board or another body, or is a member',
          description:
            'Called by meetings, or by procedure. By the organization’s documents, or else by what the roles are called; with who runs it, who keeps its minutes and who has a vote.',
          security: [{ service: [] }],
          requestBody: { required: true, content: { 'application/json': { schema: roster } } },
          responses: {
            200: { description: 'The review, answered in `status`', content: { 'application/json': { schema: roster } } },
            default: { description: 'An error', content: { 'application/json': { schema: statusSchema } } },
          },
          'x-kubernetes-action': 'create',
          'x-kubernetes-group-version-kind': { group: 'members.fairgarden.org', version: 'v1alpha1', kind: 'RosterReview' },
        },
      },
      '/api/v1alpha1/keyrotations': {
        post: {
          operationId: 'createKeyRotation',
          summary: 'Replace the keys members signs in to the id service with, before their time',
          description:
            'This site’s, or every site’s. The next is made when somebody next signs in, published for a day and then used; with `spec.retire`, for keys that may have leaked, they are gone at once. Authorized by `FG_OPERATOR_TOKEN`, each value of which works once.',
          security: [{ operator: [] }],
          requestBody: { required: true, content: { 'application/json': { schema: rotation } } },
          responses: {
            201: { description: 'Replaced, in `status.replaced`', content: { 'application/json': { schema: rotation } } },
            default: { description: 'An error', content: { 'application/json': { schema: statusSchema } } },
          },
          'x-kubernetes-action': 'create',
          'x-kubernetes-group-version-kind': { group: 'members.fairgarden.org', version: 'v1alpha1', kind: 'KeyRotation' },
        },
      },
    },
    components: {
      securitySchemes: {
        operator: {
          type: 'http',
          scheme: 'bearer',
          description: 'The deployment’s `FG_OPERATOR_TOKEN`: a random value set by whoever runs it, which works once.',
        },
        procedure: {
          type: 'http',
          scheme: 'bearer',
          bearerFormat: 'JWT',
          description: 'Signed by procedure, for this site’s members URL; typ fg-policy-delivery+jwt.',
        },
        service: {
          type: 'http',
          scheme: 'bearer',
          bearerFormat: 'JWT',
          description: 'Signed by meetings or procedure with the key it signs in to the id service with, for this site’s members URL; typ fg-availability+jwt, fg-roster+jwt or fg-committee+jwt, two minutes at most, with the SHA-256 of the body in base64url as `digest`.',
        },
        meetings: {
          type: 'http',
          scheme: 'bearer',
          bearerFormat: 'JWT',
          description:
            'Signed by meetings with the key it signs in to the id service with, for this site’s members URL; typ fg-action+jwt, two minutes at most. Its `digest` is the SHA-256, in base64url, of the body, or of `meetingactions` where there is none. For the list, `body` is who meets; for a decision, `sub` is its `uid`.',
        },
        noticeFromProcedure: {
          type: 'http',
          scheme: 'bearer',
          bearerFormat: 'JWT',
          description: 'Signed by procedure, for this site’s members URL; typ fg-notice+jwt, with the SHA-256 of the body in `digest`, in base64url.',
        },
        idService: {
          type: 'http',
          scheme: 'bearer',
          bearerFormat: 'JWT',
          description: `Signed by ${issuer}; typ fg-claims-review+jwt, audience this service's client ID.`,
        },
      },
    },
  })
}
