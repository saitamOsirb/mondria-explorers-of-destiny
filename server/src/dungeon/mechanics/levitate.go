package mechanics

// Original PMD IDs from pret/pmd-red@69fd3c11, monster_data.json
// blob cdcce326580ce11e4ed1c1ece945370c57aa4b7b.
func BlocksGroundDamage(pmdID int, moveType string) bool {
	if moveType != "TYPE_GROUND" {
		return false
	}
	switch pmdID {
	case 92, 93, 94, 109, 110, 200, 201, 202, 203, 204, 205, 206, 207, 208, 209, 210, 211, 212, 213, 214, 215, 216, 217, 218, 219, 220, 221, 222, 223, 224, 225, 226, 354, 355, 362, 363, 368, 369, 383, 386, 408, 409, 415, 416:
		return true
	}
	return false
}
