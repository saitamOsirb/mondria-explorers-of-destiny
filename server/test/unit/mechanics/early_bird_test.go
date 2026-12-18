package mechanics_test

import (
	"testing"

	"github.com/saitamOsirb/mondria-explorers-of-destiny/server/src/dungeon/mechanics"
)

func TestEarlyBirdSleepTurns(t *testing.T) {
	for _, id := range []int{84,85,115,165,166,177,178,228,253,254,298,299,300} {
		for _, tc := range []struct{ turns, want int }{{0,0},{1,1},{2,1},{5,2},{6,3},{127,127}} {
			if got := mechanics.EarlyBirdSleepTurns(id,tc.turns); got != tc.want {
				t.Fatalf("species %d: turns %d got %d want %d",id,tc.turns,got,tc.want)
			}
		}
	}
	if mechanics.EarlyBirdSleepTurns(1,5) != 5 {
		t.Fatal("non-holder duration changed")
	}
}
