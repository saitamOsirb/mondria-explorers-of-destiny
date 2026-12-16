package campaign_test

import (
 "encoding/json"
 "testing"
 "github.com/saitamOsirb/mondria-explorers-of-destiny/server/src/campaign"
)

func TestReservedReunionItems(t *testing.T) {
 run := map[string]any{"bag":[]any{map[string]any{"kind":"ration","quantity":float64(20)}}}
 _, receipt, _ := campaign.GrantReunionReward(run,nil)
 // Emulate the JSONB round trip performed by PostgreSQL.
 raw,_ := json.Marshal(receipt)
 var saved map[string]any
 if err:=json.Unmarshal(raw,&saved);err!=nil{t.Fatal(err)}
 _,_,n:=campaign.ClaimReservedReunionItems(run,saved)
 if n!=0{t.Fatal("full bag accepted claim")}
 run["bag"]=[]any{}
 next,result,n:=campaign.ClaimReservedReunionItems(run,saved)
 if n!=3||len(next["bag"].([]any))!=3{t.Fatal(next,n)}
 _,_,n=campaign.ClaimReservedReunionItems(next,result)
 if n!=0{t.Fatal("duplicate claim")}
}
