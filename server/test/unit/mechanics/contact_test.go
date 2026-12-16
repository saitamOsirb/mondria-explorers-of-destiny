package mechanics_test

import (
 "testing"
 "github.com/saitamOsirb/mondria-explorers-of-destiny/server/src/dungeon/mechanics"
)

func TestReactiveContactPolicy(t *testing.T){
 for _,tc:=range []struct{id,damage int;eligible bool;want int}{
  {343,15,true,7},{344,2,true,1},{343,1,true,0},{343,0,true,0},{343,15,false,0},{25,15,true,0},
 }{if got:=mechanics.RoughSkinDamage(tc.id,tc.damage,tc.eligible);got!=tc.want{t.Fatal(tc,got)}}
 for _,tc:=range []struct{id int;physical bool;roll,spore,want int}{
  {25,true,11,0,mechanics.ContactParalysis},
  {25,true,12,0,0},{25,false,0,0,0},
  {29,false,11,0,mechanics.ContactPoison},
  {126,false,11,0,mechanics.ContactBurn},
  {46,true,11,0,mechanics.ContactPoison},
  {46,true,11,1,mechanics.ContactParalysis},
  {46,true,11,2,mechanics.ContactSleep},
  {46,false,11,2,0},{46,true,12,2,0},{46,true,11,3,0},
  {1,true,0,0,0},
 }{
  got:=mechanics.ContactFlags(tc.id,true,tc.physical,tc.roll,tc.roll,tc.roll,tc.spore,tc.roll)
  if got!=tc.want{t.Fatal(tc,got)}
  if mechanics.ContactFlags(tc.id,false,tc.physical,0,0,0,tc.spore,0)!=0{t.Fatal("ineligible contact",tc)}
 }
}
