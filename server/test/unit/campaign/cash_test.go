package campaign_test

import (
 "testing"
 "github.com/saitamOsirb/mondria-explorers-of-destiny/server/src/campaign"
)

func TestThunderwaveCash(t *testing.T) {
 for _, tc := range []struct{ before int; settled bool; want int }{
  {0,false,500},{125,false,625},{99499,false,99999},{99500,false,99500},{99999,false,99999},{500,true,500},
 } {
  balance, settled := campaign.SettleThunderwaveCash(tc.before,tc.settled)
  if balance!=tc.want || !settled {t.Fatalf("case %+v: got %d %t",tc,balance,settled)}
  again,_ := campaign.SettleThunderwaveCash(balance,settled)
  if again!=balance {t.Fatal("duplicate cash")}
 }
}
