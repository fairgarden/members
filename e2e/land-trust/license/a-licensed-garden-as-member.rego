# METADATA
# title: A licensed garden as a member of the land trust
# custom:
#   policy:
#     facts:
#       - {id: license-signed, type: yes-no, label: the garden's license is signed}
#     requirements:
#       - {id: license, condition: {match: all, tests: [{fact: license-signed, is: true}]}, reason: The garden has no license signed this year.}
package handbook["land-trust"].policies["a-licensed-garden-as-member"]

import rego.v1

# The land trust that the garden of the browser tests has its land from, and
# what the garden owes it for that: nothing that any member of it does. See
# `E2E_POLICY_PARENT` in serve.ts.

# METADATA
# title: A licensed garden as a member of the land trust
# entrypoint: true
# custom:
#   kind: permission
#   standard: membership.fairgarden.org/policies/good-standing
#   binds_followers: true
decision := {"allow": count(missing) + count(reasons) == 0, "reasons": reasons, "missing": missing}

missing := [fact | some fact in ["license-signed"]; not fact in object.keys(input.facts)]

reasons["license"] := "The garden has no license signed this year." if input.facts["license-signed"] == false
