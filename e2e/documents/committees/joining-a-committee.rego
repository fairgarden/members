# METADATA
# title: Joining a committee
# custom:
#   policy:
#     facts:
#       - {id: attended-a-committee-meeting, type: yes-no, label: they came to one of the committee's meetings}
#     requirements:
#       - {id: came, condition: {match: all, tests: [{fact: attended-a-committee-meeting, is: true}]}, reason: They come to one of its meetings first.}
package handbook["maple-street-community-garden"].policies["joining-a-committee"]

import rego.v1

# METADATA
# title: Joining a committee
# description: Anyone can take a part in a committee's work, once they know what it does.
# entrypoint: true
# custom:
#   kind: permission
#   standard: membership.fairgarden.org/policies/committee-membership
decision := {"allow": count(missing) + count(reasons) == 0, "reasons": reasons, "missing": missing}

missing := [fact | some fact in ["attended-a-committee-meeting"]; not fact in object.keys(input.facts)]

reasons["came"] := "They come to one of its meetings first." if {
	count(missing) == 0
	not input.facts["attended-a-committee-meeting"]
}
