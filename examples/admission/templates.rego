# METADATA
# title: "What the checklist’s templates were answered, and wrote"
# custom:
#   templates:
#     answers:
#       "kind-of-organization":
#         kind: "charity"
#         under: ""
#         which: ""
#         support: "public"
#         supports: ""
#         tie: "chosen"
#         cited: "yes"
#       "who-belongs":
#         votes: "members"
#         called: ""
#         appointed: "no"
#         appoints: ""
#         "appointed-seats": "2"
#         organizations: ""
#         sends: "same"
#         delegates: "2"
#         per: "50"
#         "most-delegates": "5"
#         be: "they live in Minneapolis"
#         age: "0"
#         hours: "2"
#         first: ["vouched"]
#         joins: ["vote", "agree"]
#         decides: "nobody"
#       "example-what-applicants-are-asked":
#         words: "Thank you for wanting to join.
#           Somebody reads what you write, and answers you."
#         about: ["phone", "referred", "why", "before"]
#         interests: "Welcoming people\nEvents\nOffice work\nThe
#           accounts\nRepairs and building"
#         agrees: "I have read the bylaws, and will keep to them\nI understand
#           that members come to the regular meetings"
#         "or-else": ""
#         others: ""
#       "example-looking-over-applicants":
#         who: "the membership secretary"
#         first: "probationary"
#     written:
#       "basic:kind-of-organization":
#         of: "72796b6481a9c2d99cbb8040ee3ee0493d7f7bed"
#         wrote:
#           "policies/kind-of-organization.json": "31c8bbf39e58d0d167d98d2d9741c3f07dc24931"
#       "basic:who-belongs":
#         of: "abe285138c898b20852abecbaee13eb4dddec432"
#         wrote:
#           "policies/becoming-a-member.json": "b5d818b0008a3af092534262d17303947fc01f62"
#       "starter:what-applicants-are-asked":
#         of: "97b5ff2030079c03456f6675e15ff73b88c3a814"
#         wrote:
#           "policies/membership-application.json": "a53f1a98a0b96672f9e28f1d9917551920728f40"
#       "starter:looking-over-applicants":
#         of: "d1b4e53afb74797d7668269db796265005787e09"
#         wrote:
#           "policies/who-looks-over-an-applicant.json": "0267d8bb12f7b28081cc1827ad78dabc7805b17c"
#           "policies/what-a-newcomer-is.json": "4d4aaf1a5f7f4a7191d4b7ba018d5bc50f74faa9"
#           "procedures/somebody-asks-to-join.json": "07ff94915c2eb3f7a2932ab491422e9af32bd0f4"
package handbook["maple-street-community-garden"].templates

import rego.v1

# The templates, as the METADATA above says it.
record := found if {
	some entry in rego.metadata.chain()
	found := entry.annotations.custom.templates
}

answers := record.answers
written := record.written
