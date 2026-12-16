package mechanics

// Original PMD species IDs: pret/pmd-red@69fd3c11, monster_data.json.
func HasPowerAbility(id int) bool {
	switch id {
	case 183, 184, 323, 332, 333:
		return true
	}
	return false
}

func HasGuts(id int) bool {
	switch id {
	case 19, 20, 66, 67, 68, 239, 242, 261, 271, 301, 302, 321, 322:
		return true
	}
	return false
}

func HasHustle(id int) bool {
	switch id {
	case 175, 176, 247, 248, 250:
		return true
	}
	return false
}

func HasLiquidOoze(id int) bool {
	switch id {
	case 72, 73, 341, 342:
		return true
	}
	return false
}

func HasRoughSkin(id int) bool {
	switch id {
	case 343, 344:
		return true
	}
	return false
}

func HasStatic(id int) bool {
	switch id {
	case 25, 26, 100, 101, 125, 172, 179, 180, 181, 264, 334, 335:
		return true
	}
	return false
}

func HasFlameBody(id int) bool {
	switch id {
	case 126, 243, 244, 265:
		return true
	}
	return false
}

func HasPoisonPoint(id int) bool {
	switch id {
	case 29, 30, 31, 32, 33, 34, 117, 236, 340:
		return true
	}
	return false
}

func HasEffectSpore(id int) bool {
	switch id {
	case 46, 47, 310, 311:
		return true
	}
	return false
}

func HasCuteCharm(id int) bool {
	switch id {
	case 35, 36, 39, 40, 173, 174, 325, 326:
		return true
	}
	return false
}

func HasSynchronize(id int) bool {
	switch id {
	case 63, 64, 65, 151, 177, 178, 196, 197, 305, 306, 307:
		return true
	}
	return false
}

// OffensiveStat applies original ApplyAtkDefStatBoosts ratios, with a single integer division.
func OffensiveStat(id, attack int, physical, negative bool, roll int) int {
	n, d := 1, 1
	if HasGuts(id) && negative { n *= 2 }
	if physical && HasPowerAbility(id) && roll >= 0 && roll < 33 { n *= 3; d *= 2 }
	if physical && HasHustle(id) { n *= 3; d *= 2 }
	return attack*n/d
}

// Hustle adds two evasion stages against physical moves.
func HustleEvasion(id, stage int, physical bool) int {
	if physical && HasHustle(id) { return min(20, stage+2) }
	return stage
}
