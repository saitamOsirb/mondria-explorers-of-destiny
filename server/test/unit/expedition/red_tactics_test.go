package expedition_test

import (
	"encoding/json"
	"os"
	"path/filepath"
	"testing"

	"github.com/google/uuid"
	"github.com/saitamOsirb/mondria-explorers-of-destiny/server/src/expedition"
	"github.com/saitamOsirb/mondria-explorers-of-destiny/server/src/dungeon/progression"
	"github.com/saitamOsirb/mondria-explorers-of-destiny/server/test/unit/progression/fixture"
)

func TestCampaignCompanionTactics(t *testing.T) {
	for _,kind:=range []string{"MOVES","COMBAT_TYPES","COMBAT_WEIGHTS","MOVEMENT"} {t.Setenv("MONDRIA_PMD_"+kind+"_JSON","")}
	path:=filepath.Join(t.TempDir(),"species.json")
	if err:=os.WriteFile(path,fixture.Catalog(),0600);err!=nil{t.Fatal(err)}
	t.Setenv("MONDRIA_PMD_SPECIES_JSON",path)
	catalog,err:=progression.Shared(path);if err!=nil{t.Fatal(err)}
	save:=map[string]any{"id":uuid.NewString(),"hero":float64(1),"partner":float64(4),"story":float64(11),"teamName":"Team"}
	engine:=expedition.New()
	var run,first,revisit map[string]any
	request:=func(kind,action string,turn map[string]any)map[string]any{
		t.Helper()
		cmd:=map[string]any{"kind":"expedition","version":1,"requestId":"tactics","action":action}
		if turn!=nil{cmd["turn"]=turn}
		raw,err:=json.Marshal(cmd);if err!=nil{t.Fatal(err)}
		event,next,f,r,err:=engine.Expedition(save,map[string]any{"kind":kind,"command":string(raw),"runId":run["runId"],"requestId":"tactics"},run,first,revisit)
		if err!=nil||next==nil{t.Fatalf("expedition %v %+v",err,event)}
		run,first,revisit=next,f,r
		return event["event"].(map[string]any)
	}
	view:=func(event map[string]any)map[string]any{return event["view"].(map[string]any)}
	tactic:=func(event map[string]any)map[string]any{return view(event)["companionTactics"].(map[string]any)}
	initial:=tactic(request("expedition","state",nil))
	if initial["selected"]!=float64(0)||len(initial["available"].([]any))!=3{t.Fatal(initial)}
	selectTactic:=func(id int)map[string]any{return map[string]any{"type":"companion-tactic","tacticId":id,"expectedRevision":run["revision"]}}
	turn:=run["turn"]
	if request("expedition","turn",selectTactic(9))["accepted"]!=false{t.Fatal("locked tactic accepted")}
	if request("expedition","turn",selectTactic(2))["accepted"]!=true||run["turn"]!=turn{t.Fatal("tactic change consumed a turn")}
	// An old revision is rejected without altering the active choice.
	stale:=selectTactic(0)
	if request("expedition","turn",selectTactic(3))["accepted"]!=true||request("expedition","turn",stale)["accepted"]!=false{t.Fatal("revision fence")}
	engine=expedition.New()
	if tactic(request("expedition","state",nil))["selected"]!=float64(3){t.Fatal("tactic lost on restore")}
	// A deterministic open test room, no real saved player state is changed.
	geometry:=func(level int,enemy bool) {
		t.Helper()
		p,err:=catalog.At(4,level);if err!=nil{t.Fatal(err)}
		b,err:=catalog.Bounds(4,level);if err!=nil{t.Fatal(err)}
		member:=run["companionProgress"].(map[string]any)
		member["dungeonLevel"],member["dungeonExperience"]=float64(level),float64(p.Experience)
		member["expLevelStart"],member["expNextLevel"]=float64(b.Start),float64(*b.Next)
		run["storyCompanionVitals"]=map[string]any{"hp":float64(p.MaxHP),"maxHp":float64(p.MaxHP)}
		run["floor"]=map[string]any{"dungeonId":"tiny-woods","number":1,"width":7,"height":7,
			"rows":[]string{"#######","#.....#","#.....#","#.....#","#.....#","#....>#","#######"},
			"rooms":[]map[string]any{{"id":0,"x":1,"y":1,"width":5,"height":5}},
			"spawn":map[string]any{"x":1,"y":1},"stairs":map[string]any{"x":5,"y":5}}
		h:=run["hero"].(map[string]any);h["x"],h["y"]=float64(1),float64(1)
		run["storyCompanionPosition"]=map[string]any{"x":float64(4),"y":float64(4)}
		run["groundItems"],run["traps"]=[]any{},[]any{}
		run["enemies"]=[]any{}
		if enemy{run["enemies"]=[]any{map[string]any{"id":"enemy","x":3,"y":4,"speciesId":16,"redPmdId":16,"redLevel":3,"hp":100,"maxHp":100,"attack":1,"defense":0}}}
	}
	wait:=func()map[string]any{return request("expedition","turn",map[string]any{"type":"wait","expectedRevision":run["revision"]})}
	at:=func(x,y float64)bool{p:=run["storyCompanionPosition"].(map[string]any);return p["x"]==x&&p["y"]==y}
	geometry(15,false)
	if request("expedition","turn",selectTactic(9))["accepted"]!=true{t.Fatal("wait tactic not unlocked")}
	if wait()["accepted"]!=true||!at(4,4){t.Fatal("wait-there companion moved")}
	if request("expedition","turn",selectTactic(0))["accepted"]!=true||wait()["accepted"]!=true||at(4,4){t.Fatal("default tactic did not follow")}
	geometry(15,true)
	if request("expedition","turn",selectTactic(10))["accepted"]!=true{t.Fatal("get-away tactic not unlocked")}
	result:=wait()
	if result["accepted"]!=true||at(4,4){t.Fatal("get-away companion did not flee")}
	for _,raw:=range result["events"].([]any){e:=raw.(map[string]any);if e["type"]=="companion-hit"||e["type"]=="companion-move"{t.Fatal("fleeing companion attacked",e)}}
	// Actual next mission admission preserves the tactic without requiring
	// a move catalog or modifying legacy profiles.
	run["status"]="cleared"
	if tactic(request("next-expedition","state",nil))["selected"]!=float64(10){t.Fatal("tactic lost on next mission")}
	geometry(15,true)
	if request("expedition","turn",selectTactic(0))["accepted"]!=true{t.Fatal("default tactic rejected")}
	// Simulate the original Mt. Steel boss room in the real reducer. A
	// protected guardian cannot be damaged before all 3 dialogue checkpoints.
	run["dungeonId"],run["floorNumber"],run["totalFloors"]="mt-steel",float64(9),float64(9)
	floor:=run["floor"].(map[string]any)
	floor["dungeonId"],floor["number"]="mt-steel",float64(9)
	run["enemies"]=[]any{map[string]any{"id":"guardian","x":3,"y":4,"speciesId":227,"redPmdId":252,"redLevel":10,"hp":100,"maxHp":100,"attack":1,"defense":0,"boss":true}}
	delete(run,"encounter")
	if wait()["accepted"]!=false{t.Fatal("boss intro bypassed")}
	for step:=0;step<3;step++{
		if request("expedition","turn",map[string]any{"type":"scene-next","expectedStep":step,"expectedRevision":run["revision"]})["accepted"]!=true{t.Fatal("boss dialogue rejected",step)}
	}
	result=wait()
	hit:=false
	for _,raw:=range result["events"].([]any){e:=raw.(map[string]any);if e["type"]=="companion-hit"&&e["entityId"]=="guardian"{hit=true}}
	if result["accepted"]!=true||!hit{t.Fatal("companion did not fight released boss",result)}
}
