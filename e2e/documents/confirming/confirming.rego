# METADATA
# title: Who lets people in
package handbook["maple-street-community-garden"].policies.confirming

import rego.v1

# Laid over examples/admission for the browser tests: a garden whose treasurer
# keeps the dues, and lets nobody in. See `E2E_POLICY_MORE` in serve.ts.

# METADATA
# title: Who lets people in
# entrypoint: true
# custom:
#   kind: permission
#   standard: membership.fairgarden.org/policies/confirming
decision := {"allow": allow, "reasons": {}, "missing": []}

default allow := false

allow if {
	some role in input.facts.roles
	role in {"Officer", "officer", "officers"}
}
