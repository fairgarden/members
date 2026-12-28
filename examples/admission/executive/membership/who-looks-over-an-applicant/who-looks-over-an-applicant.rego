# METADATA
# title: "Who looks over somebody who asks to join"
# description: "Somebody who asks always has somebody to turn to."
# related_resources:
#   - ref: "file://./page.md"
#     description: "The words it is read from, as adopted: binding"
#   - ref: "file://./comments.md#who-looks-over-somebody-who-asks-to-join"
#     description: "How it reads them, and why: not binding"
# custom:
#   policy:
#     id: "who-looks-over-an-applicant"
#     title: "Who looks over somebody who asks to join"
#     comments: "file://./comments.md#who-looks-over-somebody-who-asks-to-join"
#     kind: "choice"
#     topic: "other"
#     lead: "Somebody who asks to join is looked after by"
#     facts: []
#     outcomes:
#       - {id: "whoever", label: "the membership secretary"}
#     cases: []
#     otherwise: "whoever"
package handbook["maple-street-community-garden"].policies["who-looks-over-an-applicant"]

import rego.v1

# METADATA
# title: "Who looks over somebody who asks to join"
# description: >-
#   Somebody who asks to join is looked after by the membership secretary.
# entrypoint: true
# custom:
#   kind: choice
#   topic: "other"
#   facts: []
#   standard: "membership.fairgarden.org/policies/applicants"
decision := {"outcome": outcome, "label": label, "missing": missing, "authority": authority}

# It reads no facts, so none can be missing.
missing := []

# The first case that fits is the answer, and otherwise the last.
first_fit := "whoever"

default outcome := null

# No answer while a fact is missing.
outcome := first_fit if count(missing) == 0

default label := null

label := labels[outcome]

# What each outcome is called.
labels := {"whoever": "the membership secretary"}

default authority := null

authority := authorities[outcome]

# The role that has the authority, for each that is one:
# the name it is assigned by. Or the policy that says.
authorities := {"whoever": "position:membership-secretary"}
