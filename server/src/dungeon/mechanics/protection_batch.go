package mechanics

// Species IDs from pret/pmd-red@69fd3c11, monster_data.json.
// dungeon_damage.c: armor prevents critical hits.
func PreventsCritical(pmdID int) bool {
	switch pmdID {
	case 90, 91, 98, 99, 131, 138, 139, 140, 141, 366, 367, 372, 373, 394:
		return true
	}
	return false
}

// Absorption restores the calculated incoming damage, not a fixed HP fraction.
func AbsorbsElement(pmdID int, moveType string) bool {
	switch moveType {
	case "TYPE_WATER":
		switch pmdID {
		case 60, 61, 62, 131, 134, 186, 194, 195, 251:
			return true
		}
	case "TYPE_ELECTRIC":
		switch pmdID {
		case 135, 170, 171:
			return true
		}
	}
	return false
}

// IsSoundMove in the original moves.c defines these eleven moves.
func BlocksSoundMove(pmdID int, symbol string) bool {
	switch pmdID {
	case 100, 101, 122, 318, 319, 320:
		switch symbol {
		case "MOVE_GROWL", "MOVE_ROAR", "MOVE_METAL_SOUND", "MOVE_SING",
			"MOVE_GRASSWHISTLE", "MOVE_SUPERSONIC", "MOVE_PERISH_SONG",
			"MOVE_SCREECH", "MOVE_HYPER_VOICE", "MOVE_SNORE", "MOVE_HEAL_BELL":
			return true
		}
	}
	return false
}

// Sturdy only blocks the original 9999 damage sentinel, except Perish Song.
func BlocksDirectKO(pmdID, damage int, perishSong bool) bool {
	if damage != 9999 || perishSong {
		return false
	}
	switch pmdID {
	case 74, 75, 76, 81, 82, 95, 185, 229, 230, 233, 238, 252, 257, 324, 329, 330, 331:
		return true
	}
	return false
}
