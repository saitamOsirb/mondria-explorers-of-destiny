package mechanics_test

import (
	"testing"

	"github.com/saitamOsirb/mondria-explorers-of-destiny/server/src/dungeon/mechanics"
)

func TestLowHPTypeBoost(t *testing.T) {
	for _, tc := range []struct {
		id int
		typ string
	}{
		{1,"TYPE_GRASS"}, {4,"TYPE_FIRE"}, {7,"TYPE_WATER"}, {15,"TYPE_BUG"},
		{277,"TYPE_GRASS"}, {280,"TYPE_FIRE"}, {283,"TYPE_WATER"}, {338,"TYPE_BUG"},
	} {
		for _, hp := range []int{1,24,25} {
			if !mechanics.LowHPTypeBoost(tc.id,tc.typ,hp,101) { t.Fatal(tc,hp) }
		}
		for _, hp := range []int{0,26,100} {
			if mechanics.LowHPTypeBoost(tc.id,tc.typ,hp,101) { t.Fatal(tc,hp) }
		}
		if mechanics.LowHPTypeBoost(tc.id,"TYPE_NORMAL",1,100) { t.Fatal(tc) }
	}
	if mechanics.LowHPTypeBoost(25,"TYPE_FIRE",1,100) || mechanics.LowHPTypeBoost(1,"TYPE_GRASS",1,0) { t.Fatal("invalid ability or HP") }
}
