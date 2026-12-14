package recruitment_test

import (
	"testing"
	"github.com/saitamOsirb/mondria-explorers-of-destiny/server/src/dungeon/progression"
	"github.com/saitamOsirb/mondria-explorers-of-destiny/server/src/dungeon/recruitment"
)

func TestOriginalRecruitmentThreshold(t *testing.T){
	for _,tc:=range []struct{rate,level int;bow bool;want int}{
		{125,29,false,125},{125,30,false,175},{125,40,false,200},
		{125,50,false,225},{125,60,false,250},{125,70,false,275},
		{125,80,false,300},{125,90,false,365},{125,100,true,465},
		{-999,100,true,0},{-50,1,false,0},{950,100,true,1000},
	}{
		got,err:=recruitment.Threshold(tc.rate,tc.level,tc.bow)
		if err!=nil||got!=tc.want{t.Fatalf("%+v: %d %v",tc,got,err)}
	}
	if recruitment.StoryAllowsRecruitment(4,9)||recruitment.StoryAllowsRecruitment(5,0)||!recruitment.StoryAllowsRecruitment(5,1){t.Fatal("incorrect native scenario gate")}
}
func TestOrdinaryRecruitmentEligibility(t *testing.T){
	profile:=progression.Species{PMDID:16,DexID:16,BodySize:1,RecruitRate:125}
	valid:=recruitment.Eligibility{DungeonEnabled:true,StoryEnabled:true,LeaderKO:true,Adjacent:true,VisibleToTarget:true,CutsceneComplete:true,FriendAreaOwned:true,BodySizes:[]int{1,1},OccupiedRosterSlots:2,OccupiedEntitySlots:2}
	d,err:=recruitment.Evaluate(profile,valid,5,false)
	if err!=nil||!d.Eligible||d.Threshold!=125{t.Fatal(d,err)}
	for _,v:=range []int{0,124,125,999}{
		ok,err:=recruitment.Roll(d,v);if err!=nil||ok!=(v<125){t.Fatal("roll",v,ok,err)}
	}
	for _,tc:=range []struct{mutate func(*recruitment.Eligibility);reason string}{
		{func(e *recruitment.Eligibility){e.DungeonEnabled=false},"locked"},
		{func(e *recruitment.Eligibility){e.StoryEnabled=false},"locked"},
		{func(e *recruitment.Eligibility){e.LeaderKO=false},"attacker"},
		{func(e *recruitment.Eligibility){e.Adjacent=false},"attacker"},
		{func(e *recruitment.Eligibility){e.VisibleToTarget=false},"attacker"},
		{func(e *recruitment.Eligibility){e.ClientPokemon=true},"target"},
		{func(e *recruitment.Eligibility){e.CutsceneComplete=false},"target"},
		{func(e *recruitment.Eligibility){e.FriendAreaOwned=false},"friend-area"},
		{func(e *recruitment.Eligibility){e.BodySizes=[]int{3,3}},"capacity"},
		{func(e *recruitment.Eligibility){e.OccupiedRosterSlots=4},"capacity"},
	}{
		e:=valid;tc.mutate(&e);d,err:=recruitment.Evaluate(profile,e,5,false)
		if err!=nil||d.Eligible||d.Reason!=tc.reason{t.Fatalf("%s: %+v %v",tc.reason,d,err)}
	}
	e:=valid;e.FriendAreaOwned=false;profile.FriendAreaException=true
	d,err=recruitment.Evaluate(profile,e,5,false)
	if err!=nil||!d.Eligible{t.Fatal("friend area exception",d,err)}
	profile.PMDID=144;e.AlreadyRecruited=true
	d,err=recruitment.Evaluate(profile,e,5,false)
	if err!=nil||d.Eligible||d.Reason!="unique"{t.Fatal("legendary uniqueness",d,err)}
	profile.PMDID=417
	d,err=recruitment.Evaluate(profile,e,5,false)
	if err!=nil||d.Eligible||d.Reason!="special-join"{t.Fatal("special join",d,err)}
}

func TestOriginalDungeonAdmission(t *testing.T) {
	for i:=0;i<98;i++{
		d,ok:=recruitment.Dungeon(i)
		if !ok||d.ID!=i||d.Symbol==""||(d.EntryMaxMembers!=1&&d.EntryMaxMembers!=3&&d.EntryMaxMembers!=4){t.Fatal(i,d)}
	}
	for _,id:=range []int{-1,98}{if _,ok:=recruitment.Dungeon(id);ok{t.Fatal("invalid dungeon",id)}}
	for _,tc:=range []struct{id,limit int;enabled bool}{{0,3,false},{1,3,true},{2,3,true},{6,4,true},{21,1,true}}{
		d,_:=recruitment.Dungeon(tc.id)
		if d.EntryMaxMembers!=tc.limit||d.RecruitingEnabled!=tc.enabled{t.Fatal(tc,d)}
	}
}
