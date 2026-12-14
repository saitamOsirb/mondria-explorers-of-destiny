package mechanics

// Status counters are resolved from the pre-turn snapshot. The caller owns
// actor fields and event ordering, so absent fields remain absent.
func StatusCounter(turns int) (remaining int, active, ended bool) {
	if turns <= 0 {
		return 0, false, false
	}
	return turns - 1, true, turns == 1
}

func ParalysisCounter(turns int) (remaining int, attack, movement, ended bool) {
	remaining, attack, ended = StatusCounter(turns)
	return remaining, attack, turns == 2, ended
}

// DamageTick preserves the production countdown convention: both zero and
// one trigger damage. Frozen residual targets reset the timer without damage.
func DamageTick(hp, countdown, interval, amount int, frozen bool) (next, damage int) {
	if countdown > 1 {
		return countdown - 1, 0
	}
	if frozen {
		return interval, 0
	}
	if hp < amount {
		amount = hp
	}
	return interval, amount
}

func BoundedHealing(hp, maxHP, amount int) int {
	if amount > maxHP-hp {
		amount = maxHP-hp
	}
	if amount < 0 {
		return 0
	}
	return amount
}
