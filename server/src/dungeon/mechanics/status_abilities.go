package mechanics

// Status ability membership from pret/pmd-red@69fd3c11cb8d90fc727984344ef5f3e90226f2c8,
// data/monster/monster_data.json blob cdcce326580ce11e4ed1c1ece945370c57aa4b7b.
// Indexed by original PMD species ID, not national Dex ID.
// Only abilities confirmed in move_orb_effects_1.c and _2.c are included.
func AbilityBlocksStatus(pmdID int, status string) bool {
	switch status {
	case "paralysis":
		switch pmdID {
		case 53, 106, 132:
			return true
		}
	case "confusion":
		switch pmdID {
		case 79, 80, 108, 199, 260, 350, 351, 352:
			return true
		}
	case "sleep":
		switch pmdID {
		case 56, 57, 96, 97, 163, 164, 167, 168, 198, 250, 313, 381, 382:
			return true
		}
	case "poison", "bad-poison":
		switch pmdID {
		case 143, 360:
			return true
		}
	case "burn":
		switch pmdID {
		case 118, 119, 345, 346:
			return true
		}
	case "freeze":
		switch pmdID {
		case 243, 244, 348:
			return true
		}
	}
	return false
}
