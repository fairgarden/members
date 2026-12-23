package handbook.club.policies["joining_test"]

import data.handbook.club.policies.joining
import rego.v1

done := {"vouched-by-member": true, "is-who-it-is-for": true, "applicant-hours": 2}

test_a_neighbor_who_helped_and_is_known_may_join if {
	joining.decision.allow with input as {"facts": done}
}

test_each_thing_in_the_way_is_said if {
	decided := joining.decision with input as {"facts": {
		"vouched-by-member": false,
		"is-who-it-is-for": false,
		"applicant-hours": 1,
	}}
	object.keys(decided.reasons) == {"referred", "neighbor", "helped"}
}

test_what_is_not_known_yet_is_missing if {
	decided := joining.decision with input as {"facts": object.remove(done, ["applicant-hours"])}
	decided == {"allow": false, "reasons": {}, "missing": ["applicant-hours"]}
}
