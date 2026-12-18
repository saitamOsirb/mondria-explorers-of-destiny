package mechanics_test

import (
 "testing"
 "github.com/saitamOsirb/mondria-explorers-of-destiny/server/src/dungeon/mechanics"
)

func TestTrappingContact(t *testing.T) {
 for _,id:=range []int{50,51,353} {
  if !mechanics.TrappingContact(id,1,[]string{"TYPE_GRASS"},11,99) || mechanics.TrappingContact(id,1,[]string{"TYPE_FLYING"},0,0) || mechanics.TrappingContact(id,1,nil,12,0) {t.Fatal("arena trap",id)}
 }
 for _,id:=range []int{81,82,324} {
  if !mechanics.TrappingContact(id,1,[]string{"TYPE_STEEL"},99,11) || mechanics.TrappingContact(id,1,[]string{"TYPE_NORMAL"},0,0) || mechanics.TrappingContact(id,1,[]string{"TYPE_STEEL"},0,12) {t.Fatal("magnet pull",id)}
 }
 if mechanics.TrappingContact(1,1,[]string{"TYPE_STEEL"},0,0){t.Fatal("non-holder")}
}
