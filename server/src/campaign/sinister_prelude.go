package campaign

import (
 "context"
 "github.com/jackc/pgx/v5"
 "github.com/saitamOsirb/mondria-explorers-of-destiny/server/src/persistence"
 "github.com/saitamOsirb/mondria-explorers-of-destiny/server/src/protocol"
)

// Separate story checkpoint: 0 ordinary dawn, 1 free missions, 2 special
// dawn, 3 Team Meanies, 4 following dawn, 5 Caterpie request, 6 unlocked.
// Native EVENT_M01E03A_L003 checks CLEAR_COUNT >= 3.
func AdvanceSinisterPrelude(step,clears int,expected any)(int,bool){
 if expected!=float64(step)||clears<0||clears>3{return step,false}
 switch step{
 case 0: if clears<3{return 1,true}
 case 2,3,4,5: if clears==3{return step+1,true}
 }
 return step,false
}

// Count a successful revisit only after the authoritative expedition settles.
// Revisits stand in for ordinary rescue days until the request board exists.
func SettleSinisterOuting(step,clears int)(int,int){
 if step!=1||clears<0||clears>=3{return step,clears}
 clears++
 if clears==3{return 2,clears}
 return 0,clears
}

func sinisterPrelude(ctx context.Context,tx pgx.Tx,save,main,revisit,cmd object)(object,error){
 if save["steelStep"]!=float64(7)||main["dungeonId"]!="mt-steel"||main["status"]!="cleared"||revisit["status"]=="active"{
  return protocol.Failure("STORY_LOCKED"),nil
 }
 for k:=range cmd{if k!="kind"&&k!="requestId"&&k!="expectedStep"{return protocol.Failure("INVALID_COMMAND"),nil}}
 step:=int(save["sinisterStep"].(float64))
 clears:=int(save["sinisterClears"].(float64))
 next,changed:=AdvanceSinisterPrelude(step,clears,cmd["expectedStep"])
 if changed{
  if _,err:=tx.Exec(ctx,"UPDATE"+persistence.CampaignTable+"SET sinister_step=$2 WHERE id=$1",save["id"],next);err!=nil{return nil,err}
 }
 return object{"kind":"sinister-prelude","step":next,"clears":clears},tx.Commit(ctx)
}
