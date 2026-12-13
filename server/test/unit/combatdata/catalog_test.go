package combatdata_test

import (
	"bytes"
	"testing"

	"github.com/saitamOsirb/mondria-explorers-of-destiny/server/src/dungeon/combatdata"
	"github.com/saitamOsirb/mondria-explorers-of-destiny/server/src/dungeon/progression"
	"github.com/saitamOsirb/mondria-explorers-of-destiny/server/test/unit/progression/fixture"
)

func TestOriginalCombatCatalog(t *testing.T) {
	species,err:=progression.Parse(fixture.Catalog());if err!=nil{t.Fatal(err)}
	m,ty,w:=fixture.Combat(species)
	c,err:=combatdata.Parse(m,ty,w,species);if err!=nil{t.Fatal(err)}
	slots,err:=c.Initial(1)
	if err!=nil||len(slots)!=2||slots[0].MoveID!=154||slots[0].PP!=22||slots[1].MoveID!=217||slots[1].PP!=20{t.Fatalf("initial slots: %+v %v",slots,err)}
	learned,err:=c.LearnedBetween(1,5,7,1)
	if err!=nil||len(learned)!=1||learned[0].MoveID!=182{t.Fatalf("level learning: %+v %v",learned,err)}
	pair,err:=c.Types(1)
	if err!=nil||pair!=[2]string{"TYPE_GRASS","TYPE_POISON"}{t.Fatalf("types: %v %v",pair,err)}
	weight,err:=c.Weight(1)
	if err!=nil||weight!=256{t.Fatal("weight mismatch",err)}
	if _,err:=c.Initial(420);err==nil{t.Fatal("invalid species accepted")}
	for _,bad:=range [][]byte{
		bytes.Replace(m,[]byte(`"basePP":22`),[]byte(`"basePP":null`),1),
		bytes.Replace(m,[]byte(`"level":1`),[]byte(`"level":0`),1),
	} {
		if bytes.Equal(m,bad){t.Fatal("test mutation missing")}
		if _,err:=combatdata.Parse(bad,ty,w,species);err==nil{t.Fatal("invalid move catalog accepted")}
	}
	badTypes:=bytes.Replace(ty,[]byte(species.Digest()),[]byte("wrong"),1)
	if _,err:=combatdata.Parse(m,badTypes,w,species);err==nil{t.Fatal("wrong species digest accepted")}
}

func TestMoveLearningDecisions(t *testing.T) {
	species,err:=progression.Parse(fixture.Catalog());if err!=nil{t.Fatal(err)}
	m,ty,w:=fixture.Combat(species)
	c,err:=combatdata.Parse(m,ty,w,species);if err!=nil{t.Fatal(err)}
	slots,err:=c.Initial(1);if err!=nil{t.Fatal(err)}
	slots[0].PP=3
	state:=combatdata.LearningState{Slots:slots,Pending:[]int{182},Deferred:[]int{}}
	// A proposal cannot be accepted before the species has learned it.
	if _,ok,err:=c.DecideLearning(1,6,state,182,1);err!=nil||ok{t.Fatal("unearned move accepted",err)}
	if _,ok,err:=c.DecideLearning(1,7,state,217,1);err!=nil||ok{t.Fatal("arbitrary move accepted",err)}
	if _,ok,err:=c.DecideLearning(1,7,state,182,3);err!=nil||ok{t.Fatal("invalid slot accepted",err)}
	next,ok,err:=c.DecideLearning(1,7,state,182,1)
	if err!=nil||!ok||next.Slots[0].PP!=3||next.Slots[1].MoveID!=182||next.Slots[1].PP!=17||len(next.Pending)!=0{t.Fatalf("replacement: %+v %v %v",next,ok,err)}
	if state.Slots[1].MoveID!=217||len(state.Pending)!=1{t.Fatal("input mutated")}
	if _,ok,err:=c.DecideLearning(1,7,next,182,0);err!=nil||ok{t.Fatal("replayed offer accepted",err)}
	declined,ok,err:=c.DecideLearning(1,7,state,182,-1)
	if err!=nil||!ok||declined.Slots[1]!=state.Slots[1]||len(declined.Pending)!=0{t.Fatal("decline did not preserve moves",err)}
}

func TestCompanionAISettings(t *testing.T) {
	slots:=[]combatdata.Slot{{MoveID:154,PP:3,MaxPP:22},{MoveID:217,PP:20,MaxPP:20}}
	disabled,ok,err:=combatdata.SetAIEnabled(slots,nil,154,false)
	if err!=nil||!ok||len(disabled)!=1||disabled[0]!=154{t.Fatal(disabled,ok,err)}
	if _,ok,err:=combatdata.SetAIEnabled(slots,disabled,154,false);err!=nil||ok{t.Fatal("duplicate setting accepted",err)}
	if _,ok,err:=combatdata.SetAIEnabled(slots,disabled,182,false);err!=nil||ok{t.Fatal("unowned move accepted",err)}
	next,ok,err:=combatdata.SetAIEnabled(slots,disabled,154,true)
	if err!=nil||!ok||len(next)!=0||slots[0].PP!=3{t.Fatal("enable failed",next,err)}
	if _,_,err:=combatdata.SetAIEnabled(slots,[]int{182},154,false);err==nil{t.Fatal("corrupt disabled state accepted")}
}
