# METADATA
# title: Renewing a license
# custom:
#   policy:
#     facts:
#       - {id: days-before-expiry, type: number, label: the days before the license ends, unit: days}
#     requirements:
#       - {id: notice, condition: {match: all, tests: [{fact: days-before-expiry, compare: at-least, to: {number: 60}}]}, reason: A license is renewed at least 60 days before it ends.}
package handbook["land-trust"].policies["renewing-a-license"]

import rego.v1

# The land trust that the garden of the browser tests has its land from, and
# what the garden owes it for that: nothing that any member of it does. See
# `E2E_POLICY_PARENT` in serve.ts.

# METADATA
# title: Renewing a license
# entrypoint: true
# custom:
#   kind: permission
#   standard: membership.fairgarden.org/policies/renewal
#   binds_followers: true
decision := {"allow": count(missing) + count(reasons) == 0, "reasons": reasons, "missing": missing}

missing := [fact | some fact in ["days-before-expiry"]; not fact in object.keys(input.facts)]

reasons["notice"] := "A license is renewed at least 60 days before it ends." if input.facts["days-before-expiry"] < 60
