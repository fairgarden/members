package handbook["maple-street-community-garden"].policies.bodies

import rego.v1

# METADATA
# title: The bodies that meet
# entrypoint: true
# custom:
#   kind: statement
#   terms:
#     - bodies
#   standard: authorities.fairgarden.org/policies/bodies
decision := {
	"statement": "The bodies that meet, by the positions and the committees in the documents.",
	"terms": {"bodies": [
		{"id": "membership", "name": "Members", "chair": "President", "keeps-minutes": "Secretary"},
		{"id": "committee:compost", "name": "Compost Committee", "chair": "Compost Committee Head", "joining": "head", "meets": {"often": "monthly", "week": "first", "day": "monday", "starts": "18:30", "ends": "19:30"}},
		{"id": "committee:seed-swap", "name": "Seed Swap Committee", "joining": "vote"},
		{"id": "committee:tools", "name": "Tool Committee", "joining": "open", "meets": {"often": "twice-a-month", "week": "second-and-fourth", "day": "saturday", "starts": "10:00"}},
	]},
	"missing": [],
}
