package mechanics_test

import (
	"testing"

	"github.com/saitamOsirb/mondria-explorers-of-destiny/server/src/dungeon/mechanics"
)

func TestLevitateDamageImmunity(t *testing.T) {
	for _, id := range []int{92,93,94,109,110,200,354,415,416} {
		if !mechanics.BlocksGroundDamage(id,"TYPE_GROUND") || mechanics.BlocksGroundDamage(id,"TYPE_ELECTRIC") {
			t.Fatal(id)
		}
	}
	for _, id := range []int{0,1,25,16,419,420,999} {
		if mechanics.BlocksGroundDamage(id,"TYPE_GROUND") { t.Fatal(id) }
	}
}
