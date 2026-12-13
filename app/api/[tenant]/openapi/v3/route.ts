import { resolveSite } from '@fairgarden/members/lib/site'

// The OpenAPI 3.1 document for this service's API on a site: the claims
// reviews the site's id service sends, whose schema is the id service's own,
// referenced rather than copied so the two cannot drift; and replacing the keys
// members signs in to it with.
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
