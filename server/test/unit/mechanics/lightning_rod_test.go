package mechanics_test

import (
	"testing"
	"github.com/saitamOsirb/mondria-explorers-of-destiny/server/src/dungeon/mechanics"
)

func TestLightningRod(t *testing.T) {
	for _, id := range []int{104,105,111,112,334,335} {
		if !mechanics.HasLightningRod(id) { t.Fatal(id) }
	}
	if mechanics.HasLightningRod(25) || mechanics.HasLightningRod(0) { t.Fatal("non-holder") }
}
