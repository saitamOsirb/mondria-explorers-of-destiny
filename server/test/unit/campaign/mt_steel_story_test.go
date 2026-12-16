package campaign_test
import (
 "testing"
 "github.com/saitamOsirb/mondria-explorers-of-destiny/server/src/campaign"
)
func TestMtSteelStoryReceipt(t *testing.T){
 for _,balance:=range []int{0,99499,99500,99999}{
  step,cash,receipt:=campaign.AdvanceMtSteelStory(0,nil,balance,nil)
  if step!=0||cash!=balance||receipt!=nil {t.Fatal("read awarded reward")}
  step,cash,receipt=campaign.AdvanceMtSteelStory(0,float64(0),balance,nil)
  want:=balance;if balance<=99499{want+=500}
  if step!=1||cash!=want||receipt["cashCredited"]!=want-balance {t.Fatal(step,cash,receipt)}
  step,cash,receipt=campaign.AdvanceMtSteelStory(step,float64(0),cash,receipt)
  if step!=1||cash!=want {t.Fatal("duplicate award")}
  step,cash,receipt=campaign.AdvanceMtSteelStory(step,float64(1),cash,receipt)
  step,cash,receipt=campaign.AdvanceMtSteelStory(step,float64(2),cash,receipt)
  if step!=3||cash!=want {t.Fatal("bad final checkpoint")}
 }
}
