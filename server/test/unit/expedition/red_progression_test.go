package expedition_test

import (
	"encoding/json"
	"os"
	"path/filepath"
	"testing"

	"github.com/google/uuid"
	"github.com/saitamOsirb/mondria-explorers-of-destiny/server/src/expedition"
	"github.com/saitamOsirb/mondria-explorers-of-destiny/server/test/unit/progression/fixture"
)

func TestOriginalCampaignProgressionAndCompanion(t *testing.T) {
	t.Setenv("MONDRIA_PMD_MOVES_JSON", "")
	t.Setenv("MONDRIA_PMD_COMBAT_TYPES_JSON", "")
	t.Setenv("MONDRIA_PMD_COMBAT_WEIGHTS_JSON", "")
	path:=filepath.Join(t.TempDir(),"species.json")
	if err:=os.WriteFile(path,fixture.Catalog(),0600);err!=nil {t.Fatal(err)}
	t.Setenv("MONDRIA_PMD_SPECIES_JSON",path)
	save:=map[string]any{"id":uuid.NewString(),"hero":float64(1),"partner":float64(4)}
	runtime:=expedition.New()
	var run map[string]any
	request:=func(action string,turn map[string]any) map[string]any {
		t.Helper()
		params:=map[string]any{"kind":"expedition","version":1,"requestId":"native-progress","action":action}
		if turn!=nil {params["turn"]=turn}
		raw,err:=json.Marshal(params)
		if err!=nil {t.Fatal(err)}
		response,next,_,_,err:=runtime.Expedition(save,map[string]any{"kind":"expedition","command":string(raw),"runId":run["runId"]},run,nil,nil)
		if err!=nil || next==nil {t.Fatalf("expedition: %v %+v",err,response)}
		run=next
		event,ok:=response["event"].(map[string]any)
		if !ok {t.Fatalf("missing event: %+v",response)}
		return event
	}
	initial:=request("state",nil)
	hero:=run["hero"].(map[string]any)
	partner:=run["companionProgress"].(map[string]any)
	if initial["kind"]!="session" || run["redProgression"]==nil || hero["dungeonLevel"]!=float64(5) ||
		hero["dungeonExperience"]!=float64(400) || hero["expNextLevel"]!=float64(500) ||
		partner["dungeonLevel"]!=float64(5) || partner["dungeonExperience"]!=float64(40) || run["storyCompanionVitals"]==nil {
		t.Fatal("new campaign did not initialize native progression and real companion")
	}

	// Replace only test geometry/encounters, following the historical
	// integration vector. The actual campaign engine processes the turn.
	run["floor"]=map[string]any{
		"dungeonId":"tiny-woods","number":1,"width":5,"height":5,
		"rows":[]string{"#####","#...#","#...#","#..>#","#####"},
		"rooms":[]map[string]any{{"id":0,"x":1,"y":1,"width":3,"height":3}},
		"spawn":map[string]any{"x":1,"y":2},"stairs":map[string]any{"x":3,"y":3},
	}
	hero["x"],hero["y"]=float64(1),float64(2)
	run["storyCompanionPosition"]=map[string]any{"x":2,"y":1}
	run["storyCompanionVitals"]=map[string]any{"hp":20,"maxHp":28}
	run["enemies"]=[]map[string]any{{"id":"enemy","x":2,"y":2,"speciesId":16,"redPmdId":16,"redLevel":3,"hp":10,"maxHp":20,"attack":1,"defense":0}}
	run["groundItems"]=[]any{}
	run["traps"]=[]any{}
	turn:=map[string]any{"type":"wait","expectedRevision":run["revision"]}
	event:=request("turn",turn)
	if event["accepted"]!=true {t.Fatalf("turn rejected: %+v",event)}
	hits:=0
	for _,raw:=range event["events"].([]any) {
		if raw.(map[string]any)["type"]=="companion-hit" {hits++}
	}
	hero=run["hero"].(map[string]any)
	partner=run["companionProgress"].(map[string]any)
	vitals:=run["storyCompanionVitals"].(map[string]any)
	// Mondria explicitly restores full HP on level-up for living campaign actors.
	// The native progression package still implements the original GBA growth-only rule.
	if hits!=1 || len(run["enemies"].([]any))!=0 || hero["dungeonExperience"]!=float64(413) || hero["dungeonLevel"]!=float64(5) ||
		partner["dungeonExperience"]!=float64(53) || partner["dungeonLevel"]!=float64(6) ||
		vitals["maxHp"]!=float64(30) || vitals["hp"]!=float64(30) || vitals["recoveryCarry"]!=float64(0) {
		t.Fatalf("wrong partner attack or progression: hits=%d hero=%+v partner=%+v vitals=%+v",hits,hero,partner,vitals)
	}
	// An old revision must not award EXP twice.
	if request("turn",turn)["accepted"]!=false || run["hero"].(map[string]any)["dungeonExperience"]!=float64(413) {
		t.Fatal("duplicate turn modified progression")
	}

	// Restore after recreating the Go engine, using the same pinned catalog.
	runtime=expedition.New()
	if request("state",nil)["kind"]!="session" || run["companionProgress"].(map[string]any)["dungeonExperience"]!=float64(53) {
		t.Fatal("resume lost companion progression")
	}
}

func TestLegacyCampaignIsNotSilentlyConverted(t *testing.T) {
	t.Setenv("MONDRIA_PMD_SPECIES_JSON","")
	save:=map[string]any{"id":uuid.NewString(),"hero":float64(1),"partner":float64(4)}
	command:=map[string]any{"kind":"expedition","command":`{"kind":"expedition","version":1,"requestId":"legacy","action":"state"}`}
	_,run,_,_,err:=expedition.New().Expedition(save,command,nil,nil,nil)
	if err!=nil || run==nil || run["redProgression"]!=nil {t.Fatalf("legacy initialization: %v",err)}
	path:=filepath.Join(t.TempDir(),"species.json")
	if err:=os.WriteFile(path,fixture.Catalog(),0600);err!=nil {t.Fatal(err)}
	t.Setenv("MONDRIA_PMD_SPECIES_JSON",path)
	_,restored,_,_,err:=expedition.New().Expedition(save,command,run,nil,nil)
	if err!=nil || restored==nil || restored["redProgression"]!=nil || restored["hero"].(map[string]any)["dungeonLevel"]!=float64(0) {
		t.Fatalf("legacy run silently converted: %v",err)
	}
}
