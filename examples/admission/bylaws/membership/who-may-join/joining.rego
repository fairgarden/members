# METADATA
# title: Becoming a member
# description: The club is for its neighbors, and grows by people who know each other.
# related_resources:
#   - ref: "file://./page.md"
#     description: "The words it is read from, as adopted: binding"
package handbook.club.policies.joining

import rego.v1

# One of the club's own bylaws, as the procedure service writes them: its words
# are on page.md, and are what is binding. It answers a standard on membership,
# so members' page has it among the terms of membership. Members itself decides
# by fairgarden/members/admission.rego.

# METADATA
# title: Becoming a member
# description: |-
#   Somebody may become a member only if all of these are true:
#
#   (a) an active member refers them;
#   (b) they live in Minneapolis.
# entrypoint: true
# custom:
#   kind: permission
#   standard: membership.fairgarden.org/policies/joining
decision := {"allow": count(reasons) == 0, "reasons": reasons, "missing": []}

reasons["referred"] := "A member needs to refer them." if not input.facts["vouched-by-member"] == true

reasons["neighbor"] := "Membership is open to people who live in Minneapolis." if {
	not input.facts["is-who-it-is-for"] == true
}
