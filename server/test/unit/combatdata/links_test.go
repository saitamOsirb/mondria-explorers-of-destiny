package combatdata_test

import (
 "reflect"
 "testing"
 "github.com/saitamOsirb/mondria-explorers-of-destiny/server/src/dungeon/combatdata"
)

func TestLinkChainsAndPrice(t *testing.T){
 ids:=[]int{154,217,182,83}
 if err:=combatdata.ValidateLinks(ids,10);err!=nil{t.Fatal(err)}
 for _,tc:=range []struct{mask,head int;want []int}{{10,0,[]int{0,1}},{10,2,[]int{2,3}},{14,0,[]int{0,1,2,3}},{0,1,[]int{1}}}{
  got,err:=combatdata.Chain(ids,tc.mask,tc.head)
  if err!=nil||!reflect.DeepEqual(got,tc.want){t.Fatal(tc,got,err)}
 }
 if _,err:=combatdata.Chain(ids,10,1);err==nil{t.Fatal("trailing slot used")}
 for _,mask:=range []int{-1,1,16,15}{if combatdata.ValidateLinks(ids,mask)==nil{t.Fatal("invalid mask",mask)}}
 for _,charge:=range []int{151,100,60,75,348,153,205,156,8}{
  if combatdata.ValidateLinks([]int{154,charge},2)==nil||combatdata.ValidateLinks([]int{charge,154},2)==nil{t.Fatal("charge linked",charge)}
 }
 for _,tc:=range []struct{old,next,money,want int;outcome string}{{0,14,500,350,"updated"},{14,14,350,350,"unchanged"},{14,10,350,350,"updated"},{10,14,149,149,"insufficient"},{0,1,500,500,"invalid"}}{
  got,outcome,err:=combatdata.ChangeLinks(ids,tc.old,tc.next,tc.money)
  if err!=nil||got!=tc.want||outcome!=tc.outcome{t.Fatal(tc,got,outcome,err)}
 }
}
func TestExhaustedLinkedGroup(t *testing.T){
 slots:=[]combatdata.Slot{{MoveID:154,PP:0,MaxPP:22},{MoveID:217,PP:19,MaxPP:20},{MoveID:182,PP:3,MaxPP:17},{MoveID:83,PP:2,MaxPP:17}}
 if mask,err:=combatdata.PruneLinks(slots,10);err!=nil||mask!=8{t.Fatal(mask,err)}
 if mask,err:=combatdata.PruneLinks(slots,14);err!=nil||mask!=0{t.Fatal(mask,err)}
}
