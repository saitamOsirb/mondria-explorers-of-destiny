package mechanics

// Flash Fire in Red Rescue Team ignores incoming Fire damage and increases the
// offensive stage of subsequent Fire-type moves. Source: pret/pmd-red
// 69fd3c11, dungeon_damage.c and move_orb_effects_1.c.
func HasFlashFire(pmdID int) bool {
 switch pmdID {
 case 37, 38, 58, 59, 77, 78, 136, 253, 254:
  return true
 }
 return false
}

func FlashFireImmune(pmdID int, moveType string) bool {
 return moveType == "TYPE_FIRE" && HasFlashFire(pmdID)
}

// Two successful activations saturate the original counter.
func FlashFireNextBoost(pmdID, boost int) int {
 if boost < 0 { boost = 0 }
 if boost > 2 { boost = 2 }
 if HasFlashFire(pmdID) && boost < 2 { boost++ }
 return boost
}

func FlashFireAttackStage(pmdID int, moveType string, stage, boost int) int {
 if FlashFireImmune(pmdID, moveType) {
  if boost < 0 { boost = 0 }
  if boost > 2 { boost = 2 }
  stage += boost
 }
 if stage < 0 { return 0 }
 if stage > 20 { return 20 }
 return stage
}
