# METADATA
# title: Renewing a membership
# custom:
#   policy:
#     facts:
#       - {id: days-before-expiry, type: number, label: the days before it ends, unit: days}
#     requirements:
#       - {id: notice, condition: {match: all, tests: [{fact: days-before-expiry, compare: at-least, to: {number: 30}}]}, reason: A membership is renewed at least 30 days before it ends.}
package handbook["maple-street-community-garden"].policies["renewal"]

import rego.v1

# Laid over examples/admission for the browser tests: a garden with dues, much as
# the procedure service writes them. See `E2E_POLICY_MORE` in serve.ts.

# METADATA
# title: Renewing a membership
# entrypoint: true
# custom:
#   kind: permission
#   standard: membership.fairgarden.org/policies/renewal
decision := {"allow": count(missing) + count(reasons) == 0, "reasons": reasons, "missing": missing}

missing := [fact | some fact in ["days-before-expiry"]; not fact in object.keys(input.facts)]

reasons["notice"] := "A membership is renewed at least 30 days before it ends." if input.facts["days-before-expiry"] < 30
