# METADATA
# title: Who keeps the dues
package handbook["maple-street-community-garden"].policies["dues-keeping"]

import rego.v1

# Laid over examples/admission for the browser tests: a garden with dues, much as
# the procedure service writes them. See `E2E_POLICY_MORE` in serve.ts.

# METADATA
# title: Who keeps the dues
# entrypoint: true
# custom:
#   kind: permission
#   standard: membership.fairgarden.org/policies/dues-keeping
decision := {"allow": allow, "reasons": {}, "missing": []}

default allow := false

allow if "Treasurer" in input.facts.roles
