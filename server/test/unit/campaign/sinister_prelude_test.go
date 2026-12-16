package campaign_test

import (
 "testing"
 "github.com/saitamOsirb/mondria-explorers-of-destiny/server/src/campaign"
)

func TestSinisterPrelude(t *testing.T){
 step,clears:=0,0
 if next,ok:=campaign.AdvanceSinisterPrelude(step,clears,float64(5));ok||next!=step{t.Fatal("skip")}
 for i:=1;i<=3;i++{
  var ok bool
  step,ok=campaign.AdvanceSinisterPrelude(step,clears,float64(0))
  if !ok||step!=1{t.Fatal("ordinary morning",step)}
  if next,ok:=campaign.AdvanceSinisterPrelude(step,clears,float64(1));ok||next!=1{t.Fatal("manual outing credit")}
  step,clears=campaign.SettleSinisterOuting(step,clears)
  want:=0;if i==3{want=2}
  if step!=want||clears!=i{t.Fatal("outing settlement",step,clears)}
  if n,c:=campaign.SettleSinisterOuting(step,clears);n!=step||c!=clears{t.Fatal("duplicate settlement",n,c)}
 }
 for expected:=2;expected<=5;expected++{
  if n,ok:=campaign.AdvanceSinisterPrelude(step,2,float64(expected));ok||n!=step{t.Fatal("early scene",expected)}
  next,ok:=campaign.AdvanceSinisterPrelude(step,clears,float64(expected))
  if !ok||next!=step+1{t.Fatal("scene transition",expected,next)}
  if n,ok:=campaign.AdvanceSinisterPrelude(next,clears,float64(expected));ok||n!=next{t.Fatal("stale confirmation")}
  step=next
 }
 if step!=6{t.Fatal("unlock",step)}
 if n,c:=campaign.SettleSinisterOuting(step,clears);n!=6||c!=3{t.Fatal("terminal state changed")}
}
