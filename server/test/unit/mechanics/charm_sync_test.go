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

func TestSharedContactPolicy(t *testing.T) {
 if !mechanics.ContactEligible(4,2,1,-1,false,false,false) {
  t.Fatal("adjacent surviving defender must react")
 }
 for _, c := range []struct{ damage,hp,dx,dy int; asleep,frozen,charging bool }{
  {0,2,1,0,false,false,false}, {4,0,1,0,false,false,false},
  {4,2,2,0,false,false,false}, {4,2,0,0,false,false,false},
  {4,2,1,0,true,false,false}, {4,2,1,0,false,true,false}, {4,2,1,0,false,false,true},
 } {
  if mechanics.ContactEligible(c.damage,c.hp,c.dx,c.dy,c.asleep,c.frozen,c.charging){t.Fatal(c)}
 }
 for id:=1;id<=419;id++ {
  if !mechanics.HasCuteCharm(id){continue}
  flags:=mechanics.ContactReactionFlags(id,true,true,99,99,99,0,99,0)
  if flags&mechanics.ContactCharm==0{t.Fatal("missing charm flag",id)}
  if mechanics.ContactReactionFlags(id,false,true,0,0,0,0,0,0)!=0{t.Fatal("ineligible defender",id)}
  if mechanics.ContactReactionFlags(id,true,false,99,99,99,0,99,0)&mechanics.ContactCharm!=0{t.Fatal("nonphysical charm",id)}
 }
}

func TestSynchronizeSourceActive(t *testing.T) {
 for _, status := range []string{"burn", "poison", "bad-poison"} {
  if !mechanics.SynchronizeSourceActive(1,status,status,0) || mechanics.SynchronizeSourceActive(0,status,status,0) || mechanics.SynchronizeSourceActive(1,status,"",0) { t.Fatal(status) }
 }
 if !mechanics.SynchronizeSourceActive(1,"paralysis","",1) || mechanics.SynchronizeSourceActive(1,"paralysis","",0) || mechanics.SynchronizeSourceActive(1,"sleep","sleep",0) { t.Fatal("invalid source") }
}
