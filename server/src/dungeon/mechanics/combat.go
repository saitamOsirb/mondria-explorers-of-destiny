package mechanics

// SpeedStage computes the effective speed from the existing persisted counters.
func SpeedStage(up, down []int, base int, paralyzed bool) int {
	for _, n := range up {
		if n > 0 { base++ }
	}
	for _, n := range down {
		if n > 0 { base-- }
	}
	if paralyzed { base-- }
	if base < 0 { return 0 }
	if base > 4 { return 4 }
	return base
}

// TickSpeed returns independent counters, leaving the saved input untouched.
func TickSpeed(counters []int) []int {
	next := make([]int, len(counters))
	for i, n := range counters {
		if n > 0 { next[i] = n - 1 }
	}
	return next
}

func SpeedDuration(direction string, roll int) int {
	if direction == "up" { return 9 + roll }
	return 7 + roll
}

// ChainCount consumes a prevalidated roll only for random chains.
func ChainCount(kind string, roll int) int {
	switch kind {
	case "random": return 2 + roll
	case "rolling": return 5
	case "triple-kick": return 3
	default: return 2
	}
}

func ChainModifier(kind string, index int) int {
	switch kind {
	case "triple-kick": return 256 * (index + 1)
	case "rolling": return 256 + 128 * index
	default: return 256
	}
}

func ChargeImmediate(kind, weather string) bool {
	return kind == "solar-beam" && weather == "sunny"
}

func ChargeReleaseMultiplier(kind, weather string) int {
	if kind == "solar-beam" && (weather == "sandstorm" || weather == "rain" || weather == "hail") { return 256 }
	return 512
}

func ResidualInterval(status string) int {
	switch status {
	case "burn": return 20
	case "bad-poison": return 2
	default: return 10
	}
}

func ResidualDamage(status string) int {
	switch status {
	case "burn": return 5
	case "bad-poison": return 6
	default: return 4
	}
}
