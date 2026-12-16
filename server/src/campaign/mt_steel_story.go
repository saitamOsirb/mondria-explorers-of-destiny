package campaign

import (
 "context"
 "os"
 "github.com/saitamOsirb/mondria-explorers-of-destiny/server/src/dungeon/progression"
 "github.com/saitamOsirb/mondria-explorers-of-destiny/server/src/dungeon/combatdata"
 "github.com/saitamOsirb/mondria-explorers-of-destiny/server/src/dungeon/recruitment"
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

func steelStory(ctx context.Context,tx pgx.Tx,owner int64,save,run,cmd object)(object,error){
 hero,_:=run["hero"].(object)
 if run["status"]!="cleared" || run["dungeonId"]!="mt-steel" || hero["individualId"]!=save["id"] || save["story"]!=float64(11) || save["cave"]!=float64(5) { return protocol.Failure("STORY_LOCKED"),nil }
 step:=int(save["steelStep"].(float64))
 balance:=int(save["teamMoney"].(float64))
 receipt,_:=save["steelReward"].(object)
 next,cash,reward:=AdvanceMtSteelStory(step,cmd["expectedStep"],balance,receipt)
 response:=object{}
 if step>=3 && step<7 && receipt!=nil && cmd["expectedStep"]==float64(step) {
  if step==3 { next=4 } else {
   path:=os.Getenv("MONDRIA_PMD_SPECIES_JSON");if path=="" {return protocol.Failure("STORY_CATALOG_MISSING"),nil}
   c,err:=progression.Shared(path);if err!=nil{return nil,err}
   state,h,p,err:=persistence.EnsureTeamAreas(ctx,tx,owner,protocol.Str(save,"id"),c);if err!=nil{return nil,err}
   if state.Introduction!=step-4 {return protocol.Failure("STORY_LOCKED"),nil}
   var moves *combatdata.Catalog
   name:=""
   if step==5 {
    if raw,exists:=cmd["nickname"];exists {var ok bool;name,ok=raw.(string);if !ok||name!=""&&!recruitment.ValidNickname(name){return protocol.Failure("INVALID_COMMAND"),nil}}
    m,t,w:=os.Getenv("MONDRIA_PMD_MOVES_JSON"),os.Getenv("MONDRIA_PMD_COMBAT_TYPES_JSON"),os.Getenv("MONDRIA_PMD_COMBAT_WEIGHTS_JSON")
    if m==""||t==""||w=="" {return protocol.Failure("STORY_CATALOG_MISSING"),nil}
    moves,err=combatdata.Shared(m,t,w,c);if err!=nil{return nil,err}
   }
   advanced,changed,err:=state.AdvanceIntroduction(c,moves,h,p,step-4,name);if err!=nil{return nil,err};if !changed{return protocol.Failure("STORY_LOCKED"),nil}
   if _,err=tx.Exec(ctx,"UPDATE mondria_explorers_team_areas SET state_json=$2,updated_at=now() WHERE campaign_id=$1",save["id"],advanced);err!=nil{return nil,err}
   response["reserves"]=advanced.Reserves
   if advanced.Introduction==3 {plan,err:=advanced.Departure(c,h,p,2);if err!=nil{return nil,err};response["departure"]=plan}
   next=step+1
  }
 }
 if next!=step {
  if _,err:=tx.Exec(ctx,"UPDATE"+persistence.CampaignTable+"SET mt_steel_step=$2,team_money=$3,mt_steel_reward=$4 WHERE id=$1",save["id"],next,cash,reward);err!=nil{return nil,err}
 }
 response["kind"]="mt-steel-story";response["step"]=next;response["reward"]=reward;response["teamMoney"]=cash
 return response,tx.Commit(ctx)
}
