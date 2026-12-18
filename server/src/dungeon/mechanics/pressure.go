package mechanics

// HasPressure uses the original internal PMD species identifiers.
func HasPressure(pmdID int) bool {
	switch pmdID {
	case 142, 144, 145, 146, 150, 268, 269, 270, 274, 275, 384, 387, 414, 417, 418, 419:
		return true
	}
	return false
}

// PressureRemainingPP consumes one additional PP per ordinary move,
// not per target. The input already reflects the normal PP cost.
func PressureRemainingPP(pp int, pressure bool) int {
	if pressure && pp > 0 {
		return pp - 1
	}
	return pp
}
