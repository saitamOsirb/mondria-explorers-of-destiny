package mechanics

// ShedSkinTriggers uses the original 50% turn-effect probability.
func ShedSkinTriggers(pmdID, roll int) bool {
	if roll < 0 || roll >= 50 {
		return false
	}
	switch pmdID {
	case 11, 14, 23, 24, 147, 148, 272, 291, 293, 361:
		return true
	}
	return false
}
