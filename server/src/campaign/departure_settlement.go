package campaign

import (
 "context"
 "encoding/json"
 "fmt"
 "os"
 "github.com/jackc/pgx/v5"
 "github.com/saitamOsirb/mondria-explorers-of-destiny/server/src/dungeon/progression"
 "github.com/saitamOsirb/mondria-explorers-of-destiny/server/src/dungeon/recruitment"
 "github.com/saitamOsirb/mondria-explorers-of-destiny/server/src/persistence"
)

func settleDepartureReserve(ctx context.Context,tx pgx.Tx,owner int64,id string,event object)error{
 raw,err:=json.Marshal(event["reserveResult"]);if err!=nil{return err}
 delete(event,"reserveResult")
 var actors []struct{Member recruitment.Member `json:"member"`}
 if err=json.Unmarshal(raw,&actors);err!=nil{return err}
 if len(actors)!=1{return fmt.Errorf("invalid-departure-settlement")}
 c,err:=progression.Shared(os.Getenv("MONDRIA_PMD_SPECIES_JSON"));if err!=nil{return err}
 state,h,p,err:=persistence.EnsureTeamAreas(ctx,tx,owner,id,c);if err!=nil{return err}
 m:=actors[0].Member
 for i,row:=range state.Reserves{
  if row.Member.ID!=m.ID{continue}
  if m.ID!=state.DepartureReserveID||m.PMDID!=row.Member.PMDID||m.Name!=row.Member.Name||m.Role!=row.Member.Role||m.IQ!=row.Member.IQ||m.Progress.Experience<row.Member.Progress.Experience||m.Progress.Level<row.Member.Progress.Level{return fmt.Errorf("invalid-departure-identity")}
  // Return a permanent resident to the area healed; retain earned progression.
  m.Progress.HP=m.Progress.MaxHP
  for k:=range m.Moves{m.Moves[k].PP=m.Moves[k].MaxPP}
  state.Reserves[i].Member=m
  if err=state.Validate(c,h,p);err!=nil{return err}
  if _,err=tx.Exec(ctx,"UPDATE mondria_explorers_team_areas SET state_json=$2,updated_at=now() WHERE campaign_id=$1",id,state);err!=nil{return err}
  event["reserves"]=state.Reserves
  return nil
 }
 return fmt.Errorf("departure-resident-not-found")
}
