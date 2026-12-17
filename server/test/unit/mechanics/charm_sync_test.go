package mechanics_test

import (
 "testing"
 "github.com/saitamOsirb/mondria-explorers-of-destiny/server/src/dungeon/mechanics"
)

func TestCharmAndSynchronize(t *testing.T) {
 charm,sync:=0,0
 for id:=1;id<=419;id++ {
  if mechanics.HasCuteCharm(id){charm=id}
  if mechanics.HasSynchronize(id){sync=id}
 }
 if charm==0||sync==0{t.Fatal("missing species")}
 if !mechanics.CuteCharmTriggers(charm,true,11)||mechanics.CuteCharmTriggers(charm,true,12)||mechanics.CuteCharmTriggers(charm,false,0){t.Fatal("charm")}
 for _, status:=range []string{"burn","poison","bad-poison","paralysis"} {
  if !mechanics.SynchronizeEligible(sync,status,1,-1,true)||mechanics.SynchronizeEligible(sync,status,2,0,true)||mechanics.SynchronizeEligible(sync,status,1,0,false){t.Fatal(status)}
 }
 if mechanics.SynchronizeEligible(sync,"sleep",1,0,true)||mechanics.SynchronizeEligible(sync,"burn",0,0,true){t.Fatal("invalid propagation")}
 for _,id:=range []int{79, 80, 108, 124, 199, 245, 246, 263, 339, 345, 346, 347, 364, 365}{if !mechanics.BlocksInfatuation(id){t.Fatal(id)}}
}
