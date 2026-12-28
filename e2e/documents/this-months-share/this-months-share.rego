# METADATA
# title: A member's share this month
# custom:
#   policy:
#     facts:
#       - id: in-season
#         type: yes-no
#         label: it is the season
#       - id: worked-this-month
#         type: number
#         label: the hours of other work they have given this month
#         unit: hours
#     requirements:
#       - id: work
#         condition: {match: all, tests: [{fact: worked-this-month, compare: at-least, to: {number: 2}}]}
#         unless: {match: all, tests: [{fact: in-season, is: false}]}
#         reason: In the season, each member gives 2 hours a month of other work.
package handbook["maple-street-community-garden"].policies["this-months-share"]

import rego.v1

# Laid over examples/admission for the browser tests: what a member gives in a
# month goes by the season, which Members does not know.

# METADATA
# title: A member's share this month
# entrypoint: true
# custom:
#   kind: permission
#   standard: membership.fairgarden.org/policies/monthly-contribution
decision := {"allow": allow, "reasons": reasons, "missing": missing}

facts := ["in-season", "worked-this-month"]

missing := [fact | some fact in facts; not fact in object.keys(input.facts)]

default allow := false

allow if {
	count(missing) == 0
	count(reasons) == 0
}

reasons["work"] := "In the season, each member gives 2 hours a month of other work." if {
	count(missing) == 0
	input.facts["in-season"]
	input.facts["worked-this-month"] < 2
}
