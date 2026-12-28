# The examples of Who looks over somebody who asks to join, as tests:
# opa test shows whether the rules give the answers the organization says
# they should.
package handbook["maple-street-community-garden"].tests["who-looks-over-an-applicant_test"]

import data.handbook["maple-street-community-garden"].policies["who-looks-over-an-applicant"] as policy
import rego.v1

# Example: Anybody who asks
# The answer should be the membership secretary.

# METADATA
# title: "Anybody who asks"
# custom:
#   example:
#     id: "anybody"
#     title: "Anybody who asks"
#     facts: {}
#     expect: {outcome: "whoever"}
test_anybody if {
	answer := policy.decision with input as {"facts": {}}
	answer.outcome == "whoever"
}
