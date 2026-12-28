# METADATA
# title: When dues are collected
# custom:
#   policy:
#     facts:
#       - {id: in-collection-month, type: yes-no, label: it is March}
#       - {id: arranged-otherwise, type: yes-no, label: something else was arranged}
#     requirements:
#       - {id: march, condition: {match: any, tests: [{fact: in-collection-month, is: true}, {fact: arranged-otherwise, is: true}]}, reason: "Dues are collected in March, unless other arrangements are made."}
package handbook["maple-street-community-garden"].policies["dues-collection"]

import rego.v1

# Laid over examples/admission for the browser tests: a garden with dues, much as
# the procedure service writes them. See `E2E_POLICY_MORE` in serve.ts.

# METADATA
# title: When dues are collected
# entrypoint: true
# custom:
#   kind: permission
#   standard: membership.fairgarden.org/policies/dues-collection
decision := {"allow": count(missing) + count(reasons) == 0, "reasons": reasons, "missing": missing}

missing := [fact | some fact in ["in-collection-month", "arranged-otherwise"]; not fact in object.keys(input.facts)]

reasons["march"] := "Dues are collected in March, unless other arrangements are made." if {
	count(missing) == 0
	not input.facts["in-collection-month"]
	not input.facts["arranged-otherwise"]
}
