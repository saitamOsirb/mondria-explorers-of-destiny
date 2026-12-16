package recruitment_test

import (
	"encoding/json"
	"reflect"
	"testing"

	"github.com/saitamOsirb/mondria-explorers-of-destiny/server/src/dungeon/combatdata"
	"github.com/saitamOsirb/mondria-explorers-of-destiny/server/src/dungeon/progression"
	"github.com/saitamOsirb/mondria-explorers-of-destiny/server/src/dungeon/recruitment"
	"github.com/saitamOsirb/mondria-explorers-of-destiny/server/test/unit/progression/fixture"
)

func storyCatalogs(t *testing.T)(*progression.Catalog,*combatdata.Catalog){
	t.Helper()
	var raw map[string]any
	if err:=json.Unmarshal(fixture.Catalog(),&raw);err!=nil{t.Fatal(err)}
	profiles:=raw["profiles"].([]any)
	profiles[80].(map[string]any)["friendArea"]=41
	encoded,err:=json.Marshal(raw);if err!=nil{t.Fatal(err)}
	c,err:=progression.Parse(encoded);if err!=nil{t.Fatal(err)}
	m,ty,w:=fixture.Combat(c)
	if err:=json.Unmarshal(m,&raw);err!=nil{t.Fatal(err)}
	rows:=raw["moves"].([]any)
	for _,v:=range []struct{id int;symbol string}{{83,"MOVE_METAL_SOUND"},{188,"MOVE_THUNDERSHOCK"}}{
		row:=rows[v.id].(map[string]any);row["symbol"]=v.symbol;row["basePP"]=17
	}
	encoded,err=json.Marshal(raw);if err!=nil{t.Fatal(err)}
	moves,err:=combatdata.Parse(encoded,ty,w,c);if err!=nil{t.Fatal(err)}
	return c,moves
}

func TestTeamIntroductionReceipts(t *testing.T){
	c,moves:=storyCatalogs(t)
	initial,err:=recruitment.NewTeamState(c,1,4)
	if err!=nil||initial.Introduction!=0||len(initial.Starters)!=2||len(initial.Reserves)!=0{t.Fatal(initial,err)}
	view,err:=initial.Preview(c,1,4)
	if err!=nil||view.ShopOpen||view.RecruitmentEnabled||len(view.Areas)!=1{t.Fatal(view,err)}
	// The final receipt must never skip preceding story events.
	if _,changed,err:=initial.AdvanceIntroduction(c,moves,1,4,2,"");err!=nil||changed{t.Fatal("out-of-order receipt",err)}
	gifts,changed,err:=initial.AdvanceIntroduction(c,moves,1,4,0,"")
	if err!=nil||!changed||!gifts.Owned.Has(12)||!gifts.Owned.Has(18)||initial.Owned.Has(12)||len(gifts.Reserves)!=0{t.Fatal(gifts,err)}
	if _,changed,err:=gifts.AdvanceIntroduction(c,moves,1,4,0,"");err!=nil||changed{t.Fatal("duplicate gift",err)}
	if _,_,err:=gifts.AdvanceIntroduction(c,moves,1,4,1,"not a valid nickname");err==nil{t.Fatal("bad nickname accepted")}
	joined,changed,err:=gifts.AdvanceIntroduction(c,moves,1,4,1,"Mag")
	if err!=nil||!changed||len(joined.Reserves)!=1||!joined.Owned.Has(41){t.Fatal(joined,err)}
	m:=joined.Reserves[0].Member
	if m.Name!="Mag"||m.PMDID!=81||m.Progress.Level!=6||m.Progress.Experience!=4560||m.Progress.HP!=38||m.Progress.MaxHP!=38||m.Progress.Attack!=20||m.Progress.SpecialAttack!=18||m.Progress.Defense!=20||m.Progress.SpecialDefense!=16||m.IQ!=1{t.Fatal(m)}
	if !reflect.DeepEqual(m.Moves,[]combatdata.Slot{{MoveID:83,PP:0,MaxPP:17},{MoveID:154,PP:0,MaxPP:22},{MoveID:188,PP:0,MaxPP:17}}){t.Fatal("wrong story move slots",m.Moves)}
	if _,changed,err:=joined.AdvanceIntroduction(c,moves,1,4,1,"Duplicate");err!=nil||changed{t.Fatal("duplicate join",err)}
	final,changed,err:=joined.AdvanceIntroduction(c,moves,1,4,2,"")
	if err!=nil||!changed{t.Fatal(final,err)}
	view,err=final.Preview(c,1,4)
	if err!=nil||!view.ShopOpen||view.RecruitmentEnabled||len(view.Members)!=3||len(view.Areas)!=4{t.Fatal(view,err)}
	raw,err:=json.Marshal(final);if err!=nil{t.Fatal(err)}
	var restored recruitment.TeamState
	if err=json.Unmarshal(raw,&restored);err!=nil{t.Fatal(err)}
	if err=restored.Validate(c,1,4);err!=nil||!reflect.DeepEqual(restored,final){t.Fatal("restore",err)}
	if err=restored.Validate(c,4,1);err==nil{t.Fatal("other starter identity accepted")}
	restored.SpeciesDigest="wrong"
	if err=restored.Validate(c,1,4);err==nil{t.Fatal("wrong catalog accepted")}
}

func TestDeparturePreparation(t *testing.T){
 c,moves:=storyCatalogs(t)
 s,err:=recruitment.NewTeamState(c,1,4);if err!=nil{t.Fatal(err)}
 if _,_,err=s.PlanDeparture(c,1,4,2,"story-magnemite");err==nil{t.Fatal("premature selection")}
 for i:=0;i<3;i++{var changed bool;s,changed,err=s.AdvanceIntroduction(c,moves,1,4,i,"");if err!=nil||!changed{t.Fatal(i,err)}}
 before,err:=s.Departure(c,1,4,2);if err!=nil||before.Members!=2||!before.CombatReady||len(before.Candidates)!=1{t.Fatal(before,err)}
 next,plan,err:=s.PlanDeparture(c,1,4,2,"story-magnemite")
 if err!=nil||plan.Members!=3||!plan.CombatReady||plan.SelectedID!="story-magnemite"||s.DepartureReserveID!=""{t.Fatal(plan,err)}
 if _,_,err=next.PlanDeparture(c,1,4,2,"foreign-id");err==nil{t.Fatal("foreign member accepted")}
 if _,err=next.Departure(c,1,4,21);err==nil{t.Fatal("one-member dungeon accepted")}
 raw,err:=json.Marshal(next);if err!=nil{t.Fatal(err)}
 var restored recruitment.TeamState
 if err=json.Unmarshal(raw,&restored);err!=nil{t.Fatal(err)}
 p,err:=restored.Departure(c,1,4,2);if err!=nil||!reflect.DeepEqual(p,plan){t.Fatal(p,err)}
 cleared,p,err:=restored.PlanDeparture(c,1,4,2,"");if err!=nil||!p.CombatReady||cleared.DepartureReserveID!=""{t.Fatal(p,err)}
}
