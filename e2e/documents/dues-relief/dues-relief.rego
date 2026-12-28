# METADATA
# title: Dues that are hard to pay
# custom:
#   policy:
#     facts:
#       - {id: unable-to-afford, type: yes-no, label: they cannot afford the dues}
package handbook["maple-street-community-garden"].policies["dues-relief"]

import rego.v1

# Laid over examples/admission for the browser tests: a garden with dues, much as
# the procedure service writes them. See `E2E_POLICY_MORE` in serve.ts.

# METADATA
# title: Dues that are hard to pay
# entrypoint: true
# custom:
#   kind: choice
#   standard: membership.fairgarden.org/policies/dues-relief
default decision := {"outcome": null, "label": null, "missing": []}

decision := {"outcome": "work", "label": "more volunteer hours, or dues that another member gives", "missing": []} if input.facts["unable-to-afford"]
