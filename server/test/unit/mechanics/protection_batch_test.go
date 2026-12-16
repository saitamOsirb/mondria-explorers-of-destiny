package mechanics_test

import (
	"testing"
	"github.com/saitamOsirb/mondria-explorers-of-destiny/server/src/dungeon/mechanics"
)

func TestProtectionBatch(t *testing.T) {
	for _, id := range []int{90, 91, 98, 99, 131, 138, 139, 140, 141, 366, 367, 372, 373, 394} {
		if !mechanics.PreventsCritical(id) { t.Fatal(id) }
	}
	for _, id := range []int{60, 61, 62, 131, 134, 186, 194, 195, 251} {
		if !mechanics.AbsorbsElement(id,"TYPE_WATER") || mechanics.AbsorbsElement(id,"TYPE_FIRE") { t.Fatal(id) }
	}
	for _, id := range []int{135, 170, 171} {
		if !mechanics.AbsorbsElement(id,"TYPE_ELECTRIC") || mechanics.AbsorbsElement(id,"TYPE_FIRE") { t.Fatal(id) }
	}
	for _, id := range []int{100, 101, 122, 318, 319, 320} {
		for _, move := range []string{"MOVE_GROWL","MOVE_ROAR","MOVE_METAL_SOUND","MOVE_SING","MOVE_GRASSWHISTLE","MOVE_SUPERSONIC","MOVE_PERISH_SONG","MOVE_SCREECH","MOVE_HYPER_VOICE","MOVE_SNORE","MOVE_HEAL_BELL"} {
			if !mechanics.BlocksSoundMove(id,move) { t.Fatal(id,move) }
		}
		if mechanics.BlocksSoundMove(id,"MOVE_TACKLE") { t.Fatal(id) }
	}
	for _, id := range []int{74, 75, 76, 81, 82, 95, 185, 229, 230, 233, 238, 252, 257, 324, 329, 330, 331} {
		if !mechanics.BlocksDirectKO(id,9999,false) || mechanics.BlocksDirectKO(id,9999,true) || mechanics.BlocksDirectKO(id,100,false) { t.Fatal(id) }
	}
	if mechanics.PreventsCritical(0) || mechanics.AbsorbsElement(0,"TYPE_WATER") || mechanics.BlocksSoundMove(0,"MOVE_GROWL") || mechanics.BlocksDirectKO(0,9999,false) { t.Fatal("unknown species") }
}
