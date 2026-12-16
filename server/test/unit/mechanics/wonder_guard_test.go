package mechanics_test

import (
	"testing"
	"github.com/saitamOsirb/mondria-explorers-of-destiny/server/src/dungeon/mechanics"
)

func TestWonderGuard(t *testing.T) {
	for _, effect := range []int{0,1,2,3} {
		if mechanics.WonderGuardBlocks(317,"TYPE_FIRE",effect) != (effect != 3) { t.Fatal(effect) }
		if mechanics.WonderGuardBlocks(317,"TYPE_NONE",effect) || mechanics.WonderGuardBlocks(316,"TYPE_FIRE",effect) { t.Fatal(effect) }
	}
	for _, damage := range []int{0,1,25,999} {
		want := damage
		if want > 0 { want = 1 }
		if mechanics.WonderGuardRegularDamage(317,damage)!=want || mechanics.WonderGuardRegularDamage(316,damage)!=damage { t.Fatal(damage) }
	}
}
