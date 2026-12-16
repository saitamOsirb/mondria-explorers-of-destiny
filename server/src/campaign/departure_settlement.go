package campaign

import (
 "context"
 "encoding/json"
 "os"
 "github.com/jackc/pgx/v5"
 "github.com/saitamOsirb/mondria-explorers-of-destiny/server/src/dungeon/progression"
 "github.com/saitamOsirb/mondria-explorers-of-destiny/server/src/dungeon/recruitment"
 "github.com/saitamOsirb/mondria-explorers-of-destiny/server/src/persistence"
)

func settleDepartureReserve(ctx context.Context,tx pgx.Tx,owner int64,id string,event object)error{
 raw,err:=json.Marshal(event["reserveResult"]);if err!=nil{return err}
 delete(event,"reserveResult")
 var actors []recruitment.ExpeditionResident
 if err=json.Unmarshal(raw,&actors);err!=nil{return err}
 c,err:=progression.Shared(os.Getenv("MONDRIA_PMD_SPECIES_JSON"));if err!=nil{return err}
 state,h,p,err:=persistence.EnsureTeamAreas(ctx,tx,owner,id,c);if err!=nil{return err}
 next,err:=state.SettleExpedition(c,h,p,actors);if err!=nil{return err}
 if _,err=tx.Exec(ctx,"UPDATE mondria_explorers_team_areas SET state_json=$2,updated_at=now() WHERE campaign_id=$1",id,next);err!=nil{return err}
 plan,err:=next.Departure(c,h,p,2);if err!=nil{return err}
 event["reserves"]=next.Reserves
 event["departure"]=plan
 return nil
}
