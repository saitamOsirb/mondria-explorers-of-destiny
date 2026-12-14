package expedition_test

import (
	"encoding/json"
	"os"
	"path/filepath"
	"testing"

	"github.com/google/uuid"
	"github.com/saitamOsirb/mondria-explorers-of-destiny/server/src/dungeon/iq"
	"github.com/saitamOsirb/mondria-explorers-of-destiny/server/src/dungeon/progression"
	"github.com/saitamOsirb/mondria-explorers-of-destiny/server/src/expedition"
	"github.com/saitamOsirb/mondria-explorers-of-destiny/server/test/unit/progression/fixture"
)

// Synthetic catalog and room, exercising the production enemy move reducer.
func TestCampaignIQIncomingMoves(t *testing.T){
	raw:=fixture.Catalog()
	c,err:=progression.Parse(raw);if err!=nil{t.Fatal(err)}
	m,ty,w:=fixture.Combat(c)
	var defs map[string]any
	if err=json.Unmarshal(m,&defs);err!=nil{t.Fatal(err)}
	rows:=defs["moves"].([]any)
	rows[154].(map[string]any)["accuracy1"]=30
	for _,v:=range []struct{id int;symbol,effect,kind,reach string}{
		{111,"MOVE_HYPNOSIS","MoveDescriptionSleep","TYPE_PSYCHIC","MOVE_RANGE_CUTS_CORNERS_FOE"},
		{13,"MOVE_CONFUSE_RAY","MoveDescriptionConfuseRay","TYPE_GHOST","MOVE_RANGE_FRONT_FOE"},
	}{
		row:=rows[v.id].(map[string]any)
		row["symbol"],row["effectKey"],row["type"],row["rangeID"]=v.symbol,v.effect,v.kind,v.reach
		row["basePower"]=float64(0)
	}
	m,err=json.Marshal(defs);if err!=nil{t.Fatal(err)}
	for k,b:=range map[string][]byte{"SPECIES":raw,"MOVES":m,"COMBAT_TYPES":ty,"COMBAT_WEIGHTS":w}{
		p:=filepath.Join(t.TempDir(),k+".json")
		if err=os.WriteFile(p,b,0600);err!=nil{t.Fatal(err)}
		t.Setenv("MONDRIA_PMD_"+k+"_JSON",p)
	}
	t.Setenv("MONDRIA_PMD_MOVEMENT_JSON","")
	engine:=expedition.New()
	save:=map[string]any{"id":uuid.NewString(),"hero":float64(1),"partner":float64(4),"story":float64(11),"teamName":"IQ"}
	req:=func(run map[string]any,turn map[string]any)(map[string]any,map[string]any){
		t.Helper()
		action:="state"
		cmd:=map[string]any{"kind":"expedition","version":1,"requestId":"iq-incoming"}
		if turn!=nil{action="turn";cmd["turn"]=turn}
		cmd["action"]=action
		b,e:=json.Marshal(cmd);if e!=nil{t.Fatal(e)}
		event,next,_,_,e:=engine.Expedition(save,map[string]any{"kind":"expedition","command":string(b),"runId":run["runId"],"requestId":"iq-incoming"},run,nil,nil)
		if e!=nil||next==nil{t.Fatalf("expedition %v %+v",e,event)}
		return next,event["event"].(map[string]any)
	}
	base,_:=req(nil,nil)
	base["floor"]=map[string]any{"dungeonId":"tiny-woods","number":1,"width":7,"height":7,
		"rows":[]string{"#######","#.....#","#.....#","#.....#","#.....#","#....>#","#######"},
		"rooms":[]map[string]any{{"id":0,"x":1,"y":1,"width":5,"height":5}},
		"spawn":map[string]any{"x":1,"y":1},"stairs":map[string]any{"x":5,"y":5}}
	h:=base["hero"].(map[string]any);h["x"],h["y"]=float64(1),float64(1)
	base["storyCompanionPosition"]=map[string]any{"x":5,"y":4}
	base["groundItems"],base["traps"]=[]any{},[]any{}
	snapshot,err:=json.Marshal(base);if err!=nil{t.Fatal(err)}
	step:=func(seed,id,skill int)(map[string]any,map[string]any){
		t.Helper()
		var run map[string]any
		if err:=json.Unmarshal(snapshot,&run);err!=nil{t.Fatal(err)}
		run["seed"]=seed
		leader:=iq.Default();leader.Points=999
		if skill!=0{
			s,ok,err:=leader.Set(skill,true);if err!=nil||!ok{t.Fatal(s,err)}
			leader=s
		}
		run["redIQ"]=map[string]any{"hero":leader,"companion":iq.Default()}
		run["enemies"]=[]map[string]any{{"id":"iq-foe","x":2,"y":1,"speciesId":16,"redPmdId":16,"redLevel":3,"hp":100,"maxHp":100,"attack":1,"defense":0,
			"redMoves":[]map[string]any{{"moveId":id,"pp":22,"maxPp":22}}}}
		next,event:=req(run,map[string]any{"type":"wait","expectedRevision":run["revision"]})
		if event["accepted"]!=true{t.Fatal(event)}
		return next,event
	}
	turns:=func(run map[string]any,key string)int{
		state,_:=run["redHeroConditions"].(map[string]any)
		n,_:=state[key].(float64)
		return int(n)
	}
	sleep,_:=step(1,111,0)
	protected,_:=step(1,111,17)
	if turns(sleep,"sleepTurns")<=0||turns(protected,"sleepTurns")!=0{t.Fatal("Nonsleeper did not prevent sleep")}
	confused,_:=step(1,13,0)
	cured,_:=step(1,13,18)
	n:=turns(confused,"confusionTurns")
	if n<7||turns(cured,"confusionTurns")!=(n-1)/2+1{t.Fatal("Self-Curer duration",n,turns(cured,"confusionTurns"))}
	hasHit:=func(event map[string]any)bool{
		for _,raw:=range event["events"].([]any){e:=raw.(map[string]any);if e["type"]=="enemy-hit"&&e["entityId"]=="iq-foe"{return true}}
		return false
	}
	found:=false
	for seed:=0;seed<32;seed++{
		_,normal:=step(seed,154,0)
		if !hasHit(normal){continue}
		found=true
		_,evading:=step(seed,154,5)
		if hasHit(evading){t.Fatal("Quick Dodger did not reduce 30% accuracy to zero")}
		break
	}
	if !found{t.Fatal("fixture failed to generate baseline hit")}
}
