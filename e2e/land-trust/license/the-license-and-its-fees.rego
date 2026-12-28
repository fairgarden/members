# METADATA
# title: The license and its fees
# custom:
#   policy: {facts: [], requirements: []}
package handbook["land-trust"].policies["the-license-and-its-fees"]

import rego.v1

# The land trust that the garden of the browser tests has its land from, and
# what the garden owes it for that: nothing that any member of it does. See
# `E2E_POLICY_PARENT` in serve.ts.

# METADATA
# title: The license and its fees
# entrypoint: true
# custom:
#   kind: statement
#   standard: membership.fairgarden.org/policies/dues
#   binds_followers: true
decision := {"statement": "A licensed garden pays the land trust $100 a year, by May 31.", "terms": {"amount": 100}}
