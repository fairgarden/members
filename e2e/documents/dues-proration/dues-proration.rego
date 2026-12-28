# METADATA
# title: Dues for part of a year
# custom:
#   policy:
#     facts:
#       - {id: joined-in-season, type: yes-no, label: they joined between March and September}
package handbook["maple-street-community-garden"].policies["dues-proration"]

import rego.v1

# Laid over examples/admission for the browser tests: a garden with dues, much as
# the procedure service writes them. See `E2E_POLICY_MORE` in serve.ts.

# METADATA
# title: Dues for part of a year
# entrypoint: true
# custom:
#   kind: choice
#   standard: membership.fairgarden.org/policies/dues-proration
default decision := {"outcome": null, "label": null, "missing": ["joined-in-season"]}

decision := {"outcome": "half", "label": "half the dues", "missing": []} if input.facts["joined-in-season"] == false

decision := {"outcome": "whole", "label": "the whole dues", "missing": []} if input.facts["joined-in-season"] == true
