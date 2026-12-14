package mechanics_test

import (
	"reflect"
	"testing"

	"github.com/saitamOsirb/mondria-explorers-of-destiny/server/src/dungeon/mechanics"
)

func TestSpeedCounters(t *testing.T) {
	up := []int{0, 1, 2, 0, 255}
	down := []int{1, 0, 0, 0, 0}
	if got := mechanics.SpeedStage(up, down, 1, false); got != 3 { t.Fatal(got) }
	if got := mechanics.SpeedStage(up, down, 1, true); got != 2 { t.Fatal(got) }
	if got := mechanics.SpeedStage(up, down, 4, false); got != 4 { t.Fatal(got) }
	if got := mechanics.SpeedStage(down, up, 0, true); got != 0 { t.Fatal(got) }
	if got := mechanics.TickSpeed(up); !reflect.DeepEqual(got, []int{0,0,1,0,254}) { t.Fatal(got) }
	if up[1] != 1 { t.Fatal("input mutated") }
	for roll:=0;roll<2;roll++ {
		if mechanics.SpeedDuration("up",roll)!=9+roll || mechanics.SpeedDuration("down",roll)!=7+roll { t.Fatal(roll) }
	}
}

func TestChainRules(t *testing.T) {
	for roll:=0;roll<4;roll++ {
		if mechanics.ChainCount("random",roll)!=2+roll { t.Fatal(roll) }
	}
	for _, row := range []struct{kind string; count int; modifiers []int}{
		{"rolling",5,[]int{256,384,512,640,768}},
		{"triple-kick",3,[]int{256,512,768}},
		{"double",2,[]int{256,256}},
		{"twineedle",2,[]int{256,256}},
		{"random",2,[]int{256,256,256,256,256}},
	} {
		if mechanics.ChainCount(row.kind,0)!=row.count { t.Fatal(row.kind) }
		for index,want:=range row.modifiers {
			if mechanics.ChainModifier(row.kind,index)!=want { t.Fatal(row.kind,index) }
		}
	}
}

func TestChargeAndResidualRules(t *testing.T) {
	for _, weather:=range []string{"clear","sunny","rain","hail","sandstorm","fog"} {
		want:=512
		if weather=="rain" || weather=="hail" || weather=="sandstorm" { want=256 }
		if mechanics.ChargeReleaseMultiplier("solar-beam",weather)!=want { t.Fatal(weather) }
		if mechanics.ChargeImmediate("solar-beam",weather)!=(weather=="sunny") { t.Fatal(weather) }
		if mechanics.ChargeImmediate("digging",weather) || mechanics.ChargeReleaseMultiplier("digging",weather)!=512 { t.Fatal(weather) }
	}
	for _, row:=range []struct{status string; interval,damage int}{{"burn",20,5},{"bad-poison",2,6},{"poison",10,4}} {
		if mechanics.ResidualInterval(row.status)!=row.interval || mechanics.ResidualDamage(row.status)!=row.damage { t.Fatal(row.status) }
	}
}
