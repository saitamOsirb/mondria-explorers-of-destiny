package mechanics_test

import (
	"testing"
	"github.com/saitamOsirb/mondria-explorers-of-destiny/server/src/dungeon/mechanics"
)

func TestStatusCounters(t *testing.T) {
	for n := 0; n <= 12; n++ {
		left, active, ended := mechanics.StatusCounter(n)
		want := n-1
		if want < 0 { want = 0 }
		if left != want || active != (n>0) || ended != (n==1) { t.Fatal(n,left,active,ended) }
	}
	for n := 0; n <= 2; n++ {
		left, attack, movement, ended := mechanics.ParalysisCounter(n)
		if left != max(0,n-1) || attack != (n>0) || movement != (n==2) || ended != (n==1) { t.Fatal(n) }
	}
}

func TestDamageAndHealingBoundaries(t *testing.T) {
	for _, tc := range []struct{ hp, count, interval, amount int; frozen bool; next, damage int }{
		{20,3,4,5,false,2,0},
		{20,1,4,5,false,4,5},
		{2,0,4,5,false,4,2},
		{20,0,4,5,true,4,0},
	} {
		n,d := mechanics.DamageTick(tc.hp,tc.count,tc.interval,tc.amount,tc.frozen)
		if n!=tc.next || d!=tc.damage { t.Fatalf("%+v: %d %d",tc,n,d) }
	}
	if mechanics.BoundedHealing(8,10,9)!=2 || mechanics.BoundedHealing(10,10,9)!=0 || mechanics.BoundedHealing(2,10,3)!=3 || mechanics.BoundedHealing(2,10,-1)!=0 { t.Fatal("healing") }
}
