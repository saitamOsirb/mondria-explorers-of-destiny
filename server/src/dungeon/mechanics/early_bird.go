package mechanics

// EarlyBirdSleepTurns halves finite sleep duration, rounded down with a
// minimum of one. The original 0x7f indefinite sleep sentinel is unchanged.
// Source: pret/pmd-red@69fd3c11 move_orb_effects_1.c, sub_8075BF4.
func EarlyBirdSleepTurns(pmdID, turns int) int {
	if turns <= 0 || turns == 127 {
		return turns
	}
	switch pmdID {
	case 84, 85, 115, 165, 166, 177, 178, 228, 253, 254, 298, 299, 300:
		turns /= 2
		if turns < 1 {
			return 1
		}
	}
	return turns
}
