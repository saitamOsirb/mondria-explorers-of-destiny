package mechanics

// Cute Charm uses the original 12 percent physical hit reaction.
func CuteCharmTriggers(id int, physical bool, roll int) bool {
	return physical && HasCuteCharm(id) && roll >= 0 && roll < 12
}

// Oblivious species from pret/pmd-red@69fd3c11.
func BlocksInfatuation(id int) bool {
	switch id {
	case 79, 80, 108, 124, 199, 245, 246, 263, 339, 345, 346, 347, 364, 365:
		return true
	}
	return false
}

// Synchronize transfers only these four statuses to adjacent enemies.
func SynchronizeEligible(id int, status string, dx, dy int, opposing bool) bool {
	if !HasSynchronize(id) || !opposing || dx < -1 || dx > 1 || dy < -1 || dy > 1 || (dx == 0 && dy == 0) {
		return false
	}
	switch status {
	case "burn", "poison", "bad-poison", "paralysis":
		return true
	}
	return false
}

// Synchronize cannot propagate a condition that has already been replaced or cured.
func SynchronizeSourceActive(hp int, status, residual string, paralysisTurns int) bool {
	if hp <= 0 { return false }
	switch status {
	case "paralysis": return paralysisTurns > 0
	case "burn", "poison", "bad-poison": return residual == status
	default: return false
	}
}
