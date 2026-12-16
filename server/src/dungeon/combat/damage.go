package combat

import (
	"errors"
	"math"
)

const q16 = 65536

var ErrFixedOverflow = errors.New("red-fixed-overflow")

func multiplyDungeonQ16(a, b int64) (int64, error) {
	const maxSafe = 1<<53 - 1
	absA, absB := max(a, -a), max(b, -b)
	if absB != 0 && absA > maxSafe/absB {
		return 0, ErrFixedOverflow
	}
	rounded := int64(math.Floor((float64(absA*absB) + q16/2) / q16))
	if (a < 0) != (b < 0) {
		rounded = -rounded
	}
	return rounded, nil
}

func CalculateDamage(rawAttack, attack, defense, level, typeMultiplier, moveModifier, variance int64,
	teamMember, stab, waterSport, critical bool,
) (damage, base int64, err error) {
	return CalculateDamageWithAbility(rawAttack, attack, defense, level, typeMultiplier, moveModifier, variance, teamMember, stab, waterSport, critical, false)
}

// CalculateDamageWithAbility applies the low-HP type boost before STAB.
func CalculateDamageWithAbility(rawAttack, attack, defense, level, typeMultiplier, moveModifier, variance int64,
	teamMember, stab, waterSport, critical, lowHPBoost bool,
) (damage, base int64, err error) {
	term := (attack-defense)*(q16/8) + rawAttack*q16/3
	if teamMember {
		term = (attack-defense)*(q16/8) + level*43690
	}
	squared, err := multiplyDungeonQ16(term, term)
	if err != nil {
		return 0, 0, err
	}
	quadratic, err := multiplyDungeonQ16(squared, 3276)
	if err != nil {
		return 0, 0, err
	}
	base = max(q16, min(999*q16, quadratic+2*term-defense*q16+10*q16))

	multiplier := typeMultiplier
	if lowHPBoost {
		multiplier *= 2
	}
	// Type and same-type/weather/critical modifiers are bounded by the rules.
	if stab {
		multiplier = (multiplier*98304 + q16/2) / q16
	}
	if waterSport {
		multiplier = (multiplier*32768 + q16/2) / q16
	}
	if critical {
		multiplier = (multiplier*98304 + q16/2) / q16
	}
	scaled, err := multiplyDungeonQ16(base, multiplier)
	if err != nil {
		return 0, 0, err
	}
	scaled, err = multiplyDungeonQ16(scaled, moveModifier*256)
	if err != nil {
		return 0, 0, err
	}
	varied, err := multiplyDungeonQ16(scaled, 57344+variance)
	if err != nil {
		return 0, 0, err
	}
	return (varied + q16/2) / q16, base, nil
}
