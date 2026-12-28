# METADATA
# title: The dues
package handbook["maple-street-community-garden"].policies["dues"]

import rego.v1

# Laid over examples/admission for the browser tests: a garden with dues, much as
# the procedure service writes them. See `E2E_POLICY_MORE` in serve.ts.

# METADATA
# title: The dues
# entrypoint: true
# custom:
#   kind: statement
#   standard: membership.fairgarden.org/policies/dues
decision := {"statement": "Dues are $20 a year. They pay for tools, seeds and water.", "terms": {"amount": 20}}
