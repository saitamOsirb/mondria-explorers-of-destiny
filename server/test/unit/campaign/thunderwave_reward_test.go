package campaign_test

import (
 "encoding/json"
 "testing"
 "github.com/saitamOsirb/mondria-explorers-of-destiny/server/src/campaign"
)

func TestThunderwaveRewardDelivery(t *testing.T) {
 run := map[string]any{"bag": []any{map[string]any{"kind":"ration","quantity":float64(19)}}, "revision":float64(3)}
 old := map[string]any{"poke":float64(500)}
 next, receipt, changed := campaign.GrantThunderwaveReward(run,old)
 if !changed || receipt["poke"] != 500 || next["revision"] != float64(4) { t.Fatal(next,receipt) }
 items := receipt["items"].([]map[string]any)
 if items[0]["kind"]!="reviver-seed" || items[0]["destination"]!="bag" || items[1]["destination"]!="reserved" {t.Fatal(items)}
 if len(run["bag"].([]any))!=1 {t.Fatal("input mutated")}
 _,_,changed=campaign.GrantThunderwaveReward(next,receipt)
 if changed {t.Fatal("duplicate delivery")}
 raw,_:=json.Marshal(receipt)
 var saved map[string]any
 if err:=json.Unmarshal(raw,&saved);err!=nil {t.Fatal(err)}
 _,_,n:=campaign.ClaimReservedThunderwaveItems(next,saved)
 if n!=0 {t.Fatal("full bag accepted claim")}
 next["bag"]=[]any{}
 claimed,updated,n:=campaign.ClaimReservedThunderwaveItems(next,saved)
 if n!=1 || claimed["bag"].([]any)[0].(map[string]any)["kind"]!="rawst-berry" {t.Fatal(claimed,n)}
 _,_,n=campaign.ClaimReservedThunderwaveItems(claimed,updated)
 if n!=0 {t.Fatal("duplicate claim")}
}
