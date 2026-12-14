package mechanics

// StatusImmunity is the type-based admission policy already used by the
// production reducer. Ability-based immunity is a separate future concern.
func StatusImmunity(status string, types []string) bool {
	for _, typ := range types {
		switch status {
		case "freeze":
			if typ == "TYPE_ICE" { return true }
		case "burn":
			if typ == "TYPE_FIRE" { return true }
		case "poison", "bad-poison":
			if typ == "TYPE_POISON" || typ == "TYPE_STEEL" { return true }
		case "leech-seed":
			if typ == "TYPE_GRASS" { return true }
		}
	}
	return false
}

// CanApplyStatus preserves the original reducer's priority: action
// conditions do not share the residual-status slot.
func CanApplyStatus(status, residual string, hp int, active, insomnia bool, types []string) bool {
	if hp <= 0 { return false }
	switch status {
	case "flinch", "constriction", "confusion":
		return !active
	case "freeze":
		return !active && !StatusImmunity(status, types)
	case "sleep":
		return !insomnia && !active
	case "leech-seed":
		return !active && !StatusImmunity(status, types)
	default:
		return residual != status && !(status == "poison" && residual == "bad-poison") && !StatusImmunity(status, types)
	}
}

// StatusDuration returns the rolled duration before the IQ adjustment.
// Flinch is fixed and consumes no random number in the caller.
func StatusDuration(status string, roll int) (int, bool) {
	base, upper := 0, 0
	switch status {
	case "constriction", "immobilize": base, upper = 3, 3
	case "confusion": base, upper = 6, 6
	case "freeze": base, upper = 3, 2
	case "sleep": base, upper = 3, 4
	case "leech-seed": base, upper = 11, 2
	default: return 0, false
	}
	if roll < 0 || roll >= upper { return 0, false }
	return base + roll, true
}
