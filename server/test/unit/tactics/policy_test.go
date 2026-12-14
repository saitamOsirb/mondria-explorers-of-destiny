package tactics_test

import (
	"testing"
	"github.com/saitamOsirb/mondria-explorers-of-destiny/server/src/dungeon/tactics"
)

func TestOriginalTacticUnlocks(t *testing.T) {
	for _,tc:=range []struct{level,count int}{{1,3},{5,3},{9,3},{10,4},{15,5},{20,6},{25,7},{35,8},{40,9},{100,9},{0,0},{101,0}}{
		if got:=len(tactics.Available(tc.level));got!=tc.count{t.Fatalf("level %d: got %d, want %d",tc.level,got,tc.count)}
	}
	for _,id:=range []tactics.ID{-1,4,5,11,12}{if tactics.Allowed(id,100){t.Fatal("unused tactic exposed",id)}}
	for _,tc:=range []struct{id tactics.ID;level int;leader bool}{{0,1,true},{1,25,false},{2,1,false},{3,1,false},{6,35,true},{7,40,true},{8,20,true},{9,15,false},{10,10,true}}{
		if tactics.Allowed(tc.id,tc.level-1)||!tactics.Allowed(tc.id,tc.level){t.Fatal("wrong unlock",tc)}
		found:=false
		for _,v:=range tactics.Available(100){if v.ID==tc.id{found=v.TargetsLeader==tc.leader&&v.Level==tc.level}}
		if !found{t.Fatal("wrong source metadata",tc)}
	}
}

func TestOriginalTacticGates(t *testing.T) {
	for _,tc:=range []struct{id tactics.ID;hp int;attack bool;move string}{
		{0,30,true,"follow"},{1,30,true,"other-way"},{2,30,true,"chase"},{3,30,true,"avoid-first-hit"},
		{6,16,true,"follow"},{6,15,false,"flee"},{7,16,true,"follow"},{7,15,true,"stay"},
		{8,30,false,"distance"},{9,30,true,"stay"},{10,30,false,"flee"},{0,0,false,"stay"},
	}{
		p,err:=tactics.Evaluate(tc.id,40,tc.hp,30)
		if err!=nil||p.Attack!=tc.attack||p.Movement!=tc.move{t.Fatal(tc,p,err)}
	}
	if _,err:=tactics.Evaluate(tactics.WaitThere,14,20,30);err==nil{t.Fatal("locked tactic accepted")}
	if _,err:=tactics.Evaluate(tactics.Together,5,31,30);err==nil{t.Fatal("invalid hp accepted")}
}
