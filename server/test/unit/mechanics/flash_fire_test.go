package mechanics_test

import (
 "testing"
 "github.com/saitamOsirb/mondria-explorers-of-destiny/server/src/dungeon/mechanics"
)

func TestFlashFire(t *testing.T) {
 for _,id:=range []int{37,38,58,59,77,78,136,253,254} {
  if !mechanics.FlashFireImmune(id,"TYPE_FIRE") {t.Fatal("missing immunity",id)}
  if mechanics.FlashFireImmune(id,"TYPE_WATER"){t.Fatal("unexpected immunity",id)}
  if mechanics.FlashFireNextBoost(id,0)!=1||mechanics.FlashFireNextBoost(id,1)!=2||mechanics.FlashFireNextBoost(id,2)!=2{t.Fatal("counter",id)}
  if mechanics.FlashFireAttackStage(id,"TYPE_FIRE",10,2)!=12 || mechanics.FlashFireAttackStage(id,"TYPE_WATER",10,2)!=10 || mechanics.FlashFireAttackStage(id,"TYPE_FIRE",20,2)!=20 {t.Fatal("attack stages",id)}
 }
 if mechanics.FlashFireImmune(1,"TYPE_FIRE") || mechanics.FlashFireNextBoost(1,0)!=0 || mechanics.FlashFireAttackStage(1,"TYPE_FIRE",10,2)!=10 {t.Fatal("non-holder")}
}
