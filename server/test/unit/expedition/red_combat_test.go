package expedition_test

import (
	"encoding/json"
 "crypto/sha256"
 "encoding/binary"
 "fmt"
	"os"
	"path/filepath"
	"testing"

	"github.com/google/uuid"
	"github.com/saitamOsirb/mondria-explorers-of-destiny/server/src/dungeon/progression"
	"github.com/saitamOsirb/mondria-explorers-of-destiny/server/src/expedition"
	"github.com/saitamOsirb/mondria-explorers-of-destiny/server/test/unit/progression/fixture"
)

func TestOriginalMovesInCampaign(t *testing.T) {
	raw:=fixture.Catalog()
	species,err:=progression.Parse(raw)
	if err!=nil{t.Fatal(err)}
	m,ty,w:=fixture.Combat(species)
	dir:=t.TempDir()
	for key,data:=range map[string][]byte{"SPECIES":raw,"MOVES":m,"COMBAT_TYPES":ty,"COMBAT_WEIGHTS":w}{
		path:=filepath.Join(dir,key+".json")
		if err:=os.WriteFile(path,data,0600);err!=nil{t.Fatal(err)}
		t.Setenv("MONDRIA_PMD_"+key+"_JSON",path)
	}
	t.Setenv("MONDRIA_PMD_MOVEMENT_JSON","")
	save:=map[string]any{"id":uuid.NewString(),"hero":float64(1),"partner":float64(4),"story":float64(11),"teamName":"Test"}
	engine:=expedition.New()
	var run,first map[string]any
	request:=func(kind,action string,turn map[string]any) map[string]any{
		t.Helper()
		params:=map[string]any{"kind":"expedition","version":1,"requestId":"moves-test","action":action}
		if turn!=nil{params["turn"]=turn}
		raw,err:=json.Marshal(params)
		if err!=nil{t.Fatal(err)}
		response,next,prior,_,err:=engine.Expedition(save,map[string]any{"kind":kind,"command":string(raw),"runId":run["runId"],"requestId":"moves-test"},run,first,nil)
		if err!=nil||next==nil{t.Fatalf("expedition: %v %+v",err,response)}
		run,first=next,prior
		return response["event"].(map[string]any)
	}
	event:=request("expedition","state",nil)
	if event["view"].(map[string]any)["originalMovesEnabled"]!=true{t.Fatal("original moves not projected")}
	gate:=event["view"].(map[string]any)["recruitment"].(map[string]any)
	if gate["enabled"]!=false||gate["reason"]!="dungeon-disabled"{t.Fatal("Tiny Woods recruitment enabled",gate)}
	hero:=run["hero"].(map[string]any)
	moves:=hero["moves"].([]any)
	if len(moves)!=2||moves[0].(map[string]any)["name"]!="Tackle"||moves[0].(map[string]any)["pp"]!=float64(22){t.Fatalf("initial moves: %+v",moves)}
	pilot:=run["redMovePilot"].(map[string]any)
	if pilot["enemyMovesEnabled"]!=true||pilot["companionLearning"]==nil{t.Fatal("companion or enemy AI not initialized")}

	run["floor"]=map[string]any{"dungeonId":"tiny-woods","number":1,"width":5,"height":5,
		"rows":[]string{"#####","#...#","#...#","#..>#","#####"},
		"rooms":[]map[string]any{{"id":0,"x":1,"y":1,"width":3,"height":3}},
		"spawn":map[string]any{"x":1,"y":2},"stairs":map[string]any{"x":3,"y":3}}
	hero["x"],hero["y"]=float64(1),float64(2)
	run["storyCompanionPosition"]=map[string]any{"x":2,"y":1}
	run["storyCompanionVitals"]=map[string]any{"hp":28,"maxHp":28}
	run["enemies"]=[]map[string]any{{"id":"enemy","x":2,"y":2,"speciesId":16,"redPmdId":16,"redLevel":3,"hp":100,"maxHp":100,"attack":1,"defense":0,
		"redMoves":[]map[string]any{{"moveId":154,"pp":22,"maxPp":22}}}}
	run["groundItems"]=[]any{}
	run["traps"]=[]any{}
	turn:=map[string]any{"type":"move","slot":0,"dx":1,"dy":0,"expectedRevision":run["revision"]}
	event=request("expedition","turn",turn)
	if event["accepted"]!=true{t.Fatalf("original attack rejected: %+v",event)}
	pp:=func()any{return run["hero"].(map[string]any)["moves"].([]any)[0].(map[string]any)["pp"]}
	if pp()!=float64(21){t.Fatalf("incorrect PP %v",pp())}
	if request("expedition","turn",turn)["accepted"]!=false||pp()!=float64(21){t.Fatal("duplicate command consumed PP")}
	engine=expedition.New()
	request("expedition","state",nil)
	if pp()!=float64(21){t.Fatal("PP lost after restore")}
	// Disable both companion techniques through the actual authenticated
	// command path, then verify the AI never emits a special-move event.
	beforeTurn:=run["turn"]
	for _,id:=range []int{154,217}{
		cmd:=map[string]any{"type":"companion-move-enabled","moveId":id,"enabled":false,"expectedRevision":run["revision"]}
		if request("expedition","turn",cmd)["accepted"]!=true||run["turn"]!=beforeTurn{t.Fatal("AI setting consumed a turn")}
		if request("expedition","turn",cmd)["accepted"]!=false{t.Fatal("stale AI setting accepted")}
	}
	event=request("expedition","turn",map[string]any{"type":"wait","expectedRevision":run["revision"]})
	if event["accepted"]!=true{t.Fatal("wait rejected")}
	for _,e:=range event["events"].([]any){if e.(map[string]any)["type"]=="companion-move"{t.Fatal("disabled move used by AI")}}
	engine=expedition.New()
	memberView:=request("expedition","state",nil)["view"].(map[string]any)["moveLearning"].([]any)[1].(map[string]any)
	for _,slot:=range memberView["slots"].([]any){if slot.(map[string]any)["enabled"]!=false{t.Fatal("AI setting lost")}}
	// The actual campaign command consumes only owned Gummis and retains
	// individual IQ through a fresh runtime. Seed inventory for this test.
	run["enemies"]=[]any{}
	h:=run["hero"].(map[string]any);h["x"],h["y"]=float64(1),float64(2)
	run["storyCompanionPosition"]=map[string]any{"x":2,"y":1}
	run["bag"]=[]map[string]any{{"kind":"gummi-86","quantity":1},{"kind":"gummi-92","quantity":1}}
	run["belly"],run["bellyDebtTenths"]=float64(40),float64(0)
	meal:=func(role string,id int)map[string]any{return map[string]any{"type":"eat-gummi","role":role,"itemId":id,"expectedRevision":run["revision"]}}
	mealCmd:=meal("hero",86)
	if request("expedition","turn",mealCmd)["accepted"]!=true{t.Fatal("hero gummi rejected")}
	points:=func(role string)any{return run["redIQ"].(map[string]any)[role].(map[string]any)["points"]}
	if points("hero")!=float64(7)||points("companion")!=float64(1)||run["belly"].(float64)<89{t.Fatal("incorrect dual-type meal",run["redIQ"],run["belly"])}
	if request("expedition","turn",mealCmd)["accepted"]!=false||request("expedition","turn",meal("hero",86))["accepted"]!=false{t.Fatal("duplicate or missing Gummi accepted")}
	if request("expedition","turn",meal("companion",92))["accepted"]!=true||points("companion")!=float64(4)||len(run["bag"].([]any))!=0{t.Fatal("companion meal rejected",run["redIQ"],run["bag"])}
	toggle:=func(id int,enabled bool)map[string]any{return map[string]any{"type":"iq-skill","role":"companion","skillId":id,"enabled":enabled,"expectedRevision":run["revision"]}}
	oldTurnIQ:=run["turn"]
	if request("expedition","turn",toggle(4,true))["accepted"]!=false{t.Fatal("locked IQ skill accepted")}
	if request("expedition","turn",toggle(6,true))["accepted"]!=true||request("expedition","turn",toggle(23,true))["accepted"]!=true||run["turn"]!=oldTurnIQ{t.Fatal("IQ group change rejected or spent turn")}
	engine=expedition.New()
	projected:=request("expedition","state",nil)["view"].(map[string]any)["teamIQ"].([]any)
	if projected[0].(map[string]any)["points"]!=float64(7)||projected[1].(map[string]any)["points"]!=float64(4){t.Fatal("IQ restore failed")}
	flags:=int(run["redIQ"].(map[string]any)["companion"].(map[string]any)["flags"].(float64))
	if flags&(1<<6)!=0||flags&(1<<23)==0{t.Fatal("incompatible IQ skills enabled")}
	run["storyCompanionPosition"]=map[string]any{"x":2,"y":1}
	run["enemies"]=[]map[string]any{{"id":"iq-enemy","x":2,"y":2,"speciesId":16,"redPmdId":16,"redLevel":3,"hp":100,"maxHp":100,"attack":1,"defense":0,"redMoves":[]map[string]any{}}}
	event=request("expedition","turn",map[string]any{"type":"wait","expectedRevision":run["revision"]})
	if event["accepted"]!=true{t.Fatal("IQ wait rejected")}
	for _,raw:=range event["events"].([]any){e:=raw.(map[string]any);if e["type"]=="companion-hit"||e["type"]=="companion-move"{t.Fatal("exclusive move user used disabled techniques or basic attack")}}
	// Energy Saver consumes three tenths rather than four over four turns,
	// and the fractional carry survives reconnecting to a new runtime.
	run["enemies"]=[]any{}
	stateIQ:=run["redIQ"].(map[string]any)
	heroIQ:=stateIQ["hero"].(map[string]any)
	oldFlags:=heroIQ["flags"]
	heroIQ["points"]=float64(250)
	run["belly"],run["bellyDebtTenths"],run["redHungerQuarterCarry"]=float64(80),float64(0),float64(0)
	enableEnergy:=map[string]any{"type":"iq-skill","role":"hero","skillId":16,"enabled":true,"expectedRevision":run["revision"]}
	if request("expedition","turn",enableEnergy)["accepted"]!=true{t.Fatal("energy saver rejected")}
	for i:=0;i<4;i++{
		if request("expedition","turn",map[string]any{"type":"wait","expectedRevision":run["revision"]})["accepted"]!=true{t.Fatal("energy saver wait",i)}
		if i==0{engine=expedition.New();request("expedition","state",nil)}
	}
	if run["belly"]!=float64(80)||run["bellyDebtTenths"]!=float64(3)||run["redHungerQuarterCarry"]!=float64(0){t.Fatal("energy saver clock",run["belly"],run["bellyDebtTenths"],run["redHungerQuarterCarry"])}
	// Restore the seeded IQ to its earned value for the existing transition test.
	run["redIQ"].(map[string]any)["hero"]=map[string]any{"points":float64(7),"flags":oldFlags}
	// Persisted synthetic learning offer: exercise the actual command and
	// projection path, independently from automatic level-up queue generation.
	hero=run["hero"].(map[string]any)
	hero["dungeonLevel"],hero["dungeonExperience"]=float64(7),float64(600)
	hero["expLevelStart"],hero["expNextLevel"]=float64(600),float64(700)
	pilot=run["redMovePilot"].(map[string]any)
	pilot["heroLearning"]=map[string]any{"pending":[]int{182},"deferred":[]int{}}
	member:=run["companionProgress"].(map[string]any)
	member["dungeonLevel"],member["dungeonExperience"]=float64(7),float64(60)
	member["expLevelStart"],member["expNextLevel"]=float64(60),float64(70)
	pilot["companionLearning"].(map[string]any)["pending"]=[]int{182}
	view:=request("expedition","state",nil)["view"].(map[string]any)
	learning:=view["moveLearning"].([]any)
	if len(learning)!=2||learning[0].(map[string]any)["offer"].(map[string]any)["moveId"]!=float64(182){t.Fatal("missing learning offer",learning)}
	oldTurn:=run["turn"]
	choice:=map[string]any{"type":"learn-move","role":"hero","moveId":182,"replaceSlot":1,"expectedRevision":run["revision"]}
	if request("expedition","turn",choice)["accepted"]!=true||run["turn"]!=oldTurn||pp()!=float64(21){t.Fatal("learning consumed time or other PP")}
	if run["hero"].(map[string]any)["moves"].([]any)[1].(map[string]any)["name"]!="Vine Whip"{t.Fatal("move not replaced")}
	if request("expedition","turn",choice)["accepted"]!=false{t.Fatal("stale learning accepted")}
	choice=map[string]any{"type":"learn-move","role":"companion","moveId":182,"replaceSlot":-1,"expectedRevision":run["revision"]}
	if request("expedition","turn",choice)["accepted"]!=true||run["turn"]!=oldTurn{t.Fatal("partner decline failed")}
	engine=expedition.New()
	view=request("expedition","state",nil)["view"].(map[string]any)
	learning=view["moveLearning"].([]any)
	for _,entry:=range learning{if entry.(map[string]any)["pendingCount"]!=float64(0){t.Fatal("resolved queue restored")}}
	// Use a completed test snapshot to exercise the genuine next-expedition
	// admission without spending an entire dungeon on a synthetic map.
	run["status"]="cleared"
	event=request("next-expedition","state",nil)
	gate=event["view"].(map[string]any)["recruitment"].(map[string]any)
	if gate["enabled"]!=false||gate["reason"]!="story-locked"{t.Fatal("recruitment unlocked too soon",gate)}
	if run["dungeonId"]!="thunderwave-cave"||pp()!=float64(22)||run["redMovePilot"]==nil||points("hero")!=float64(7)||points("companion")!=float64(4){t.Fatal("combat state not carried into next mission")}
 // Simulate the persisted Gulpin link mask, then use the real turn handler.
 run["floor"]=map[string]any{"dungeonId":"thunderwave-cave","number":1,"width":5,"height":5,"rows":[]string{"#####","#...#","#...#","#..>#","#####"},"rooms":[]map[string]any{{"id":0,"x":1,"y":1,"width":3,"height":3}},"spawn":map[string]any{"x":1,"y":2},"stairs":map[string]any{"x":3,"y":3}}
 hero=run["hero"].(map[string]any);hero["x"],hero["y"]=float64(1),float64(2)
 run["storyCompanionPosition"]=map[string]any{"x":2,"y":1}
 run["enemies"]=[]any{};run["groundItems"]=[]any{};run["traps"]=[]any{}
 run["redMovePilot"].(map[string]any)["heroLinkMask"]=float64(2)
 hero["moves"].([]any)[0].(map[string]any)["pp"]=float64(1)
 secondPP:=hero["moves"].([]any)[1].(map[string]any)["pp"].(float64)
 engine=expedition.New()
 event=request("expedition","state",nil)
 if event["view"].(map[string]any)["heroLinkMask"]!=float64(2){t.Fatal("linked mask not restored")}
 cmd:=func(slot int)map[string]any{return map[string]any{"type":"move","slot":slot,"dx":1,"dy":0,"expectedRevision":run["revision"]}}
 if request("expedition","turn",cmd(1))["accepted"]!=false{t.Fatal("linked tail independently used")}
 before:=run["turn"].(float64);action:=cmd(0)
 if request("expedition","turn",action)["accepted"]!=true||run["turn"]!=before+1||pp()!=float64(0)||run["hero"].(map[string]any)["moves"].([]any)[1].(map[string]any)["pp"]!=secondPP-1{t.Fatal("linked move sequence did not spend exactly one turn and two PP")}
 if run["redMovePilot"].(map[string]any)["heroLinkMask"]!=float64(0)||request("expedition","turn",action)["accepted"]!=false{t.Fatal("link exhaustion or revision guard")}
 engine=expedition.New();event=request("expedition","state",nil)
 if event["view"].(map[string]any)["heroLinkMask"]!=float64(0){t.Fatal("broken chain restored")}
 // Persisted companion group, enabled together and protected by PP Checker.
 run["redMovePilot"].(map[string]any)["companionLearning"].(map[string]any)["linkMask"]=float64(2)
 partnerLearning:=func()map[string]any{return run["redMovePilot"].(map[string]any)["companionLearning"].(map[string]any)}
 partnerSlots:=func()[]any{return partnerLearning()["slots"].([]any)}
 setEnabled:=func(id int,enabled bool)map[string]any{return map[string]any{"type":"companion-move-enabled","moveId":id,"enabled":enabled,"expectedRevision":run["revision"]}}
 if request("expedition","turn",setEnabled(154,true))["accepted"]!=true||len(partnerLearning()["disabledMoveIds"].([]any))!=0{t.Fatal("linked group not enabled together")}
 if request("expedition","turn",setEnabled(217,false))["accepted"]!=true||len(partnerLearning()["disabledMoveIds"].([]any))!=2{t.Fatal("linked group not disabled together")}
 if request("expedition","turn",setEnabled(154,true))["accepted"]!=true{t.Fatal("group re-enable rejected")}
 if request("expedition","turn",toggle(6,true))["accepted"]!=true{t.Fatal("PP Checker rejected")}
 partnerSlots()[0].(map[string]any)["pp"]=float64(1)
 partnerSlots()[1].(map[string]any)["pp"]=float64(20)
 seedEnemy:=func(){
  run["hero"].(map[string]any)["x"],run["hero"].(map[string]any)["y"]=float64(1),float64(2)
  run["storyCompanionPosition"]=map[string]any{"x":2,"y":1}
  run["enemies"]=[]map[string]any{{"id":"link-enemy","x":2,"y":2,"speciesId":16,"redPmdId":16,"redLevel":3,"hp":100,"maxHp":100,"attack":1,"defense":0,"redMoves":[]map[string]any{}}}
 }
 seedEnemy()
 engine=expedition.New();event=request("expedition","state",nil)
 linkView:=event["view"].(map[string]any)["moveLearning"].([]any)[1].(map[string]any)
 if linkView["linkMask"]!=float64(2){t.Fatal("partner mask not projected")}
 wait:=func()map[string]any{return request("expedition","turn",map[string]any{"type":"wait","expectedRevision":run["revision"]})}
 if wait()["accepted"]!=true||partnerSlots()[0].(map[string]any)["pp"]!=float64(1)||partnerSlots()[1].(map[string]any)["pp"]!=float64(20){t.Fatal("PP Checker spent linked PP")}
 if request("expedition","turn",toggle(6,false))["accepted"]!=true{t.Fatal("PP Checker disable rejected")}
 seedEnemy()
 event=wait()
 if event["accepted"]!=true||partnerSlots()[0].(map[string]any)["pp"]!=float64(0)||partnerSlots()[1].(map[string]any)["pp"]!=float64(19)||partnerLearning()["linkMask"]!=float64(0){t.Fatal("partner sequence or exhaustion failed",event)}
}

