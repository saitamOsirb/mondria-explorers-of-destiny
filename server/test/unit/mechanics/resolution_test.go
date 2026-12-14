package mechanics_test

import (
	"testing"
	"github.com/saitamOsirb/mondria-explorers-of-destiny/server/src/dungeon/mechanics"
)

func TestNativeAccuracy(t *testing.T) {
	for _, a := range []int{84,256,512} {
		for _, e := range []int{38,256,512} {
			for accuracy:=0;accuracy<=125;accuracy++ {
				for roll:=0;roll<100;roll++ {
					want:=accuracy
					if accuracy<=100 { want=(accuracy*a/256)*e/256 }
					got:=mechanics.AccuracyCheck(accuracy,roll,a,e)
					if got["threshold"]!=want || got["hit"]!=(accuracy>100 || roll<want) { t.Fatal(accuracy,a,e,roll,got) }
				}
			}
		}
	}
}

func TestNativeChargePolicy(t *testing.T) {
	for _, row:=range []struct{kind string; id,called int; allowed bool; multiplier int}{
		{"flying",136,0,true,256},{"bouncing",57,0,true,512},{"flying",1,0,false,256},
		{"diving",32,0,true,512},{"diving",1,0,false,256},{"digging",119,118,true,512},
		{"digging",119,0,false,256},{"digging",296,0,true,512},{"",1,0,true,256},
	} {
		got:=mechanics.ChargeHitPolicy(row.kind,row.id,row.called)
		if got["allowed"]!=row.allowed || got["multiplierQ8"]!=row.multiplier { t.Fatal(row,got) }
	}
	if !mechanics.ChargeTerrainAllowed("digging",true,true) || mechanics.ChargeTerrainAllowed("digging",true,false) || mechanics.ChargeTerrainAllowed("diving",true,true) || !mechanics.ChargeTerrainAllowed("diving",false,false) { t.Fatal("terrain") }
}

func TestNativeVitalsAndStages(t *testing.T) {
	if mechanics.ClampStage(19,3)!=20 || mechanics.ClampStage(1,-3)!=0 || mechanics.ClampStage(10,2)!=12 { t.Fatal("stage") }
	if mechanics.BasicDamage(10,5)!=11 || mechanics.BasicDamage(1,50)!=1 { t.Fatal("damage") }
	got:=mechanics.CompanionRecovery(5,40,180)
	if got["hp"]!=6 || got["recoveryCarry"]!=20 { t.Fatal(got) }
	got=mechanics.CompanionRecovery(39,40,180)
	if got["hp"]!=40 || got["recoveryCarry"]!=0 { t.Fatal(got) }
	if mechanics.GrowVitals(5,10,13)!=8 || mechanics.GrowVitals(9,10,7)!=7 { t.Fatal("growth") }
}

func TestNativeDirectionAndMagnitude(t *testing.T) {
	for index,want:=range [8][2]int{{0,1},{-1,1},{-1,0},{-1,-1},{0,-1},{1,-1},{1,0},{1,1}} {
		got:=mechanics.Direction(index)
		if got["dx"]!=want[0] || got["dy"]!=want[1] { t.Fatal(index,got) }
	}
	for index,want:=range []int{5,10,15,25,30,35,40} {
		got:=mechanics.MagnitudeSample(index)
		if got["level"]!=index+4 || got["baseDamage"]!=want { t.Fatal(index,got) }
	}
}
