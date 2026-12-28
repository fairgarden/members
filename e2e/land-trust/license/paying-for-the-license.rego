# METADATA
# title: Paying for the license
package handbook["land-trust"].policies["paying-for-the-license"]

import rego.v1

# The land trust that the garden of the browser tests has its land from, and
# what the garden owes it for that: nothing that any member of it does. See
# `E2E_POLICY_PARENT` in serve.ts.

# METADATA
# title: Paying for the license
# entrypoint: true
# custom:
#   kind: statement
#   standard: membership.fairgarden.org/policies/dues-payment
#   binds_followers: true
decision := {
	"statement": "A licensed garden pays for its license in January.",
	"terms": {"yearly": {"every": 1, "unit": "year", "months": ["january"]}},
}
