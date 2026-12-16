package app_test

import (
 "encoding/json"
 "os"
 "path/filepath"
 "testing"

 "github.com/google/uuid"
 "github.com/jackc/pgx/v5/pgxpool"
 "github.com/saitamOsirb/mondria-explorers-of-destiny/server/src/campaign"
 "github.com/saitamOsirb/mondria-explorers-of-destiny/server/src/dungeon/progression"
 "github.com/saitamOsirb/mondria-explorers-of-destiny/server/src/persistence"
 "github.com/saitamOsirb/mondria-explorers-of-destiny/server/src/protocol"
 "github.com/saitamOsirb/mondria-explorers-of-destiny/server/src/town"
 "github.com/saitamOsirb/mondria-explorers-of-destiny/server/test/unit/progression/fixture"
)

// Exercise the actual campaign session, row locks and persistent team/shop
// state; never use the player's real database.
func TestMtSteelIntroductionSession(t *testing.T) {
 dsn:=os.Getenv("EXPLORERS_TEST_DATABASE_URL")
 if dsn=="" {t.Skip("requires disposable PostgreSQL")}
 ctx:=t.Context()
 db,err:=pgxpool.New(ctx,dsn);if err!=nil{t.Fatal(err)};defer db.Close()
 if _,err=db.Exec(ctx,persistence.Schema);err!=nil{t.Fatal(err)}
 dir:=t.TempDir()
 var raw map[string]any
 if err=json.Unmarshal(fixture.Catalog(),&raw);err!=nil{t.Fatal(err)}
 raw["profiles"].([]any)[80].(map[string]any)["friendArea"]=41
 species,err:=json.Marshal(raw);if err!=nil{t.Fatal(err)}
 catalog,err:=progression.Parse(species);if err!=nil{t.Fatal(err)}
 m,ty,w:=fixture.Combat(catalog)
 raw=nil
 if err=json.Unmarshal(m,&raw);err!=nil{t.Fatal(err)}
 rows:=raw["moves"].([]any)
 for _,v:=range []struct{id int;symbol string}{{83,"MOVE_METAL_SOUND"},{188,"MOVE_THUNDERSHOCK"}}{row:=rows[v.id].(map[string]any);row["symbol"]=v.symbol;row["basePP"]=17}
 m,err=json.Marshal(raw);if err!=nil{t.Fatal(err)}
 for _,v:=range []struct{key string;data []byte}{{"MONDRIA_PMD_SPECIES_JSON",species},{"MONDRIA_PMD_MOVES_JSON",m},{"MONDRIA_PMD_COMBAT_TYPES_JSON",ty},{"MONDRIA_PMD_COMBAT_WEIGHTS_JSON",w}}{
  path:=filepath.Join(dir,v.key+".json");if err=os.WriteFile(path,v.data,0600);err!=nil{t.Fatal(err)};t.Setenv(v.key,path)
 }
 id:=uuid.NewString();const owner int64=42
 _,err=db.Exec(ctx,`INSERT INTO mondria_explorers_campaigns(id,account_id,hero_species,partner_species,hero_name,partner_name,team_name,post_rescue_step,thunderwave_step,mt_steel_step,mt_steel_reward,team_money)
 VALUES($1,$2,1,4,'Hero','Partner','Team',11,5,3,'{"poke":500,"cashCredited":500,"items":[]}',500)`,id,owner)
 if err!=nil{t.Fatal(err)};defer db.Exec(ctx,"DELETE FROM mondria_explorers_campaigns WHERE id=$1",id)
 run:=protocol.Object{"status":"cleared","dungeonId":"mt-steel","hero":protocol.Object{"individualId":id}}
 if _,err=db.Exec(ctx,"INSERT INTO mondria_explorers_campaign_expeditions(campaign_id,run_json) VALUES($1,$2)",id,run);err!=nil{t.Fatal(err)}
 connect:=func()*campaign.Session{
  s:=&campaign.Session{Participant:town.Participant{DB:db,Owner:owner},Town:&town.Plaza{}}
  event,err:=s.Handle(ctx,protocol.Object{"kind":"select","id":id});if err!=nil||event["kind"]!="selected"{t.Fatal(event,err)}
  return s
 }
 s:=connect()
 advance:=func(expected any,nickname any,want int){
  cmd:=protocol.Object{"kind":"mt-steel-story"};if expected!=nil{cmd["expectedStep"]=expected};if nickname!=nil{cmd["nickname"]=nickname}
  event,err:=s.Handle(ctx,cmd);if err!=nil||event["kind"]!="mt-steel-story"||event["step"]!=want||event["teamMoney"]!=500{t.Fatal(event,err)}
 }
 advance(nil,nil,3);advance(float64(5),nil,3)
 advance(float64(3),nil,4);advance(float64(4),nil,5)
 s=connect();advance(nil,nil,5);advance(float64(4),nil,5)
 advance(float64(5),"Mag",6);advance(float64(5),"Duplicate",6)
 s=connect();advance(float64(6),nil,7);advance(float64(6),nil,7)
 event,err:=s.Handle(ctx,protocol.Object{"kind":"team-plan","reserveId":"foreign-id"});if err!=nil||event["kind"]!="error"{t.Fatal(event,err)}
 event,err=s.Handle(ctx,protocol.Object{"kind":"team-plan","reserveId":"story-magnemite"});if err!=nil||event["kind"]!="team-plan"{t.Fatal(event,err)}
 s=connect()
 tx,err:=db.Begin(ctx);if err!=nil{t.Fatal(err)};defer tx.Rollback(ctx)
 state,h,p,err:=persistence.EnsureTeamAreas(ctx,tx,owner,id,catalog)
 if err!=nil||h!=1||p!=4||state.Introduction!=3||state.DepartureReserveID!="story-magnemite"||len(state.Reserves)!=1||state.Reserves[0].Member.Name!="Mag"||!state.Owned.Has(12)||!state.Owned.Has(18)||!state.Owned.Has(41){t.Fatal(state,err)}
 shop,err:=persistence.TeamAreaShop(ctx,tx,owner,id,catalog,8)
 if err!=nil||shop.Outcome!="purchased"||shop.Money!=370{t.Fatal(shop,err)}
 if err=tx.Commit(ctx);err!=nil{t.Fatal(err)}
 event,err=s.Handle(ctx,protocol.Object{"kind":"team-release","reserveId":"story-magnemite","confirmed":false})
 if err!=nil||event["kind"]!="error"{t.Fatal(event,err)}
 event,err=s.Handle(ctx,protocol.Object{"kind":"team-release","reserveId":"foreign-id","confirmed":true})
 if err!=nil||event["kind"]!="team-release"||event["released"]!=false{t.Fatal(event,err)}
 event,err=s.Handle(ctx,protocol.Object{"kind":"team-release","reserveId":"story-magnemite","confirmed":true})
 if err!=nil||event["kind"]!="team-release"||event["released"]!=true{t.Fatal(event,err)}
 s=connect()
 event,err=s.Handle(ctx,protocol.Object{"kind":"team-release","reserveId":"story-magnemite","confirmed":true})
 if err!=nil||event["kind"]!="team-release"||event["released"]!=false{t.Fatal(event,err)}
 tx,err=db.Begin(ctx);if err!=nil{t.Fatal(err)};defer tx.Rollback(ctx)
 state,_,_,err=persistence.EnsureTeamAreas(ctx,tx,owner,id,catalog)
 if err!=nil||len(state.Reserves)!=0||state.DepartureReserveID!=""||!state.Owned.Has(41){t.Fatal(state,err)}
 if err=tx.Commit(ctx);err!=nil{t.Fatal(err)}
}
