// Package mechanics contains native ports of the existing Red campaign rules.
// Validation of the legacy JavaScript contract remains at the engine boundary.
package mechanics

// CrossableTerrain resolves the environment-dependent movement types.
func CrossableTerrain(movementType int, lava bool) int {
	switch movementType {
	case 4:
		if lava { return 1 }
		return 0
	case 5:
		if lava { return 0 }
		return 1
	default:
		return movementType
	}
}

// CanOccupyTerrain evaluates the terrain class only; occupancy and impassable
// flags are checked by the caller before invoking this function.
func CanOccupyTerrain(crossable, terrain int) bool {
	if terrain < 0 || terrain > 3 { return false }
	switch crossable {
	case 0: return terrain == 1
	case 1: return terrain == 1 || terrain == 2
	case 2: return terrain != 0
	case 3: return true
	default: return false
	}
}

func AutonomousMovement(role string, canMove bool) bool {
	return role == "leader" || ((role == "companion" || role == "enemy") && canMove)
}

// SpeedCanAct preserves the original 24-phase schedule of the current engine.
func SpeedCanAct(stage, phase int) bool {
	if phase < 0 || phase >= 24 { return false }
	switch stage {
	case 0: return phase % 8 == 7
	case 1: return phase % 4 == 3
	case 2: return phase % 2 == 1
	case 3: return phase % 4 != 0
	case 4: return true
	default: return false
	}
}

func NextSpeedPhase(phase int) int { return (phase + 1) % 24 }

// MultiplyQ8 mirrors the existing rounded multiplication, including negative
// inputs. The campaign supplies bounded integer Q8 multipliers.
func MultiplyQ8(a, b int64) int64 {
	n := a*b + 128
	q := n / 256
	if n < 0 && n % 256 != 0 { q-- }
	return q
}

func ConfusionSkipsAttack(roll int) bool { return roll >= 0 && roll < 70 }
func SecondaryParalysis(roll int) bool { return roll >= 0 && roll < 10 }