func TestMagnemiteDeploymentAndReconnect(t *testing.T){
 raw:=fixture.Catalog()
 species,err:=progression.Parse(raw);if err!=nil{t.Fatal(err)}
 m,ty,w:=fixture.Combat(species)
 dir:=t.TempDir()
 for key,data:=range map[string][]byte{"SPECIES":raw,"MOVES":m,"COMBAT_TYPES":ty,"COMBAT_WEIGHTS":w}{
  path:=filepath.Join(dir,key+".json");if err=os.WriteFile(path,data,0600);err!=nil{t.Fatal(err)};t.Setenv("MONDRIA_PMD_"+key+"_JSON",path)
 }
 t.Setenv("MONDRIA_PMD_MOVEMENT_JSON","")
 save:=map[string]any{"id":uuid.NewString(),"hero":float64(1),"partner":float64(4),"story":float64(11),"teamName":"Test","cave":float64(5),"steelStep":float64(7)}
 engine:=expedition.New()
 var main,first,revisit map[string]any
 call:=func(kind,stage,action string,turn map[string]any)map[string]any{
  t.Helper()
  run:=main;if revisit!=nil{run=revisit}
  cmd:=map[string]any{"kind":kind,"stage":stage,"runId":run["runId"],"requestId":"reserve-test"}
  req:=map[string]any{"kind":"expedition","version":1,"requestId":"reserve-test","action":action};if turn!=nil{req["turn"]=turn}
  b,_:=json.Marshal(req);cmd["command"]=string(b)
  response,next,prior,replay,err:=engine.Expedition(save,cmd,main,first,revisit)
  if err!=nil||next==nil{t.Fatalf("reserve expedition: %v %+v",err,response)}
  main,first,revisit=next,prior,replay
  return response["event"].(map[string]any)
 }
 call("expedition","","state",nil);main["status"]="cleared"
 call("next-expedition","","state",nil);main["status"]="cleared"
 call("next-expedition","","state",nil);main["status"]="cleared"
 p,err:=species.At(81,6);if err!=nil{t.Fatal(err)}
 save["ordinaryAdmission"]=map[string]any{"owned":[]int{1},"free":map[int]int{1:7},"species":[]int{19,29,100}}
 save["departureMember"]=map[string]any{"id":"story-magnemite","pmdId":81,"name":"Mag","role":"recruit","iq":1,"progress":p,"moves":[]map[string]any{{"moveId":154,"pp":0,"maxPp":22}}}
 event:=call("revisit-expedition","thunderwave-cave","state",nil)
 if revisit==nil{t.Fatal("missing revisit")}
 actors:=func()[]any{return revisit["reserveActors"].([]any)}
 if len(actors())!=1||len(event["view"].(map[string]any)["reserveActors"].([]any))!=1{t.Fatal("missing reserve projection")}
 reserve:=func()map[string]any{return actors()[0].(map[string]any)}
 member:=func()map[string]any{return reserve()["member"].(map[string]any)}
 pp:=func()any{return member()["moves"].([]any)[0].(map[string]any)["pp"]}
 if pp()!=float64(22){t.Fatal("reserve PP not restored",pp())}
 delete(save,"departureMember")
 engine=expedition.New()
 call("expedition","","state",nil)
 if pp()!=float64(22){t.Fatal("reserve not restored")}
 revisit["floor"]=map[string]any{"dungeonId":"thunderwave-cave","number":1,"width":6,"height":6,"rows":[]string{"######","#....#","#....#","#....#","#...>#","######"},"rooms":[]map[string]any{{"id":0,"x":1,"y":1,"width":4,"height":4}},"spawn":map[string]any{"x":1,"y":1},"stairs":map[string]any{"x":4,"y":4}}
 hero:=revisit["hero"].(map[string]any);hero["x"],hero["y"]=float64(1),float64(1)
 revisit["storyCompanionPosition"]=map[string]any{"x":1,"y":2}
 reserve()["x"],reserve()["y"]=float64(2),float64(2)
 revisit["enemies"]=[]map[string]any{{"id":"enemy","x":3,"y":2,"speciesId":19,"redPmdId":19,"redLevel":3,"hp":100,"maxHp":100,"attack":1,"defense":0,"redMoves":[]map[string]any{{"moveId":154,"pp":22,"maxPp":22}}}}
 revisit["groundItems"]=[]any{};revisit["traps"]=[]any{}
 turn:=map[string]any{"type":"walk","dx":1,"dy":1,"expectedRevision":revisit["revision"]}
 if call("expedition","","turn",turn)["accepted"]!=false{t.Fatal("reserve collision not enforced")}
 turn=map[string]any{"type":"wait","expectedRevision":revisit["revision"]}
 event=call("expedition","","turn",turn)
 if event["accepted"]!=true{t.Fatal("reserve turn rejected",event)}
 found:=false
 for _,raw:=range event["events"].([]any){if raw.(map[string]any)["type"]=="reserve-move"{found=true}}
 if !found||pp()!=float64(21){t.Fatal("reserve did not attack",event,pp())}
 if call("expedition","","turn",turn)["accepted"]!=false||pp()!=float64(21){t.Fatal("stale reserve turn")}
 engine=expedition.New();call("expedition","","state",nil)
 if pp()!=float64(21){t.Fatal("reserve PP lost on reconnect")}
 // Feed the third member through the actual revision-checked command.
 revisit["enemies"]=[]any{}
 hero=revisit["hero"].(map[string]any);hero["x"],hero["y"]=float64(1),float64(1)
 revisit["storyCompanionPosition"]=map[string]any{"x":1,"y":2}
 reserve()["x"],reserve()["y"]=float64(2),float64(1)
 revisit["bag"]=[]map[string]any{{"kind":"gummi-86","quantity":1}}
 meal:=map[string]any{"type":"eat-gummi","role":"story-magnemite","itemId":86,"expectedRevision":revisit["revision"]}
 event=call("expedition","","turn",meal)
 if event["accepted"]!=true||member()["iq"].(float64)<=1||len(revisit["bag"].([]any))!=0{t.Fatal("reserve meal rejected",event)}
 if call("expedition","","turn",meal)["accepted"]!=false{t.Fatal("duplicate reserve meal")}
 points:=member()["iq"]
 beforeIQTurn:=revisit["turn"]
 toggle:=map[string]any{"type":"iq-skill","role":"story-magnemite","skillId":23,"enabled":true,"expectedRevision":revisit["revision"]}
 if call("expedition","","turn",toggle)["accepted"]!=true||revisit["turn"]!=beforeIQTurn{t.Fatal("reserve IQ setting rejected")}
 if call("expedition","","turn",toggle)["accepted"]!=false{t.Fatal("duplicate reserve IQ setting")}
 engine=expedition.New();event=call("expedition","","state",nil)
 if member()["iq"]!=points||int(member()["iqFlags"].(float64))&(1<<23)==0||len(event["view"].(map[string]any)["teamIQ"].([]any))!=3{t.Fatal("reserve IQ lost",event)}
 // Choose a deterministic qualifying defeat from the actual run RNG.
 hero=revisit["hero"].(map[string]any);hero["x"],hero["y"]=float64(1),float64(1);hero["attack"]=float64(70)
 revisit["storyCompanionPosition"]=map[string]any{"x":1,"y":2}
 reserve()["x"],reserve()["y"]=float64(2),float64(2)
 enemyID:=""
 for i:=0;i<10000;i++{
  id:=fmt.Sprintf("recruit-enemy-%d",i)
  parts:=[]any{revisit["runId"],revisit["seed"],revisit["floorNumber"],revisit["turn"],revisit["revision"],"ordinary-recruit",id}
  if p,ok:=revisit["redSpeedPhase"];ok{parts=append(parts,p)}
  b,_:=json.Marshal(parts);h:=sha256.Sum256(b)
  if binary.LittleEndian.Uint32(h[:4])%1000<125{enemyID=id;break}
 }
 if enemyID==""{t.Fatal("no qualifying deterministic roll")}
 revisit["enemies"]=[]map[string]any{{"id":enemyID,"x":2,"y":1,"speciesId":19,"redPmdId":19,"redLevel":3,"hp":1,"maxHp":20,"attack":1,"defense":0,"redMoves":[]map[string]any{{"moveId":154,"pp":22,"maxPp":22}}}}
 event=call("expedition","","turn",map[string]any{"type":"attack","dx":1,"dy":0,"expectedRevision":revisit["revision"]})
 if event["accepted"]!=true||revisit["recruitOffer"]==nil{t.Fatal("ordinary offer not produced",event)}
 before:=revisit["revision"]
 engine=expedition.New();event=call("expedition","","state",nil)
 if event["view"].(map[string]any)["recruitOffer"]==nil{t.Fatal("offer lost on reconnect")}
 if call("expedition","","turn",map[string]any{"type":"wait","expectedRevision":before})["accepted"]!=false{t.Fatal("pending offer allowed turn")}
 choice:=map[string]any{"type":"recruit-choice","accept":true,"nickname":"Ratta","expectedRevision":before}
 oldTurn:=revisit["turn"]
 event=call("expedition","","turn",choice)
 if event["accepted"]!=true||len(actors())!=2||revisit["turn"]!=oldTurn||revisit["recruitOffer"]!=nil{t.Fatal("recruit acceptance failed",event)}
 added:=actors()[1].(map[string]any);if added["temporary"]!=true||added["member"].(map[string]any)["name"]!="Ratta"{t.Fatal(added)}
 if call("expedition","","turn",choice)["accepted"]!=false{t.Fatal("duplicate choice accepted")}
 engine=expedition.New();call("expedition","","state",nil)
 if len(actors())!=2{t.Fatal("four-member team lost")}
 // Per-member tactics are revision fenced and unlock by that actor's level.
 tactic:=func(id string,value int)map[string]any{return map[string]any{"type":"reserve-tactic","role":id,"tacticId":value,"expectedRevision":revisit["revision"]}}
 if call("expedition","","turn",tactic("story-magnemite",9))["accepted"]!=false{t.Fatal("locked resident tactic accepted")}
 if call("expedition","","turn",tactic(uuid.NewString(),2))["accepted"]!=false{t.Fatal("foreign resident tactic accepted")}
 turnBefore:=revisit["turn"]
 selectTactic:=tactic("story-magnemite",2)
 if call("expedition","","turn",selectTactic)["accepted"]!=true||revisit["turn"]!=turnBefore||member()["tactic"]!=float64(2){t.Fatal("resident tactic rejected")}
 if call("expedition","","turn",selectTactic)["accepted"]!=false{t.Fatal("stale tactic accepted")}
 engine=expedition.New();event=call("expedition","","state",nil)
 plans:=event["view"].(map[string]any)["reserveTactics"].([]any)
 if len(plans)!=2||plans[0].(map[string]any)["selected"]!=float64(2)||plans[1].(map[string]any)["selected"]!=float64(0){t.Fatal("resident tactics not independent",plans)}
 // Raise the fixture resident to the unlock level, then use Wait There.
 grown,err:=species.At(81,15);if err!=nil{t.Fatal(err)}
 member()["progress"]=grown
 if call("expedition","","turn",tactic("story-magnemite",9))["accepted"]!=true{t.Fatal("wait tactic rejected")}
 revisit["enemies"]=[]any{}
 hero=revisit["hero"].(map[string]any);hero["x"],hero["y"]=float64(1),float64(1)
 revisit["storyCompanionPosition"]=map[string]any{"x":1,"y":2}
 reserve()["x"],reserve()["y"]=float64(4),float64(3)
 if call("expedition","","turn",map[string]any{"type":"wait","expectedRevision":revisit["revision"]})["accepted"]!=true||reserve()["x"]!=float64(4)||reserve()["y"]!=float64(3){t.Fatal("Wait There resident moved")}
 if call("expedition","","turn",tactic("story-magnemite",10))["accepted"]!=true{t.Fatal("get away tactic rejected")}
 revisit["enemies"]=[]map[string]any{{"id":"tactic-enemy","x":3,"y":3,"speciesId":19,"redPmdId":19,"redLevel":3,"hp":100,"maxHp":100,"attack":1,"defense":0,"redMoves":[]map[string]any{{"moveId":154,"pp":22,"maxPp":22}}}}
 event=call("expedition","","turn",map[string]any{"type":"wait","expectedRevision":revisit["revision"]})
 if event["accepted"]!=true{t.Fatal("get away turn rejected")}
 for _,raw:=range event["events"].([]any){e:=raw.(map[string]any);if e["actorId"]=="story-magnemite"&&(e["type"]=="reserve-hit"||e["type"]=="reserve-move"){t.Fatal("fleeing resident attacked",e)}}
 // Cross a fixture learnset threshold through an actual leader KO.
 if call("expedition","","turn",tactic("story-magnemite",0))["accepted"]!=true{t.Fatal("default reserve tactic rejected")}
 grown,err=species.At(81,6);if err!=nil{t.Fatal(err)}
 grown.Experience=599
 member()["progress"]=grown
 member()["moves"]=[]map[string]any{{"moveId":154,"pp":21,"maxPp":22}}
 delete(member(),"pendingMoves");delete(member(),"deferredMoves");delete(member(),"disabledMoveIds")
 delete(revisit,"ordinaryAdmission")
 hero=revisit["hero"].(map[string]any);hero["x"],hero["y"],hero["attack"]=float64(1),float64(1),float64(70)
 revisit["storyCompanionPosition"]=map[string]any{"x":1,"y":2}
 reserve()["x"],reserve()["y"]=float64(3),float64(3)
 actors()[1].(map[string]any)["x"],actors()[1].(map[string]any)["y"]=float64(4),float64(3)
 revisit["enemies"]=[]map[string]any{{"id":"learn-enemy","x":2,"y":1,"speciesId":19,"redPmdId":19,"redLevel":3,"hp":1,"maxHp":20,"attack":1,"defense":0,"redMoves":[]map[string]any{}}}
 event=call("expedition","","turn",map[string]any{"type":"attack","dx":1,"dy":0,"expectedRevision":revisit["revision"]})
 if event["accepted"]!=true||member()["progress"].(map[string]any)["level"]!=float64(7){t.Fatal("reserve level-up failed",event)}
 slots:=func()[]any{return member()["moves"].([]any)}
 if len(slots())!=2||slots()[1].(map[string]any)["moveId"]!=float64(182)||slots()[1].(map[string]any)["pp"]!=float64(17)||pp()!=float64(21){t.Fatal("reserve learning or PP incorrect",slots())}
 moveToggle:=func(role string,id int,enabled bool)map[string]any{return map[string]any{"type":"reserve-move-enabled","role":role,"moveId":id,"enabled":enabled,"expectedRevision":revisit["revision"]}}
 turnBefore=revisit["turn"]
 disable:=moveToggle("story-magnemite",154,false)
 if call("expedition","","turn",disable)["accepted"]!=true||revisit["turn"]!=turnBefore{t.Fatal("reserve disable rejected")}
 if call("expedition","","turn",disable)["accepted"]!=false||call("expedition","","turn",moveToggle(uuid.NewString(),154,false))["accepted"]!=false{t.Fatal("stale or foreign move control")}
 if call("expedition","","turn",moveToggle("story-magnemite",182,false))["accepted"]!=true{t.Fatal("second move disable rejected")}
 engine=expedition.New();event=call("expedition","","state",nil)
 learning:=event["view"].(map[string]any)["moveLearning"].([]any)
 if len(learning)!=4||learning[2].(map[string]any)["role"]!="story-magnemite"{t.Fatal("missing resident learning view",learning)}
 for _,raw:=range learning[2].(map[string]any)["slots"].([]any){if raw.(map[string]any)["enabled"]!=false{t.Fatal("resident move settings lost")}}
 revisit["enemies"]=[]map[string]any{{"id":"disabled-enemy","x":3,"y":2,"speciesId":19,"redPmdId":19,"redLevel":3,"hp":100,"maxHp":100,"attack":1,"defense":0,"redMoves":[]map[string]any{{"moveId":154,"pp":22,"maxPp":22}}}}
 reserve()["x"],reserve()["y"]=float64(3),float64(3)
 event=call("expedition","","turn",map[string]any{"type":"wait","expectedRevision":revisit["revision"]})
 if event["accepted"]!=true{t.Fatal("disabled reserve wait rejected")}
 for _,raw:=range event["events"].([]any){e:=raw.(map[string]any);if e["actorId"]=="story-magnemite"&&(e["type"]=="reserve-move"||e["type"]=="reserve-hit"){t.Fatal("disabled reserve used a move or basic attack",e)}}
 // Seed an eligible FIFO offer independently from the level-up fixture.
 member()["pendingMoves"]=[]int{217}
 learn:=map[string]any{"type":"learn-move","role":"story-magnemite","moveId":217,"replaceSlot":0,"expectedRevision":revisit["revision"]}
 turnBefore=revisit["turn"]
 if call("expedition","","turn",learn)["accepted"]!=true||revisit["turn"]!=turnBefore{t.Fatal("reserve replacement rejected")}
 if slots()[0].(map[string]any)["moveId"]!=float64(217)||slots()[0].(map[string]any)["pp"]!=float64(20){t.Fatal("wrong replacement",slots())}
 if call("expedition","","turn",learn)["accepted"]!=false{t.Fatal("duplicate replacement")}
 engine=expedition.New();event=call("expedition","","state",nil)
 if slots()[0].(map[string]any)["moveId"]!=float64(217)||len(member()["disabledMoveIds"].([]any))!=1{t.Fatal("replacement state not restored")}
 // Actual held seed exchange, reconnection and lethal residual damage.
 revisit["enemies"]=[]any{}
 revisit["bag"]=[]map[string]any{{"kind":"reviver-seed","quantity":2}}
 give:=map[string]any{"type":"reserve-held-seed","role":"story-magnemite","kind":"reviver-seed","expectedRevision":revisit["revision"]}
 if call("expedition","","turn",give)["accepted"]!=true||member()["heldSeed"]!="reviver-seed"{t.Fatal("give seed rejected")}
 if call("expedition","","turn",give)["accepted"]!=false{t.Fatal("duplicate seed transfer")}
 engine=expedition.New();call("expedition","","state",nil)
 if member()["heldSeed"]!="reviver-seed"{t.Fatal("held seed not restored")}
 member()["progress"].(map[string]any)["hp"]=float64(1)
 reserve()["conditions"]=map[string]any{"residualStatus":"burn","residualCountdown":1}
 event=call("expedition","","turn",map[string]any{"type":"wait","expectedRevision":revisit["revision"]})
 progress:=member()["progress"].(map[string]any)
 if event["accepted"]!=true||progress["hp"]!=progress["maxHp"]||member()["heldSeed"]!="plain-seed"{t.Fatal("held revival failed",event)}
 bag:=revisit["bag"].([]any)
 if len(bag)!=1||bag[0].(map[string]any)["kind"]!="reviver-seed"||bag[0].(map[string]any)["quantity"]!=float64(1){t.Fatal("bag used before held seed",bag)}
 take:=map[string]any{"type":"reserve-held-seed","role":"story-magnemite","kind":"","expectedRevision":revisit["revision"]}
 if call("expedition","","turn",take)["accepted"]!=true||member()["heldSeed"]!=""{t.Fatal("take seed rejected")}
 // The original team members now use the same native held-seed policy.
 revisit["bag"]=[]map[string]any{{"kind":"reviver-seed","quantity":3}}
 equip:=func(role,kind string)map[string]any{return map[string]any{"type":"reserve-held-seed","role":role,"kind":kind,"expectedRevision":revisit["revision"]}}
 heroGive:=equip("hero","reviver-seed")
 if call("expedition","","turn",heroGive)["accepted"]!=true||call("expedition","","turn",heroGive)["accepted"]!=false{t.Fatal("leader seed exchange or revision failed")}
 if call("expedition","","turn",equip("companion","reviver-seed"))["accepted"]!=true{t.Fatal("partner seed exchange failed")}
 engine=expedition.New();event=call("expedition","","state",nil)
 held:=event["view"].(map[string]any)["starterHeldSeeds"].(map[string]any)
 if held["hero"]!="reviver-seed"||held["companion"]!="reviver-seed"{t.Fatal("starter held seed reconnect",held)}
 // Lethal residual damage revives both starters with their own seeds.
 revisit["hero"].(map[string]any)["hp"]=float64(1)
 revisit["storyCompanionVitals"].(map[string]any)["hp"]=float64(1)
 revisit["redHeroConditions"]=map[string]any{"residualStatus":"burn","residualCountdown":1}
 revisit["redCompanionConditions"]=map[string]any{"residualStatus":"burn","residualCountdown":1}
 event=call("expedition","","turn",map[string]any{"type":"wait","expectedRevision":revisit["revision"]})
 if event["accepted"]!=true||revisit["status"]!="active"{t.Fatal("starter revival failed",event)}
 held=revisit["redHeldSeeds"].(map[string]any)
 if held["hero"]!="plain-seed"||held["companion"]!="plain-seed"{t.Fatal("starter held seeds not consumed",held)}
 bag=revisit["bag"].([]any)
 if len(bag)!=1||bag[0].(map[string]any)["kind"]!="reviver-seed"||bag[0].(map[string]any)["quantity"]!=float64(1){t.Fatal("starter revival consumed shared seed",bag)}
 if call("expedition","","turn",equip("hero",""))["accepted"]!=true{t.Fatal("leader held seed take failed")}
 if call("expedition","","turn",equip("hero","reviver-seed"))["accepted"]!=true{t.Fatal("leader re-equip failed")}
 // Set the fixture at its exit, then exercise actual successful settlement.
 revisit["floorNumber"]=revisit["totalFloors"]
 revisit["floor"].(map[string]any)["number"]=revisit["totalFloors"]
 stairs:=revisit["floor"].(map[string]any)["stairs"].(map[string]any)
 hero=revisit["hero"].(map[string]any);hero["x"],hero["y"]=stairs["x"],stairs["y"]
 event=call("expedition","","turn",map[string]any{"type":"stairs","expectedRevision":revisit["revision"]})
 if event["accepted"]!=true||main["redHeldSeeds"].(map[string]any)["hero"]!="reviver-seed"||main["redHeldSeeds"].(map[string]any)["companion"]!="plain-seed"{t.Fatal("starter held state not settled",event)}
 event=call("revisit-expedition","thunderwave-cave","state",nil)
 held=event["view"].(map[string]any)["starterHeldSeeds"].(map[string]any)
 if held["hero"]!="reviver-seed"||held["companion"]!="plain-seed"{t.Fatal("starter held state not carried",held)}
 // Manual ground exchanges exercise the real revision-checked engine.
 revisit["floor"]=map[string]any{"dungeonId":"thunderwave-cave","number":1,"width":6,"height":6,"rows":[]string{"######","#....#","#....#","#....#","#...>#","######"},"rooms":[]map[string]any{{"id":0,"x":1,"y":1,"width":4,"height":4}},"spawn":map[string]any{"x":1,"y":1},"stairs":map[string]any{"x":4,"y":4}}
 hero=revisit["hero"].(map[string]any);hero["x"],hero["y"]=float64(1),float64(1)
 revisit["storyCompanionPosition"]=map[string]any{"x":1,"y":2}
 revisit["enemies"]=[]any{};revisit["groundItems"]=[]any{};revisit["traps"]=[]any{}
 revisit["bag"]=[]map[string]any{{"kind":"ration","quantity":19},{"kind":"plain-seed","quantity":1}}
 groundCmd:=func(typ,kind string)map[string]any{c:=map[string]any{"type":typ,"expectedRevision":revisit["revision"]};if kind!=""{c["kind"]=kind};return c}
 drop:=groundCmd("drop-item","plain-seed")
 if call("expedition","","turn",drop)["accepted"]!=true||call("expedition","","turn",drop)["accepted"]!=false{t.Fatal("ground drop or stale revision")}
 engine=expedition.New();event=call("expedition","","state",nil)
 view:=event["view"].(map[string]any)
 if view["bagCapacity"]!=float64(20)||len(view["visibleItems"].([]any))!=1{t.Fatal("ground item not restored",view)}
 if call("expedition","","turn",groundCmd("swap-item","ration"))["accepted"]!=true{t.Fatal("ground swap rejected")}
 if call("expedition","","turn",groundCmd("pickup-item",""))["accepted"]!=true{t.Fatal("manual pickup rejected")}
 if len(revisit["groundItems"].([]any))!=0{t.Fatal("ground item not removed")}
 bag=revisit["bag"].([]any)
 if len(bag)!=2||bag[0].(map[string]any)["quantity"]!=float64(19)||bag[1].(map[string]any)["quantity"]!=float64(1){t.Fatal("inventory conservation",bag)}
 revisit["groundItems"]=[]map[string]any{{"id":"full-ground","x":1,"y":1,"kind":"gummi-86"}}
 if call("expedition","","turn",groundCmd("pickup-item",""))["accepted"]!=false{t.Fatal("overfilled toolbox")}
 if call("expedition","","turn",groundCmd("swap-item","plain-seed"))["accepted"]!=true{t.Fatal("full toolbox swap rejected")}
}
