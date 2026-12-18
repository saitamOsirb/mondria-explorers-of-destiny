package expedition_test

import (
 "encoding/json"
 "os"
 "path/filepath"
 "testing"

 "github.com/google/uuid"
 "github.com/saitamOsirb/mondria-explorers-of-destiny/server/src/dungeon/progression"
 "github.com/saitamOsirb/mondria-explorers-of-destiny/server/src/expedition"
 "github.com/saitamOsirb/mondria-explorers-of-destiny/server/test/unit/progression/fixture"
)

func TestRoughSkinInCampaign(t *testing.T){
 raw:=fixture.Catalog()
 species,err:=progression.Parse(raw);if err!=nil{t.Fatal(err)}
 m,ty,w:=fixture.Combat(species)
 dir:=t.TempDir()
 for key,data:=range map[string][]byte{"SPECIES":raw,"MOVES":m,"COMBAT_TYPES":ty,"COMBAT_WEIGHTS":w}{
  path:=filepath.Join(dir,key+".json")
  if err=os.WriteFile(path,data,0600);err!=nil{t.Fatal(err)}
  t.Setenv("MONDRIA_PMD_"+key+"_JSON",path)
 }
 t.Setenv("MONDRIA_PMD_MOVEMENT_JSON","")
 profile,err:=species.Species(343,false);if err!=nil{t.Fatal(err)}
 for _,action:=range []string{"move","attack"}{
 for _,sleeping:=range []bool{false,true}{
  engine:=expedition.New()
  save:=map[string]any{"id":uuid.NewString(),"hero":float64(1),"partner":float64(4),"story":float64(11),"teamName":"Contact"}
  var run,first map[string]any
  request:=func(action string,turn map[string]any)map[string]any{
   t.Helper()
   cmd:=map[string]any{"kind":"expedition","version":1,"requestId":"contact-test","action":action}
   if turn!=nil{cmd["turn"]=turn}
   wire,err:=json.Marshal(cmd);if err!=nil{t.Fatal(err)}
   response,next,prior,_,err:=engine.Expedition(save,map[string]any{"kind":"expedition","command":string(wire),"runId":run["runId"],"requestId":"contact-test"},run,first,nil)
   if err!=nil||next==nil{t.Fatal("expedition",err,response)}
   run,first=next,prior
   return response["event"].(map[string]any)
  }
  request("state",nil)
  run["floor"]=map[string]any{"dungeonId":"tiny-woods","number":1,"width":5,"height":5,"rows":[]string{"#####","#...#","#...#","#..>#","#####"},"rooms":[]map[string]any{{"id":0,"x":1,"y":1,"width":3,"height":3}},"spawn":map[string]any{"x":1,"y":2},"stairs":map[string]any{"x":3,"y":3}}
  hero:=run["hero"].(map[string]any);hero["x"],hero["y"]=float64(1),float64(2)
  run["storyCompanionPosition"]=map[string]any{"x":1,"y":1}
  enemy:=map[string]any{"id":"rough-skin","x":2,"y":2,"speciesId":profile.DexID,"redPmdId":343,"redLevel":3,"hp":100,"maxHp":100,"attack":1,"defense":0,"redMoves":[]map[string]any{}}
  if sleeping{enemy["sleepTurns"]=3}
  run["enemies"]=[]map[string]any{enemy};run["groundItems"]=[]any{};run["traps"]=[]any{}
  turn:=map[string]any{"type":action,"dx":1,"dy":0,"expectedRevision":run["revision"]}
  if action=="move"{turn["slot"]=0}
  event:=request("turn",turn)
  if event["accepted"]!=true{t.Fatal(event)}
  hit,recoil:=0,0
  for _,raw:=range event["events"].([]any){
   e:=raw.(map[string]any)
   if e["type"]=="hit"&&e["entityId"]=="rough-skin"{hit+=int(e["amount"].(float64))}
   if e["type"]=="residual-damage"&&e["status"]=="rough-skin"&&e["entityId"]==hero["individualId"]{recoil+=int(e["amount"].(float64))}
  }
  if hit<2{t.Fatal("fixture did not land a damaging move",event)}
  want:=min(hit/2,int(hero["hp"].(float64)));if sleeping{want=0}
  if recoil!=want{t.Fatal("rough skin contact damage",action,sleeping,hit,recoil,want,event)}
 }
 }
}
