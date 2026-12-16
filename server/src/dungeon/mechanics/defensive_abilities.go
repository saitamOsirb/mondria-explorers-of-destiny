package mechanics

// Original species IDs from pret/pmd-red@69fd3c11,
// monster_data.json blob cdcce326580ce11e4ed1c1ece945370c57aa4b7b.
// IsProtectedFromStatDrops in dungeon_logic.c checks both abilities.
func ProtectsStats(pmdID int) bool {
	switch pmdID {
	case 72, 73, 349, 402, 403, 404, 405, 406, 407:
		return true
	}
	return false
}

// Thick Fat halves Fire and Ice damage before STAB (dungeon_damage.c).
func DefensiveTypeMultiplier(pmdID int, moveType string, multiplierQ16 int64) int64 {
	if moveType != "TYPE_FIRE" && moveType != "TYPE_ICE" {
		return multiplierQ16
	}
	switch pmdID {
	case 86, 87, 143, 183, 184, 266, 321, 322, 323, 350, 351, 391, 392, 393:
		return (multiplierQ16 + 1) / 2
	}
	return multiplierQ16
}
