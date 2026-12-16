package mechanics_test

import (
	"testing"

	"github.com/saitamOsirb/mondria-explorers-of-destiny/server/src/dungeon/mechanics"
)

func TestSecondaryEffectAbilities(t *testing.T) {
	for _, tc := range []struct {
		attacker, target, chance, roll int
		want bool
	}{
		{25,1,10,9,true}, {25,1,10,10,false},
		{175,1,10,19,true}, {175,1,10,20,false},
		{175,290,100,0,false}, {25,10,100,0,false},
		{113,1,60,99,true}, {25,1,100,99,true},
		{0,0,10,9,true}, {175,1,10,-1,false},
	} {
		if got:=mechanics.SecondaryEffect(tc.attacker,tc.target,tc.chance,tc.roll);got!=tc.want {
			t.Fatalf("%+v: got %v",tc,got)
		}
	}
}
