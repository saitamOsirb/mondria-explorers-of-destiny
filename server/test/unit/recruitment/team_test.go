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

func TestOrdinaryAdmissionAndSettlement(t *testing.T){
 c,moves:=storyCatalogs(t)
 s,err:=recruitment.NewTeamState(c,1,4);if err!=nil{t.Fatal(err)}
 for step:=0;step<3;step++{var ok bool;s,ok,err=s.AdvanceIntroduction(c,moves,1,4,step,"");if err!=nil||!ok{t.Fatal(step,err)}}
 a,err:=s.OrdinaryAdmission(c,1,4,[]int{19,29,100,999,19});if err!=nil{t.Fatal(err)}
 if len(a.Species)!=3||a.Free[1]!=7{t.Fatal(a)}
 p,err:=c.At(19,3);if err!=nil{t.Fatal(err)}
 m:=recruitment.Member{ID:"test-rattata",PMDID:19,Progress:p,Moves:[]combatdata.Slot{{MoveID:154,PP:8,MaxPP:22}}}
 eligible:=recruitment.Eligibility{DungeonEnabled:true,StoryEnabled:true,LeaderKO:true,Adjacent:true,VisibleToTarget:true,CutsceneComplete:true,BodySizes:[]int{1,1,1},OccupiedRosterSlots:3,OccupiedEntitySlots:3}
 offer,err:=recruitment.OfferFromDefeat(c,a,m,eligible,0,5,0)
 if err!=nil||offer==nil||offer.Member.Name!="Rattata"{t.Fatal(offer,err)}
 full:=a;full.Free=map[int]int{1:0}
 if off,err:=recruitment.OfferFromDefeat(c,full,m,eligible,0,5,0);err!=nil||off!=nil{t.Fatal("full area accepted",off,err)}
 if off,err:=recruitment.OfferFromDefeat(c,a,m,eligible,0,5,999);err!=nil||off!=nil{t.Fatal("failed roll accepted",off,err)}
 _,member,err:=recruitment.AcceptOffer(c,a.Owned,*offer,true,"Ratta")
 if err!=nil||member==nil||member.Name!="Ratta"{t.Fatal(member,err)}
 next,err:=s.SettleExpedition(c,1,4,[]recruitment.ExpeditionResident{{Member:*member,Temporary:true}})
 if err!=nil||len(next.Reserves)!=2||next.Reserves[1].Member.Name!="Ratta"||next.Reserves[1].Member.Moves[0].PP!=22{t.Fatal(next,err)}
 if _,err=next.SettleExpedition(c,1,4,[]recruitment.ExpeditionResident{{Member:*member,Temporary:true}});err==nil{t.Fatal("duplicate persisted")}
 selected,_,err:=next.PlanDeparture(c,1,4,2,member.ID);if err!=nil{t.Fatal(err)}
 trained:=next.Reserves[1].Member;trained.IQ=8;flags:=uint32(1<<23);trained.IQFlags=&flags
 saved,err:=selected.SettleExpedition(c,1,4,[]recruitment.ExpeditionResident{{Member:trained}});if err!=nil||saved.Reserves[1].Member.IQ!=8||saved.Reserves[1].Member.IQFlags==nil||*saved.Reserves[1].Member.IQFlags!=flags{t.Fatal(saved,err)}
 trained.IQ=1; if _,err=saved.SettleExpedition(c,1,4,[]recruitment.ExpeditionResident{{Member:trained}});err==nil{t.Fatal("IQ decrease accepted")}
 trained.IQ=8;bad:=uint32(1<<4);trained.IQFlags=&bad;if _,err=selected.SettleExpedition(c,1,4,[]recruitment.ExpeditionResident{{Member:trained}});err==nil{t.Fatal("locked IQ skill persisted")}
 trained.IQFlags=&flags;trained.Tactic=2
 saved,err=selected.SettleExpedition(c,1,4,[]recruitment.ExpeditionResident{{Member:trained}});if err!=nil||saved.Reserves[1].Member.Tactic!=2{t.Fatal("tactic not persisted",err)}
 trained.Tactic=9;if _,err=selected.SettleExpedition(c,1,4,[]recruitment.ExpeditionResident{{Member:trained}});err==nil{t.Fatal("locked tactic persisted")}
 trained.Tactic=2;trained.PendingMoves=[]int{217};trained.DeferredMoves=[]int{182};trained.DisabledMoveIDs=[]int{154}
 saved,err=selected.SettleExpedition(c,1,4,[]recruitment.ExpeditionResident{{Member:trained}});if err!=nil||!reflect.DeepEqual(saved.Reserves[1].Member.PendingMoves,[]int{217})||!reflect.DeepEqual(saved.Reserves[1].Member.DisabledMoveIDs,[]int{154}){t.Fatal("learning state not persisted",err)}
 trained.PendingMoves=[]int{154};if _,err=selected.SettleExpedition(c,1,4,[]recruitment.ExpeditionResident{{Member:trained}});err==nil{t.Fatal("duplicate learning slot persisted")}
 trained.PendingMoves=[]int{217};trained.DisabledMoveIDs=[]int{217};if _,err=selected.SettleExpedition(c,1,4,[]recruitment.ExpeditionResident{{Member:trained}});err==nil{t.Fatal("foreign disabled slot persisted")}
 member.Progress.HP=0
 fainted,err:=s.SettleExpedition(c,1,4,[]recruitment.ExpeditionResident{{Member:*member,Temporary:true}})
 if err!=nil||len(fainted.Reserves)!=1{t.Fatal("fainted temporary recruit persisted",err)}
}

