# METADATA
# title: "Becoming a member"
# description: >-
#   Members decide together how the group is run, so the group should know them,
#   and they the group, before they join.
# related_resources:
#   - ref: "file://./page.md"
#     description: "The words it is read from, as adopted: binding"
#   - ref: "file://./comments.md#becoming-a-member"
#     description: "How it reads them, and why: not binding"
# custom:
#   policy:
#     id: "becoming-a-member"
#     title: "Becoming a member"
#     comments: "file://./comments.md#becoming-a-member"
#     kind: "permission"
#     topic: "membership"
#     subject: "An applicant"
#     action: "become a member"
#     facts:
#       - id: "is-who-it-is-for"
#         type: "yes-no"
#         label: "they live in Minneapolis"
#         negative: "it is for others than them"
#       - id: "applicant-hours"
#         type: "number"
#         label: "the time the applicant has volunteered"
#         unit: "hours"
#       - id: "vouched-by-member"
#         type: "yes-no"
#         label: "a member has vouched for the applicant"
#         negative: "no member has vouched for the applicant"
#     requirements:
#       - id: "one-of-them"
#         condition:
#           match: "all"
#           tests: [{fact: "is-who-it-is-for", is: true}]
#         reason: "Somebody can belong only if they live in Minneapolis."
#       - id: "volunteered"
#         condition:
#           match: "all"
#           tests:
#             - {fact: "applicant-hours", compare: "at-least", to: {number: 2}}
#         reason: "Volunteer a few more hours first,
#           so you and the group get to know each other."
#       - id: "vouched"
#         condition:
#           match: "all"
#           tests: [{fact: "vouched-by-member", is: true}]
#         reason: "Ask a member who knows you to vouch for you."
package handbook["maple-street-community-garden"].policies["becoming-a-member"]

import rego.v1

# METADATA
# title: "Becoming a member"
# description: >-
#   An applicant may become a member only if all of these are true:
#
#   (a) they live in Minneapolis;
#
#   (b) the time the applicant has volunteered is at least 2 hours;
#
#   (c) a member has vouched for the applicant.
# entrypoint: true
# custom:
#   kind: permission
#   topic: "membership"
#   facts:
#     - "is-who-it-is-for"
#     - "applicant-hours"
#     - "vouched-by-member"
#   standard: "membership.fairgarden.org/policies/joining"
decision := {"allow": allow, "reasons": reasons, "missing": missing}

# What it was told, each fact only in a form it can use:
# true or false for a yes or no, a number for a number or an amount,
# and one of the choices for a choice. Anything else is as good as not told.
# is-who-it-is-for: whether they live in Minneapolis; true or false
# applicant-hours: the time the applicant has volunteered; a number of hours
# vouched-by-member: whether a member has vouched for the applicant;
# true or false
told_fact("is-who-it-is-for") := input.facts["is-who-it-is-for"] if is_boolean(input.facts["is-who-it-is-for"])

told_fact("applicant-hours") := input.facts["applicant-hours"] if is_number(input.facts["applicant-hours"])

told_fact("vouched-by-member") := input.facts["vouched-by-member"] if is_boolean(input.facts["vouched-by-member"])

fact_pairs contains [id, value] if {
	some id in ["is-who-it-is-for", "applicant-hours", "vouched-by-member"]
	value := told_fact(id)
}

facts[id] := value if some [id, value] in fact_pairs

told := object.keys(facts)

# Facts it was not told, or not in a form it can use.
# With any of them, the answer is no.
missing := [id | some id in ["is-who-it-is-for", "applicant-hours", "vouched-by-member"]; not id in told]

default allow := false

# Yes only when every fact is known and no requirement stands in the way.
allow if {
	count(missing) == 0
	count(reasons) == 0
}

# (a) they live in Minneapolis
met contains "one-of-them" if facts["is-who-it-is-for"] == true

# (b) the time the applicant has volunteered is at least 2 hours
met contains "volunteered" if facts["applicant-hours"] >= 2

# (c) a member has vouched for the applicant
met contains "vouched" if facts["vouched-by-member"] == true

# Once every fact is known, each requirement with a reason that is neither met
# nor waived stands in the way.
failing contains id if {
	count(missing) == 0
	some id, _ in reason_words
	not id in met
}

# What each requirement that stands in the way says.
reasons[id] := reason_words[id] if some id in failing

# Each requirement’s reason, in words.
# METADATA
# custom:
#   reason_words:
#     "one-of-them": "Somebody can belong only if they live in Minneapolis."
#     volunteered: "Volunteer a few more hours first,
#       so you and the group get to know each other."
#     vouched: "Ask a member who knows you to vouch for you."
reason_words := said.custom.reason_words if said := rego.metadata.rule()
