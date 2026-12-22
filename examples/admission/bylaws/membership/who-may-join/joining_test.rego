package handbook.club.policies["joining_test"]

import data.handbook.club.policies.joining
import rego.v1

test_a_neighbor_a_member_refers_may_join if {
	joining.decision.allow with input as {"facts": {"vouched-by-member": true, "is-who-it-is-for": true}}
}

test_each_thing_in_the_way_is_said if {
	decided := joining.decision with input as {"facts": {}}
	object.keys(decided.reasons) == {"referred", "neighbor"}
}
