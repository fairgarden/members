# METADATA
# title: Becoming a member
# description: The club is for its neighbors, and grows by people who know each other.
# related_resources:
#   - ref: "file://./page.md"
#     description: "The words it is read from, as adopted: binding"
# custom:
#   policy:
#     facts:
#       - id: vouched-by-member
#         type: yes-no
#         label: an active member referred them
#       - id: is-who-it-is-for
#         type: yes-no
#         label: they live in Minneapolis
#         help: An address on a letter or a bill is enough.
#       - id: applicant-hours
#         type: number
#         label: the hours they have helped in the garden
#         unit: hours
#     requirements:
#       - id: referred
#         condition: {match: all, tests: [{fact: vouched-by-member, is: true}]}
#         reason: An active member refers them.
#       - id: neighbor
#         condition: {match: all, tests: [{fact: is-who-it-is-for, is: true}]}
#         reason: They live in Minneapolis.
#       - id: helped
#         condition: {match: all, tests: [{fact: applicant-hours, compare: at-least, to: {number: 2}}]}
#         reason: They help in the garden for at least two hours.
package handbook.club.policies.joining

import rego.v1

# One of the club's own bylaws, much as the procedure service writes them: its
# words are on page.md, and are what is binding. It answers the standard on
# joining, so members asks it whether somebody may, asks whoever looks them
# over for what it has to be told, and has it among the terms of membership.

# METADATA
# title: Becoming a member
# description: |-
#   Somebody may become a member only if all of these are true:
#
#   (a) an active member refers them;
#   (b) they live in Minneapolis;
#   (c) they have helped in the garden for at least two hours.
# entrypoint: true
# custom:
#   kind: permission
#   standard: membership.fairgarden.org/policies/joining
decision := {"allow": allow, "reasons": reasons, "missing": missing}

facts := ["vouched-by-member", "is-who-it-is-for", "applicant-hours"]

missing := [fact | some fact in facts; not fact in object.keys(input.facts)]

default allow := false

allow if {
	count(missing) == 0
	count(reasons) == 0
}

# Said once everything is known: until then, what is missing is what is left.
reasons[requirement] := words if {
	count(missing) == 0
	some requirement, words in stands_in_the_way
}

stands_in_the_way["referred"] := "An active member refers them." if not input.facts["vouched-by-member"]

stands_in_the_way["neighbor"] := "They live in Minneapolis." if not input.facts["is-who-it-is-for"]

stands_in_the_way["helped"] := "They help in the garden for at least two hours." if input.facts["applicant-hours"] < 2
