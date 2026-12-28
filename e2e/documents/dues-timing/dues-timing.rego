# METADATA
# title: When dues are due
# custom:
#   policy:
#     facts:
#       - {id: days-since-joining, type: number, label: the days since they joined, unit: days}
#     requirements:
#       - {id: month, condition: {match: all, tests: [{fact: days-since-joining, compare: at-least, to: {number: 30}}]}, reason: Dues are due 30 days after joining.}
package handbook["maple-street-community-garden"].policies["dues-timing"]

import rego.v1

# Laid over examples/admission for the browser tests: a garden with dues, much as
# the procedure service writes them. See `E2E_POLICY_MORE` in serve.ts.

# METADATA
# title: When dues are due
# entrypoint: true
# custom:
#   kind: permission
#   standard: membership.fairgarden.org/policies/dues-timing
decision := {"allow": count(missing) + count(reasons) == 0, "reasons": reasons, "missing": missing}

missing := [fact | some fact in ["days-since-joining"]; not fact in object.keys(input.facts)]

reasons["month"] := "Dues are due 30 days after joining." if input.facts["days-since-joining"] < 30
