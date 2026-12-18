package mechanics_test

import (
	"testing"
	"github.com/saitamOsirb/mondria-explorers-of-destiny/server/src/dungeon/mechanics"
)

func TestShedSkin(t *testing.T) {
	for _, id := range []int{11,14,23,24,147,148,272,291,293,361} {
		if !mechanics.ShedSkinTriggers(id,0) || !mechanics.ShedSkinTriggers(id,49) || mechanics.ShedSkinTriggers(id,50) || mechanics.ShedSkinTriggers(id,-1) { t.Fatal(id) }
	}
	if mechanics.ShedSkinTriggers(1,0) { t.Fatal("non-holder") }
}
