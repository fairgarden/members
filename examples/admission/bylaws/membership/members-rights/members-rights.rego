# METADATA
# title: Members’ rights
# description: Everyone knows what belonging gives them.
# related_resources:
#   - ref: "file://./page.md"
#     description: "The words it is read from, as adopted: binding"
package handbook.club.policies["members-rights"]

import rego.v1

# METADATA
# title: Members’ rights
# description: |-
#   Every member may come to every meeting, and speak at it; see the club’s
#   papers and accounts; and be heard before anything is decided about them.
# entrypoint: true
# custom:
#   kind: statement
#   standard: membership.fairgarden.org/policies/member-rights
decision := {"statement": statement, "terms": {}}

statement := concat("", [
	"Every member may come to every meeting, and speak at it; see the club’s ",
	"papers and accounts; and be heard before anything is decided about them.",
])
