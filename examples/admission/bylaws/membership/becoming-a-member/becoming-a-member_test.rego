# The examples of Becoming a member, as tests: opa test shows whether the rules
# give the answers the organization says they should.
package handbook["maple-street-community-garden"].tests["becoming-a-member_test"]

import data.handbook["maple-street-community-garden"].policies["becoming-a-member"] as policy
import data.org.fairgarden.membership.policies.joining as standard
import rego.v1

# Example: Someone who has done everything asked
# They live in Minneapolis, the time the applicant has volunteered is 4 hours,
# and a member has vouched for the applicant.
# The answer should be yes.

# METADATA
# title: "Someone who has done everything asked"
# custom:
#   example:
#     id: "ready"
#     title: "Someone who has done everything asked"
#     facts:
#       "is-who-it-is-for": true
#       "applicant-hours": 4
#       "vouched-by-member": true
#     expect: {allow: true}
test_ready if {
	answer := policy.decision with input as {"facts": {
		"is-who-it-is-for": true,
		"applicant-hours": 4,
		"vouched-by-member": true,
	}}
	answer.allow == true
}

# Example: Somebody it is not for
# It is for others than them, the time the applicant has volunteered is 4 hours,
# and a member has vouched for the applicant.
# The answer should be no, because of (a).

# METADATA
# title: "Somebody it is not for"
# custom:
#   example:
#     id: "not-one-of-them"
#     title: "Somebody it is not for"
#     facts:
#       "is-who-it-is-for": false
#       "applicant-hours": 4
#       "vouched-by-member": true
#     expect: {allow: false, because: ["one-of-them"]}
test_not_one_of_them if {
	answer := policy.decision with input as {"facts": {
		"is-who-it-is-for": false,
		"applicant-hours": 4,
		"vouched-by-member": true,
	}}
	answer.allow == false
	answer.missing == []
	object.keys(answer.reasons) == {"one-of-them"}
}

# Example: Has volunteered exactly 2 hours
# They live in Minneapolis, the time the applicant has volunteered is 2 hours,
# and a member has vouched for the applicant.
# The answer should be yes.

# METADATA
# title: "Has volunteered exactly 2 hours"
# custom:
#   example:
#     id: "hours-done"
#     title: "Has volunteered exactly 2 hours"
#     facts:
#       "is-who-it-is-for": true
#       "applicant-hours": 2
#       "vouched-by-member": true
#     expect: {allow: true}
test_hours_done if {
	answer := policy.decision with input as {"facts": {
		"is-who-it-is-for": true,
		"applicant-hours": 2,
		"vouched-by-member": true,
	}}
	answer.allow == true
}

# Example: Keen, but 1 hours in
# They live in Minneapolis, the time the applicant has volunteered is 1 hour,
# and a member has vouched for the applicant.
# The answer should be no, because of (b).

# METADATA
# title: "Keen, but 1 hours in"
# custom:
#   example:
#     id: "hours-short"
#     title: "Keen, but 1 hours in"
#     facts:
#       "is-who-it-is-for": true
#       "applicant-hours": 1
#       "vouched-by-member": true
#     expect: {allow: false, because: ["volunteered"]}
test_hours_short if {
	answer := policy.decision with input as {"facts": {
		"is-who-it-is-for": true,
		"applicant-hours": 1,
		"vouched-by-member": true,
	}}
	answer.allow == false
	answer.missing == []
	object.keys(answer.reasons) == {"volunteered"}
}

# Example: New to the area, and nobody knows them yet
# They live in Minneapolis, the time the applicant has volunteered is 4 hours,
# and no member has vouched for the applicant.
# The answer should be no, because of (c).

# METADATA
# title: "New to the area, and nobody knows them yet"
# custom:
#   example:
#     id: "nobody-vouches"
#     title: "New to the area, and nobody knows them yet"
#     facts:
#       "is-who-it-is-for": true
#       "applicant-hours": 4
#       "vouched-by-member": false
#     expect: {allow: false, because: ["vouched"]}
test_nobody_vouches if {
	answer := policy.decision with input as {"facts": {
		"is-who-it-is-for": true,
		"applicant-hours": 4,
		"vouched-by-member": false,
	}}
	answer.allow == false
	answer.missing == []
	object.keys(answer.reasons) == {"vouched"}
}

# What it allows in "Someone who has done everything asked",
# nothing these documents follow refuses outright in the standard it answers.
test_ready_nothing_beneath_refuses if {
	answers := [answer | answer := standard.decision with input as {"facts": {
		"is-who-it-is-for": true,
		"applicant-hours": 4,
		"vouched-by-member": true,
	}}]
	every answer in answers {
		not refused_beneath(answer)
	}
}

# What it allows in "Has volunteered exactly 2 hours",
# nothing these documents follow refuses outright in the standard it answers.
test_hours_done_nothing_beneath_refuses if {
	answers := [answer | answer := standard.decision with input as {"facts": {
		"is-who-it-is-for": true,
		"applicant-hours": 2,
		"vouched-by-member": true,
	}}]
	every answer in answers {
		not refused_beneath(answer)
	}
}

# This policy’s own answer, among those the standard puts together.
own := `handbook["maple-street-community-garden"].policies["becoming-a-member"].decision`

# Whether an answer beneath this one, of an organization these documents follow,
# refuses outright: for what it was told, and not for what it was not.
refused_beneath(answer) if {
	some mine in answer.by
	mine.by == own
	some other in answer.by
	other.layer < mine.layer
	other.decision.allow == false
	not lacking(other)
}

# Whether an answer wants facts it was not told.
lacking(other) if count(other.decision.missing) > 0
