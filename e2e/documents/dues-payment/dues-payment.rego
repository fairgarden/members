# METADATA
# title: How the dues are paid
package handbook["maple-street-community-garden"].policies["how-the-dues-are-paid"]

import rego.v1

# Laid over examples/admission for the browser tests: a garden with dues, much as
# the procedure service writes them. See `E2E_POLICY_MORE` in serve.ts.

# METADATA
# title: How the dues are paid
# entrypoint: true
# custom:
#   kind: statement
#   standard: membership.fairgarden.org/policies/dues-payment
decision := {
	"statement": "Dues are paid every year in March, all at once, or in equal parts. Whoever pays in parts says so before the first is due.",
	"terms": {
		"monthly": {"every": 1, "unit": "month"},
		"season": {"every": 1, "unit": "month", "months": ["april", "may", "june", "july", "august", "september", "october"]},
		"season-amount": 3,
		"yearly": {"every": 1, "unit": "year", "months": ["march"]},
	},
}
