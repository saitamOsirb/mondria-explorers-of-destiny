package mechanics_test

import (
	"testing"
	"github.com/saitamOsirb/mondria-explorers-of-destiny/server/src/dungeon/mechanics"
)

func TestCombatTablePort(t *testing.T) {
	for _, kind := range []string{"attack","defense","accuracy","evasion"} {
		if mechanics.StageMultiplier(kind,10)!=256 { t.Fatal(kind) }
		for stage:=0;stage<=20;stage++ { if mechanics.StageMultiplier(kind,stage)<=0 { t.Fatal(kind,stage) } }
	}
	if mechanics.StageMultiplier("attack",0)!=64 || mechanics.StageMultiplier("evasion",20)!=38 { t.Fatal("stage boundaries") }
	if !mechanics.IsPhysical("TYPE_GHOST") || mechanics.IsPhysical("TYPE_FIRE") { t.Fatal("physical classification") }
	for _, tc := range []struct{ move, a,b string; exposed bool; effect int; multiplier int64 }{
		{"TYPE_NORMAL","TYPE_GHOST","TYPE_NONE",false,0,32768},
		{"TYPE_FIRE","TYPE_GRASS","TYPE_BUG",false,3,147456},
		{"TYPE_NORMAL","TYPE_NONE","TYPE_NONE",false,2,65536},
	} {
		e,m:=mechanics.TypeEffect(tc.move,tc.a,tc.b,tc.exposed)
		if e!=tc.effect || m!=tc.multiplier { t.Fatalf("%+v: %d %d",tc,e,m) }
	}
	if mechanics.NaturePowerMove(-1)!=219 || mechanics.NaturePowerMove(999)!=219 || mechanics.NaturePowerMove(2)!=30 { t.Fatal("tileset boundaries") }
}
