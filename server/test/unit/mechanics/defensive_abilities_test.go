package mechanics_test

import (
	"testing"

	"github.com/saitamOsirb/mondria-explorers-of-destiny/server/src/dungeon/mechanics"
)

func TestDefensiveAbilities(t *testing.T) {
	for _, id := range []int{72, 73, 349, 402, 403, 404, 405, 406, 407} {
		if !mechanics.ProtectsStats(id) { t.Fatal(id) }
	}
	if mechanics.ProtectsStats(25) || mechanics.ProtectsStats(0) { t.Fatal("unexpected protection") }
	for _, id := range []int{86, 87, 143, 183, 184, 266, 321, 322, 323, 350, 351, 391, 392, 393} {
		if mechanics.DefensiveTypeMultiplier(id,"TYPE_FIRE",65536)!=32768 ||
			mechanics.DefensiveTypeMultiplier(id,"TYPE_ICE",58982)!=29491 ||
			mechanics.DefensiveTypeMultiplier(id,"TYPE_WATER",65536)!=65536 { t.Fatal(id) }
	}
	if mechanics.DefensiveTypeMultiplier(25,"TYPE_FIRE",65536)!=65536 { t.Fatal("unexpected resistance") }
}
