# METADATA
# title: "Members’ rights"
# description: "Everyone knows what belonging gives them."
# related_resources:
#   - ref: "file://./page.md"
#     description: "The words it is read from, as adopted: binding"
#   - ref: "file://./comments.md#members-rights"
#     description: "How it reads them, and why: not binding"
# custom:
#   policy:
#     id: "members-rights"
#     title: "Members’ rights"
#     comments: "file://./comments.md#members-rights"
#     kind: "statement"
#     topic: "membership"
package handbook["maple-street-community-garden"].policies["members-rights"]

import rego.v1

# METADATA
# title: "Members’ rights"
# description: >-
#   Every member may:
#
#   - come to every meeting, and speak at it;
#
#   - see the garden’s papers and accounts; and
#
#   - be heard before anything is decided about them.
# entrypoint: true
# custom:
#   kind: statement
#   topic: "membership"
#   standard: "membership.fairgarden.org/policies/member-rights"
decision := {"statement": statement, "terms": terms}

# What it says, in words.
# METADATA
# description: >-
#   Every member may:
#
#   - come to every meeting, and speak at it;
#
#   - see the garden’s papers and accounts; and
#
#   - be heard before anything is decided about them.
statement := said.description if said := rego.metadata.rule()

# It settles nothing a program could read by itself: only its words.
terms := {}
