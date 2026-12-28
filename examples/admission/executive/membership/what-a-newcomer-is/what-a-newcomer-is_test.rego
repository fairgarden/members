# The examples of What a newcomer is at first, as tests:
# opa test shows whether the rules give the answers the organization says
# they should.
package handbook["maple-street-community-garden"].tests["what-a-newcomer-is_test"]

import data.handbook["maple-street-community-garden"].policies["what-a-newcomer-is"] as policy
import rego.v1

# Example: Anybody who asks
# The answer should be a member on trial.

# METADATA
# title: "Anybody who asks"
# custom:
#   example:
#     id: "anybody"
#     title: "Anybody who asks"
#     facts: {}
#     expect: {outcome: "probationary"}
test_anybody if {
	answer := policy.decision with input as {"facts": {}}
	answer.outcome == "probationary"
}
