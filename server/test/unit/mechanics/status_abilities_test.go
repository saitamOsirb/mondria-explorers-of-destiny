package mechanics_test

import (
	"testing"
	"github.com/saitamOsirb/mondria-explorers-of-destiny/server/src/dungeon/mechanics"
)

func TestSpeciesStatusAbilities(t *testing.T) {
	for _, tc := range []struct{ id int; status string }{
		{53,"paralysis"}, {79,"confusion"}, {96,"sleep"}, {56,"sleep"},
		{143,"poison"}, {143,"bad-poison"}, {118,"burn"}, {243,"freeze"},
	} {
		if !mechanics.AbilityBlocksStatus(tc.id,tc.status) { t.Fatal(tc) }
	}
	for _, id := range []int{0,1,25,420,999} {
		for _, status := range []string{"paralysis","confusion","sleep","poison","bad-poison","burn","freeze"} {
			if mechanics.AbilityBlocksStatus(id,status) { t.Fatal(id,status) }
		}
	}
	if mechanics.AbilityBlocksStatus(53,"sleep") || mechanics.AbilityBlocksStatus(143,"burn") { t.Fatal("cross-status immunity") }
}
