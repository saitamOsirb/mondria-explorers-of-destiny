package mechanics_test

import (
	"testing"
	"github.com/saitamOsirb/mondria-explorers-of-destiny/server/src/dungeon/mechanics"
)

func TestTerrainMatrix(t *testing.T) {
	want := [4][4]bool{{false,true,false,false},{false,true,true,false},{false,true,true,true},{true,true,true,true}}
	for m := 0; m < 4; m++ {
		for terrain := 0; terrain < 4; terrain++ {
			if mechanics.CanOccupyTerrain(m,terrain) != want[m][terrain] { t.Fatalf("movement %d terrain %d",m,terrain) }
		}
	}
	for m := 0; m < 6; m++ {
		for _, lava := range []bool{false,true} {
			want := m
			if m == 4 { want=0; if lava { want=1 } }
			if m == 5 { want=1; if lava { want=0 } }
			if mechanics.CrossableTerrain(m,lava) != want { t.Fatalf("type %d lava %t",m,lava) }
		}
	}
	for _, role := range []string{"leader","companion","enemy"} {
		for _, canMove := range []bool{false,true} {
			if mechanics.AutonomousMovement(role,canMove) != (role=="leader" || canMove) { t.Fatal(role,canMove) }
		}
	}
}

func TestSpeedSchedule(t *testing.T) {
	want := [][]int{{7,15,23},{3,7,11,15,19,23},{1,3,5,7,9,11,13,15,17,19,21,23},{1,2,3,5,6,7,9,10,11,13,14,15,17,18,19,21,22,23}}
	for stage:=0;stage<=4;stage++ {
		for phase:=0;phase<24;phase++ {
			expected:=stage==4
			if stage<4 { for _, p:=range want[stage] { if p==phase { expected=true } } }
			if mechanics.SpeedCanAct(stage,phase)!=expected { t.Fatal(stage,phase) }
			if mechanics.NextSpeedPhase(phase)!=(phase+1)%24 { t.Fatal(phase) }
		}
	}
}

func TestCombatThresholdsAndQ8(t *testing.T) {
	for roll:=0;roll<100;roll++ {
		if mechanics.ConfusionSkipsAttack(roll)!=(roll<70) || mechanics.SecondaryParalysis(roll)!=(roll<10) { t.Fatal(roll) }
	}
	for _, row:=range [][3]int64{{256,256,256},{128,64,32},{2,64,1}, {-1,256,-1}} {
		if mechanics.MultiplyQ8(row[0],row[1])!=row[2] { t.Fatal(row) }
	}
	if got:=mechanics.MultiplyQ8(25597,25597);got!=(int64(25597)*25597+128)/256 { t.Fatal(got) }
}
