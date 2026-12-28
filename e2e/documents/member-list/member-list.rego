package handbook["maple-street-community-garden"].policies["member-list"]

import rego.v1

# Laid over examples/admission for the browser tests: a garden that shows its
# list of members to fewer of them than all. See `E2E_POLICY_MORE` in serve.ts.

# METADATA
# title: Who sees the list of members
# description: A member sees the list of members once their probation is over.
# entrypoint: true
# custom:
#   kind: permission
#   standard: membership.fairgarden.org/policies/member-list
decision := {"allow": count(reasons) == 0, "reasons": reasons, "missing": []}

reasons["settled"] := "Their probation is over." if input.facts["on-probation"]
