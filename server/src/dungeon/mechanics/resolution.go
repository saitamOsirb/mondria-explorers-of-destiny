package mechanics

// Map results retain the existing lower-case JavaScript field names.
func AccuracyCheck(accuracy, roll, attackQ8, evasionQ8 int) map[string]any {
	if accuracy > 100 { return map[string]any{"hit": true, "threshold": accuracy} }
	threshold := (accuracy * attackQ8 / 256) * evasionQ8 / 256
	return map[string]any{"hit": roll < threshold, "threshold": threshold}
}

func ClampStage(stage, delta int) int {
	n := stage + delta
	if n < 0 { return 0 }
	if n > 20 { return 20 }
	return n
}

func BasicDamage(attack, defense int) int {
	half := defense / 2
	if defense < 0 && defense % 2 != 0 { half-- }
	n := 3 + attack - half
	if n < 1 { return 1 }
	return n
}

func ChargeTerrainAllowed(kind string, ground, normal bool) bool {
	switch kind {
	case "digging": return ground && normal
	case "diving": return !ground
	default: return true
	}
}

func ChargeHitPolicy(kind string, moveID, calledID int) map[string]any {
	allowed, multiplier := true, 256
	switch kind {
	case "flying", "bouncing":
		allowed = moveID == 136 || moveID == 162 || moveID == 57 || moveID == 64
		if moveID == 162 || moveID == 57 { multiplier = 512 }
	case "diving":
		allowed = moveID == 32 || moveID == 219
		if allowed { multiplier = 512 }
	case "digging":
		allowed = moveID == 118 || moveID == 296 || (moveID == 119 && calledID == 118)
		if allowed { multiplier = 512 }
	}
	return map[string]any{"allowed": allowed, "multiplierQ8": multiplier}
}

func Direction(index int) map[string]int {
	directions := [8][2]int{{0,1},{-1,1},{-1,0},{-1,-1},{0,-1},{1,-1},{1,0},{1,1}}
	d := directions[index]
	return map[string]int{"dx": d[0], "dy": d[1]}
}

func MagnitudeSample(index int) map[string]int {
	damage := [7]int{5,10,15,25,30,35,40}
	return map[string]int{"level": index+4, "baseDamage": damage[index]}
}

func CompanionRecovery(hp, maxHP, carry int) map[string]int {
	if hp == 0 || hp >= maxHP { return map[string]int{"hp": hp, "recoveryCarry": 0} }
	recovery := carry + maxHP
	hp += recovery / 200
	if hp >= maxHP { return map[string]int{"hp": maxHP, "recoveryCarry": 0} }
	return map[string]int{"hp": hp, "recoveryCarry": recovery % 200}
}

func GrowVitals(hp, oldMax, newMax int) int {
	if newMax > oldMax { hp += newMax - oldMax }
	if hp > newMax { return newMax }
	return hp
}
