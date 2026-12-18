package mechanics_test

import (
 "testing"
 "github.com/saitamOsirb/mondria-explorers-of-destiny/server/src/dungeon/mechanics"
)

func TestTrappingContact(t *testing.T) {
 for _,id:=range []int{50,51,353} {
  if !mechanics.TrappingContact(id,1,[]string{"TYPE_GRASS"},11,99,99) || mechanics.TrappingContact(id,1,[]string{"TYPE_FLYING"},0,0,99) || mechanics.TrappingContact(id,1,nil,12,0,99) {t.Fatal("arena trap",id)}
 }
 for _,id:=range []int{81,82,324} {
  if !mechanics.TrappingContact(id,1,[]string{"TYPE_STEEL"},99,11,99) || mechanics.TrappingContact(id,1,[]string{"TYPE_NORMAL"},0,0,99) || mechanics.TrappingContact(id,1,[]string{"TYPE_STEEL"},0,12,99) {t.Fatal("magnet pull",id)}
 }
 if mechanics.TrappingContact(1,1,[]string{"TYPE_STEEL"},0,0,99){t.Fatal("non-holder")}
}

func TestShadowTagContact(t *testing.T) {
 for _, id := range []int{227,388} {
  if !mechanics.TrappingContact(id,1,[]string{"TYPE_FLYING"},99,99,11) || mechanics.TrappingContact(id,1,nil,99,99,12) || mechanics.TrappingContact(id,1,nil,99,99,-1) { t.Fatal("shadow tag",id) }
 }
 if mechanics.TrappingContact(1,1,nil,99,99,0) {t.Fatal("non-holder")}
}
