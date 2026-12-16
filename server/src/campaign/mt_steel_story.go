package campaign

import (
 "context"
 "github.com/jackc/pgx/v5"
 "github.com/saitamOsirb/mondria-explorers-of-destiny/server/src/persistence"
 "github.com/saitamOsirb/mondria-explorers-of-destiny/server/src/protocol"
)

// AdvanceMtSteelStory uses a separate checkpoint so no prior campaign index changes.
// A receipt is terminal even when native cash would exceed the money ceiling.
// Items 20/73 are reserved in the receipt until the actual item rules exist.
func AdvanceMtSteelStory(step int, expected any, balance int, receipt object) (int,int,object) {
 if step < 0 || step >= 3 || expected != float64(step) { return step,balance,receipt }
 if step == 0 && receipt == nil {
  if balance < 0 || balance > MaxTeamMoney { return step,balance,receipt }
  next,_ := SettleThunderwaveCash(balance,false)
  receipt = object{"poke":500,"cashCredited":next-balance,"items":[]object{
   {"nativeId":20,"kind":"pecha-scarf","quantity":1,"destination":"pending-item-support"},
   {"nativeId":73,"kind":"ginseng","quantity":1,"destination":"pending-item-support"},
  }}
  balance=next
 }
 if receipt == nil { return step,balance,receipt }
 return step+1,balance,receipt
}

func steelStory(ctx context.Context,tx pgx.Tx,save,run,cmd object)(object,error){
 hero,_:=run["hero"].(object)
 if run["status"]!="cleared" || run["dungeonId"]!="mt-steel" || hero["individualId"]!=save["id"] || save["story"]!=float64(11) || save["cave"]!=float64(5) { return protocol.Failure("STORY_LOCKED"),nil }
 step:=int(save["steelStep"].(float64))
 balance:=int(save["teamMoney"].(float64))
 receipt,_:=save["steelReward"].(object)
 next,cash,reward:=AdvanceMtSteelStory(step,cmd["expectedStep"],balance,receipt)
 if next!=step {
  if _,err:=tx.Exec(ctx,"UPDATE"+persistence.CampaignTable+"SET mt_steel_step=$2,team_money=$3,mt_steel_reward=$4 WHERE id=$1",save["id"],next,cash,reward);err!=nil{return nil,err}
 }
 return object{"kind":"mt-steel-story","step":next,"reward":reward,"teamMoney":cash},tx.Commit(ctx)
}
