package recruitment_test

import (
	"fmt"
	"testing"

	"github.com/saitamOsirb/mondria-explorers-of-destiny/server/src/dungeon/combatdata"
	"github.com/saitamOsirb/mondria-explorers-of-destiny/server/src/dungeon/friendarea"
	"github.com/saitamOsirb/mondria-explorers-of-destiny/server/src/dungeon/progression"
	"github.com/saitamOsirb/mondria-explorers-of-destiny/server/src/dungeon/recruitment"
	"github.com/saitamOsirb/mondria-explorers-of-destiny/server/test/unit/progression/fixture"
)

func TestRecruitOfferAndRosterConsolidation(t *testing.T){
	c,err:=progression.Parse(fixture.Catalog());if err!=nil{t.Fatal(err)}
	p,err:=c.At(16,3);if err!=nil{t.Fatal(err)}
	member:=recruitment.Member{ID:"new-member",PMDID:16,Name:"Pidgey",Role:"recruit",IQ:1,Progress:p,Moves:[]combatdata.Slot{{MoveID:154,PP:20,MaxPP:22}}}
	e:=recruitment.Eligibility{DungeonEnabled:true,StoryEnabled:true,LeaderKO:true,Adjacent:true,VisibleToTarget:true,CutsceneComplete:true,FriendAreaOwned:true,BodySizes:[]int{1,1},OccupiedRosterSlots:2,OccupiedEntitySlots:2}
	owned:=friendarea.Ownership{1}
	for _,roll:=range []int{125,999}{
		offer,err:=recruitment.MakeOffer(c,member,e,5,false,roll)
		if err!=nil||offer!=nil{t.Fatal("unsuccessful roll made an offer",offer,err)}
	}
	offer,err:=recruitment.MakeOffer(c,member,e,5,false,124)
	if err!=nil||offer==nil||offer.AreaID!=1{t.Fatal(offer,err)}
	next,accepted,err:=recruitment.AcceptOffer(c,owned,*offer,false,"")
	if err!=nil||accepted!=nil||len(next)!=1{t.Fatal("decline granted a recruit",err)}
	if _,_,err:=recruitment.AcceptOffer(c,owned,*offer,true,"bad\nname");err==nil{t.Fatal("invalid nickname accepted")}
	next,accepted,err=recruitment.AcceptOffer(c,owned,*offer,true,"Pip")
	if err!=nil||accepted==nil||accepted.Name!="Pip"||accepted.Progress!=member.Progress||accepted.Moves[0].PP!=20{t.Fatal("accepted stats or moves changed",accepted,err)}
	accepted.Moves[0].PP=19
	if offer.Member.Moves[0].PP!=20{t.Fatal("offer mutated")}
	r:=recruitment.Roster{Owned:next}
	for i:=0;i<9;i++{
		m:=member;m.ID=fmt.Sprintf("resident-%d",i);m.Name=fmt.Sprintf("Resident%d",i)
		if i==0{m.Role="hero"}else if i==1{m.Role="companion"}
		r.Residents=append(r.Residents,recruitment.Resident{Slot:i,Member:m})
	}
	plan,err:=recruitment.PlanConsolidation(c,r,[]recruitment.Member{*accepted},true)
	if err!=nil||len(plan)!=1||plan[0].AreaID!=1||plan[0].Required!=1||len(plan[0].ReleaseCandidates)!=8{t.Fatal(plan,err)}
	for _,id:=range plan[0].ReleaseCandidates{if id=="resident-0"||id=="resident-1"{t.Fatal("story member releasable")}}
	if _,err:=recruitment.Consolidate(c,r,[]recruitment.Member{*accepted},true,nil);err==nil{t.Fatal("full area silently discarded a member")}
	if _,err:=recruitment.Consolidate(c,r,[]recruitment.Member{*accepted},true,[]string{"resident-0"});err==nil{t.Fatal("protected hero released")}
	failed,err:=recruitment.Consolidate(c,r,[]recruitment.Member{*accepted},false,nil)
	if err!=nil||len(failed.Residents)!=9||failed.Residents[2].Member.ID!="resident-2"{t.Fatal("failed exit saved recruit",err)}
	done,err:=recruitment.Consolidate(c,r,[]recruitment.Member{*accepted},true,[]string{"resident-2"})
	if err!=nil||len(done.Residents)!=9||done.Residents[2].Slot!=2||done.Residents[2].Member.ID!=member.ID||done.Residents[2].Member.Name!="Pip"{t.Fatal("release/consolidation failed",done,err)}
	if r.Residents[2].Member.ID!="resident-2"{t.Fatal("input roster mutated")}
	if _,err:=recruitment.Consolidate(c,done,[]recruitment.Member{*accepted},true,nil);err==nil{t.Fatal("duplicate recruit accepted")}
}
