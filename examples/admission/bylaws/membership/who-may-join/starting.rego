# METADATA
# title: What a new member is at first
# related_resources:
#   - ref: "file://./page.md"
#     description: "The words it is read from, as adopted: binding"
package handbook.club.policies.starting

import rego.v1

# METADATA
# title: What a new member is at first
# description: New members join on probation.
# entrypoint: true
# custom:
#   kind: choice
#   standard: membership.fairgarden.org/policies/starting-status
decision := {"outcome": "probationary", "label": "on probation", "missing": []}
