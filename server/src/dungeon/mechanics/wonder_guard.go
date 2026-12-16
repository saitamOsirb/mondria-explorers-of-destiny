package mechanics

// Wonder Guard: original PMD ID 317, pret/pmd-red@69fd3c11.
// The original combined effectiveness table uses 3 for super-effective.
func WonderGuardBlocks(pmdID int, moveType string, effectiveness int) bool {
	return pmdID == 317 && moveType != "TYPE_NONE" && effectiveness != 3
}

// Regular attacks bypass typed immunity but deal exactly one HP.
func WonderGuardRegularDamage(pmdID, damage int) int {
	if pmdID == 317 && damage > 0 {
		return 1
	}
	return damage
}
