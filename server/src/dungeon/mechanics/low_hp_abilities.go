package mechanics

// Original PMD species IDs from pret/pmd-red@69fd3c11,
// monster_data.json blob cdcce326580ce11e4ed1c1ece945370c57aa4b7b.
// dungeon_damage.c activates these abilities at HP <= maxHP/4,
// applying gUnknown_8106F0C (0x20000, exactly 2 in Q16).
func LowHPTypeBoost(pmdID int, moveType string, hp, maxHP int) bool {
	if hp <= 0 || maxHP <= 0 || hp > maxHP/4 {
		return false
	}
	switch moveType {
	case "TYPE_GRASS":
		switch pmdID {
		case 1, 2, 3, 152, 153, 154, 277, 278, 279:
			return true
		}
	case "TYPE_FIRE":
		switch pmdID {
		case 4, 5, 6, 155, 156, 157, 280, 281, 282:
			return true
		}
	case "TYPE_WATER":
		switch pmdID {
		case 7, 8, 9, 158, 159, 160, 283, 284, 285:
			return true
		}
	case "TYPE_BUG":
		switch pmdID {
		case 15, 123, 165, 166, 167, 168, 237, 239, 292, 338:
			return true
		}
	}
	return false
}
