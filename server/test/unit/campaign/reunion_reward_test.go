package campaign_test

import (
 "testing"
 "github.com/saitamOsirb/mondria-explorers-of-destiny/server/src/campaign"
)

func TestReunionGrant(t *testing.T) {
 run := map[string]any{"bag": []any{map[string]any{"kind":"ration","quantity":float64(19)}}, "revision":float64(2)}
 next, receipt, changed := campaign.GrantReunionReward(run,nil)
 if !changed || receipt["delivered"] != true || len(next["bag"].([]any)) != 2 || next["revision"] != float64(3) { t.Fatal(next,receipt) }
 items := receipt["items"].([]map[string]any)
 if items[0]["destination"] != "bag" || items[1]["destination"] != "reserved" || items[2]["destination"] != "reserved" { t.Fatal(items) }
 if len(run["bag"].([]any)) != 1 { t.Fatal("input mutated") }
 _, _, changed = campaign.GrantReunionReward(next,receipt)
 if changed { t.Fatal("duplicate grant") }
}
