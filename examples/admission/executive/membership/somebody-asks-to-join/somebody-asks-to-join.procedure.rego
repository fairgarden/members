# METADATA
# title: "Somebody asks to join"
# related_resources:
#   - ref: "file://./comments.md"
#     description: "Comments on it: not binding"
# custom:
#   procedure:
#     id: "somebody-asks-to-join"
#     title: "Somebody asks to join"
#     purpose: "file://./comments.md#purpose"
#     trigger: "Somebody asks to join"
#     outcome: "They are a member, or know what is left to do"
#     steps:
#       - id: "asks"
#         actor: "Whoever wants to join"
#         action: "asks to on the site, and sees what there is to do"
#         policies: []
#       - id: "looks"
#         actor: "The membership secretary"
#         action: "marks each thing as they do it,
#           and welcomes them once nothing is left"
#         policies:
#           - {policy: "who-looks-over-an-applicant"}
#           - {policy: "what-a-newcomer-is"}
package handbook["maple-street-community-garden"].procedures["somebody-asks-to-join"]

import rego.v1

# The procedure, as the METADATA above says it.
record := found if {
	some entry in rego.metadata.chain()
	found := entry.annotations.custom.procedure
}

id := record.id
title := record.title

# METADATA
# description: "So nobody waits without knowing what for."
purpose := said.description if said := rego.metadata.rule()

trigger := record.trigger
outcome := record.outcome
steps := record.steps

# Worked out from it: never read back.

step_responsibilities := {
	"somebody-asks-to-join-asks": {
		"says": "Somebody asks to join: asks to on the site, and sees what there is to do",
		"outcome": "whoever-wants-to-join",
		"label": "whoever wants to join",
	},
	"somebody-asks-to-join-looks": {
		"says": "Somebody asks to join: marks each thing as they do it, and welcomes them once nothing is left",
		"outcome": "membership-secretary",
		"label": "the membership secretary",
		"authority": "position:membership-secretary",
	},
}
