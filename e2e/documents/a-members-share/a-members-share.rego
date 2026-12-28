# METADATA
# title: A member's share of the work
# custom:
#   policy:
#     facts:
#       - id: scheduled-hours
#         type: number
#         label: the hours they have kept the space open this year
#         unit: hours
#       - id: work-hours
#         type: number
#         label: the hours of other work they have given this year
#         unit: hours
#       - id: on-a-committee
#         type: yes-no
#         label: they are on a committee
#     requirements:
#       - id: open-hours
#         condition: {match: all, tests: [{fact: scheduled-hours, compare: at-least, to: {number: 5}}]}
#         reason: Each member keeps the garden open 5 hours a year.
#       - id: work-hours
#         condition: {match: all, tests: [{fact: work-hours, compare: at-least, to: {number: 10}}]}
#         reason: Each member gives 10 hours a year of other work.
#       - id: committee
#         condition: {match: all, tests: [{fact: on-a-committee, is: true}]}
#         reason: Each member is on a committee.
#       - id: spare
#         condition: {match: any, tests: [{fact: work-hours, compare: at-least, to: {number: 20}}, {fact: on-a-committee, is: true}]}
#         reason: Each member gives 20 hours of other work, unless they are on a committee.
package handbook["maple-street-community-garden"].policies["a-members-share"]

import rego.v1

# Laid over examples/admission for the browser tests: a garden that asks its
# members for hours, and for something Members does not keep, much as the
# procedure service writes it. See `E2E_POLICY_MORE` in serve.ts.

# METADATA
# title: A member's share of the work
# entrypoint: true
# custom:
#   kind: permission
#   standard: membership.fairgarden.org/policies/contribution
decision := {"allow": allow, "reasons": reasons, "missing": missing}

facts := ["scheduled-hours", "work-hours", "on-a-committee"]

missing := [fact | some fact in facts; not fact in object.keys(input.facts)]

default allow := false

allow if {
	count(missing) == 0
	count(reasons) == 0
}

reasons[requirement] := words if {
	count(missing) == 0
	some requirement, words in stands_in_the_way
}

stands_in_the_way["open-hours"] := "Each member keeps the garden open 5 hours a year." if input.facts["scheduled-hours"] < 5

stands_in_the_way["work-hours"] := "Each member gives 10 hours a year of other work." if input.facts["work-hours"] < 10

stands_in_the_way["committee"] := "Each member is on a committee." if not input.facts["on-a-committee"]

stands_in_the_way["spare"] := "Each member gives 20 hours of other work, unless they are on a committee." if {
	input.facts["work-hours"] < 20
	not input.facts["on-a-committee"]
}
