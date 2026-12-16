package mechanics

// Membership from pret/pmd-red@69fd3c11, monster_data.json blob
// cdcce326580ce11e4ed1c1ece945370c57aa4b7b. Both innate slots count.
func HasShieldDust(pmdID int) bool {
	switch pmdID {
	case 10, 13, 49, 290, 294:
		return true
	}
	return false
}

func HasSereneGrace(pmdID int) bool {
	switch pmdID {
	case 113, 175, 176, 231, 267, 413:
		return true
	}
	return false
}

// SecondaryEffect mirrors the chance doubling and target protection in
// dungeon_move_util.c. The reducer owns the roll and dispatch order.
func SecondaryEffect(attackerID, targetID, chance, roll int) bool {
	if chance < 0 || chance > 100 || roll < 0 || roll >= 100 {
		return false
	}
	if HasSereneGrace(attackerID) {
		chance *= 2
	}
	return roll < chance && !HasShieldDust(targetID)
}
