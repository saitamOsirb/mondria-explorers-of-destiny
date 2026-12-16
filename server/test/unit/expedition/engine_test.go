package expedition_test

import (
	"github.com/saitamOsirb/mondria-explorers-of-destiny/server/src/expedition"
	"encoding/json"
	"testing"
	"github.com/google/uuid"
)

func TestExpedition(t *testing.T) {
	t.Setenv("MONDRIA_PMD_SPECIES_JSON", "")
	save := map[string]any{"id": uuid.NewString(), "hero": float64(7), "partner": float64(255)}
	runtime := expedition.New()
	var run map[string]any
	step := func(action string, params map[string]any) map[string]any {
		params["kind"] = "expedition"
		params["version"] = 1
		params["requestId"] = "test"
		params["action"] = action
		raw, _ := json.Marshal(params)
		response, next, _, _, err := runtime.Expedition(save, map[string]any{"kind": "expedition", "command": string(raw), "runId": run["runId"]}, run, nil, nil)
		if err != nil || next == nil {
			t.Fatal(err, response)
		}
		run = next
		return response["event"].(map[string]any)
	}
	if step("state", map[string]any{})["kind"] != "session" {
		t.Fatal("missing session")
	}
	original := run["runId"]
	turn := map[string]any{"turn": map[string]any{"type": "wait", "expectedRevision": run["revision"]}}
	if step("turn", turn)["accepted"] != true || step("turn", turn)["accepted"] != false {
		t.Fatal("turn revision")
	}
	if step("abandon", map[string]any{"expectedRevision": run["revision"]})["kind"] != "abandon" {
		t.Fatal("abandon")
	}
	_, next, _, _, err := runtime.Expedition(save, map[string]any{"kind": "retry-expedition", "runId": original, "requestId": "test"}, run, nil, nil)
	if err != nil || next["runId"] == original || next["status"] != "active" {
		t.Fatal("retry", err)
	}
}

func TestExpeditionCommandValidation(t *testing.T) {
	const prefix = `{"kind":"expedition","version":1,"requestId":"test","action":`
	for _, tc := range []struct {
		body  string
		valid bool
	}{
		{`"state"}`, true},
		{`"state","turn":null}`, false},
		{`"abandon","expectedRevision":1999999998}`, true},
		{`"abandon","expectedRevision":1999999999}`, false},
		{`"turn","turn":{"type":"move","expectedRevision":1,"slot":3,"dx":1,"dy":-1}}`, true},
		{`"turn","turn":{"type":"move","expectedRevision":1,"slot":3,"dx":0,"dy":0}}`, false},
		{`"turn","turn":{"type":"scene-next","expectedRevision":1,"expectedStep":2}}`, true},
		{`"turn","turn":{"type":"scene-next","expectedRevision":1,"expectedStep":3}}`, false},
		{`"turn","turn":{"type":"use-item","expectedRevision":1,"kind":"pp-tonic"}}`, true},
		{`"turn","turn":{"type":"use-item","expectedRevision":1,"kind":"oran-berry"}}`, true},
		{`"turn","turn":{"type":"use-item","expectedRevision":1,"kind":"pecha-berry"}}`, true},
		{`"turn","turn":{"type":"use-item","expectedRevision":1,"kind":"rawst-berry"}}`, true},
		{`"turn","turn":{"type":"use-item","expectedRevision":1,"kind":"unknown"}}`, false},
	} {
		if got := expedition.DecodeCommand(prefix + tc.body); (got != nil) != tc.valid {
			t.Errorf("command %s: expected valid=%t, got %v", tc.body, tc.valid, got)
		}
	}
}

func TestMtSteelPoststoryRevisit(t *testing.T) {
 t.Setenv("MONDRIA_PMD_SPECIES_JSON","")
 id:=uuid.NewString()
 save:=map[string]any{"id":id,"hero":float64(7),"partner":float64(255),"story":float64(11),"teamName":"Team","cave":float64(5),"steelStep":float64(6)}
 runtime:=expedition.New()
 _,main,_,_,err:=runtime.Expedition(save,map[string]any{"kind":"expedition","command":`{"kind":"expedition","version":1,"requestId":"test","action":"state"}`},nil,nil,nil)
 if err!=nil{t.Fatal(err)}
 first:=main
 main["status"]="cleared"
 _,cave,_,_,err:=runtime.Expedition(save,map[string]any{"kind":"next-expedition","runId":main["runId"],"requestId":"test"},main,first,nil)
 if err!=nil{t.Fatal(err)}
 cave["status"]="cleared"
 _,main,_,_,err=runtime.Expedition(save,map[string]any{"kind":"next-expedition","runId":cave["runId"],"requestId":"test"},cave,first,nil)
 if err!=nil{t.Fatal(err)}
 main["status"]="cleared"
 cmd:=map[string]any{"kind":"revisit-expedition","stage":"mt-steel","runId":main["runId"],"requestId":"test"}
 denied,_,_,_,err:=runtime.Expedition(save,cmd,main,first,nil)
 if err!=nil||denied["kind"]!="error"{t.Fatal("premature revisit",denied,err)}
 save["steelStep"]=float64(7)
 response,kept,_,run,err:=runtime.Expedition(save,cmd,main,first,nil)
 if err!=nil||run==nil||run["dungeonId"]!="mt-steel"||run["totalFloors"]!=float64(9)||kept["runId"]!=main["runId"]{t.Fatal(response,err)}
 gate:=response["event"].(map[string]any)["view"].(map[string]any)["recruitment"].(map[string]any)
 if gate["enabled"]!=false||gate["reason"]!="actor-support-pending"{t.Fatal(gate)}
 // Walk the actual stairs reducer without synthetic combat turns.
 for floor:=1;floor<=9;floor++{
  layout:=run["floor"].(map[string]any)
  stairs:=layout["stairs"].(map[string]any)
  hero:=run["hero"].(map[string]any);hero["x"]=stairs["x"];hero["y"]=stairs["y"]
  run["enemies"]=[]any{}
  if floor==9&&run["encounter"]!=nil{t.Fatal("poststory triggered boss",run["encounter"])}
  raw,_:=json.Marshal(map[string]any{"kind":"expedition","version":1,"requestId":"test","action":"turn","turn":map[string]any{"type":"stairs","expectedRevision":run["revision"]}})
  event,next,_,revisit,err:=runtime.Expedition(save,map[string]any{"kind":"expedition","runId":run["runId"],"command":string(raw)},kept,first,run)
  if err!=nil{t.Fatal(floor,err)}
  e:=event["event"].(map[string]any)
  if e["accepted"]!=true{t.Fatal(floor,e)}
  if floor==9{
   if revisit!=nil||next["status"]!="cleared"||next["runId"]!=main["runId"]{t.Fatal("main story overwritten",next,revisit)}
  }else{
   if revisit==nil||revisit["floorNumber"]!=float64(floor+1){t.Fatal("wrong floor",floor)}
   if floor==8{
    if len(revisit["enemies"].([]any))!=0||revisit["encounter"]!=nil{t.Fatal("summit repeated actors")}
   }
   kept=next;run=revisit
  }
 }
}
