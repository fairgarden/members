// Kubernetes-style discovery: every resource, and the verbs each takes.
export const GET = () =>
  Response.json({
    apiVersion: 'v1',
    kind: 'APIResourceList',
    groupVersion: 'members.fairgarden.org/v1alpha1',
    resources: [
      {
        name: 'claimsreviews',
        singularName: 'claimsreview',
        namespaced: false,
        group: 'id.fairgarden.org',
        version: 'v1alpha1',
        kind: 'ClaimsReview',
        verbs: ['create'],
      },
      {
        name: 'policies/bundle',
        singularName: '',
        namespaced: false,
        group: 'policy.fairgarden.org',
        version: 'v1alpha1',
        kind: 'PolicyBundle',
        verbs: ['get'],
      },
      {
        name: 'policydeliveries',
        singularName: 'policydelivery',
        namespaced: false,
        group: 'policy.fairgarden.org',
        version: 'v1alpha1',
        kind: 'PolicyDelivery',
        verbs: ['create'],
      },
      {
        name: 'keyrotations',
        singularName: 'keyrotation',
        namespaced: false,
        group: 'members.fairgarden.org',
        version: 'v1alpha1',
        kind: 'KeyRotation',
        verbs: ['create'],
      },
      {
        name: 'roleassignments',
        singularName: 'roleassignment',
        namespaced: false,
        group: 'members.fairgarden.org',
        version: 'v1alpha1',
        kind: 'RoleAssignment',
        verbs: ['create'],
      },
    ],
  })
