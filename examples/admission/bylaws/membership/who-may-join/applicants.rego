# METADATA
# title: Who looks over a request to join
# related_resources:
#   - ref: "file://./page.md"
#     description: "The words it is read from, as adopted: binding"
package handbook.club.policies.applicants

import rego.v1

# Who that is to begin with, for members to say to whoever asks to join. Who
# may confirm what they have done is another standard, which procedure answers
# from the positions in the documents. Without it, as here, members has any
# officer do it.

# METADATA
# title: Who looks over a request to join
# description: The membership secretary looks over each request to join.
# entrypoint: true
# custom:
#   kind: choice
#   standard: membership.fairgarden.org/policies/applicants
decision := {"outcome": "secretary", "label": "the membership secretary", "missing": []}
