package iq

// Pinned reference 69fd3c11: AccuracyCalc in dungeon_move_util.c,
// CalculateStatusTurns in dungeon_random.c, gBellyGoDownValues and
// gIqQuickDodgerAccuracyDebuffValue in dungeon_config.c.
const (
	QuickDodger = 5
	WeakTypePicker = 11
	EnergySaver = 16
	Nonsleeper = 17
	SelfCurer = 18
)

// Accuracy preserves the native >100 always-hit sentinel before the debuff.
func Accuracy(base int, quickDodger bool) int {
	if base>100 || !quickDodger{return base}
	return max(0,base-30)
}

// StatusTurns handles the native random duration before the caller's +1.
// Permanent 127 and non-curable effects are not shortened.
func StatusTurns(rolled int, curable, selfCurer bool) int {
	if curable&&selfCurer&&rolled!=127{rolled/=2}
	return max(1,rolled)
}

// Hunger is expressed in quarters of a tenth of a belly point. 0.1 normally,
// 0.075 with Energy Saver and no held-item modifiers. This is the existing
// Mondria decimal clock, not the cartridge's exact fixed-point representation.
func Hunger(energySaver bool) int {
	if energySaver{return 3}
	return 4
}

func Integrated(role string,id int) bool {
	switch id {
	case QuickDodger,Nonsleeper,SelfCurer,22:
		return role=="hero"||role=="companion"
	case EnergySaver:
		return role=="hero"
	case DedicatedTraveler,ExclusiveMoveUser,WeakTypePicker,6:
		return role=="companion"
	}
	return false
}
