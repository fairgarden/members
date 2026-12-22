import { resolveSite } from '@fairgarden/members/lib/site'

// The OpenAPI 3.1 document for this service's API on a site: the claims
// reviews the site's id service sends, whose schema is the id service's own,
// referenced rather than copied so the two cannot drift; the organization's
// policy, which procedure delivers, and which anyone can have as far as it is
// members' own; and replacing the keys members signs in
// with.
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
          summary: 'Download the policy members goes by',
          description:
            'The rules members decides by, and whatever those go by, as an Open Policy Agent bundle: any `opa` reads it, so anyone can check a decision for themselves. What is kept in a private repository, or was adopted since on a dashboard, is left out. `current`, or the revision in force.',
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
