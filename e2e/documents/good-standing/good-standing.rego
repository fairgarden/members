# METADATA
# title: A member in good standing
# custom:
#   policy:
#     facts:
#       - {id: dues-paid, type: yes-no, label: this year's dues are paid}
#       - {id: dues-waived, type: yes-no, label: the dues were waived}
#       - {id: member-hours, type: number, label: the time the member has volunteered in the past 12 months, unit: hours}
#       - {id: takes-part, type: yes-no, label: they take part in the life of the garden}
#     requirements:
#       - {id: dues, condition: {match: any, tests: [{fact: dues-paid, is: true}, {fact: dues-waived, is: true}]}, reason: "This year's dues are not paid yet. If they are hard to pay, ask."}
#       - {id: hours, condition: {match: all, tests: [{fact: member-hours, compare: at-least, to: {number: 6}}]}, reason: A member gives 6 hours in 12 months.}
#       - {id: part, condition: {match: all, tests: [{fact: takes-part, is: true}]}, reason: A member takes part in the life of the garden.}
package handbook["maple-street-community-garden"].policies["good-standing"]

import rego.v1

# Laid over examples/admission for the browser tests: a garden with dues, much as
# the procedure service writes them. See `E2E_POLICY_MORE` in serve.ts.

# METADATA
# title: A member in good standing
# entrypoint: true
# custom:
#   kind: permission
#   standard: membership.fairgarden.org/policies/good-standing
decision := {"allow": count(missing) + count(reasons) == 0, "reasons": reasons, "missing": missing}

missing := [fact | some fact in ["dues-paid", "dues-waived", "member-hours", "takes-part"]; not fact in object.keys(input.facts)]

reasons["dues"] := "This year's dues are not paid yet. If they are hard to pay, ask." if {
	count(missing) == 0
	not input.facts["dues-paid"]
	not input.facts["dues-waived"]
}

reasons["hours"] := "A member gives 6 hours in 12 months." if {
	count(missing) == 0
	input.facts["member-hours"] < 6
}

reasons["part"] := "A member takes part in the life of the garden." if {
	count(missing) == 0
	not input.facts["takes-part"]
}