func TestOrdinaryDungeonIdentity(t *testing.T){
 assets:=[]int{19,29,100,261,239,311,312,21,263,304,343,74,236,307,374,127,999,261}
 for _,row:=range []struct{dungeon int;want []int}{
  {0,[]int{}},{1,[]int{19,29,100,286,264,336,337}},{2,[]int{21,288,329,368,74,261,332,402,127}},
 }{
  if got:=recruitment.OrdinaryAssets(row.dungeon,assets);!reflect.DeepEqual(got,row.want){t.Fatal(row.dungeon,got,row.want)}
  for _,id:=range row.want{if !recruitment.SupportedDeparture(id){t.Fatal("unsupported departure",id)}}
 }
 if name,ok:=recruitment.OrdinarySpecies(261);!ok||name!="Tyrogue"{t.Fatal("native ID confused with Dex",name)}
 if name,ok:=recruitment.OrdinarySpecies(286);!ok||name!="Poochyena"{t.Fatal("native ID confused with Dex",name)}
}

func TestReleaseResident(t *testing.T){
 c,moves:=storyCatalogs(t)
 s,err:=recruitment.NewTeamState(c,1,4);if err!=nil{t.Fatal(err)}
 if _,_,err=s.ReleaseResident(c,1,4,"story-magnemite");err==nil{t.Fatal("release before introduction")}
 for i:=0;i<3;i++{var changed bool;s,changed,err=s.AdvanceIntroduction(c,moves,1,4,i,"");if err!=nil||!changed{t.Fatal(i,err)}}
 s,_,err=s.PlanDeparture(c,1,4,2,"story-magnemite");if err!=nil{t.Fatal(err)}
 next,changed,err:=s.ReleaseResident(c,1,4,"story-magnemite")
 if err!=nil||!changed||len(next.Reserves)!=0||next.DepartureReserveID!=""||!next.Owned.Has(41)||len(next.Starters)!=2{t.Fatal(next,err)}
 if len(s.Reserves)!=1||s.DepartureReserveID!="story-magnemite"{t.Fatal("mutated original roster")}
 held:=s.Reserves[0].Member;held.HeldSeed="reviver-seed"
 equipped,err:=s.SettleExpedition(c,1,4,[]recruitment.ExpeditionResident{{Member:held}});if err!=nil||equipped.Reserves[0].Member.HeldSeed!="reviver-seed"{t.Fatal("held seed lost",err)}
 if _,_,err=equipped.ReleaseResident(c,1,4,"story-magnemite");err==nil{t.Fatal("dismissal lost held seed")}
 held.HeldSeed="invalid";if _,err=s.SettleExpedition(c,1,4,[]recruitment.ExpeditionResident{{Member:held}});err==nil{t.Fatal("invalid held item persisted")}
 if _,changed,err=next.ReleaseResident(c,1,4,"story-magnemite");err!=nil||changed{t.Fatal("duplicate release",err)}
 if _,changed,err=next.ReleaseResident(c,1,4,"foreign-id");err!=nil||changed{t.Fatal("foreign resident",err)}
 if err=next.Validate(c,1,4);err!=nil{t.Fatal(err)}
}
