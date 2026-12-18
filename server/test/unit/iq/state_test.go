package iq_test

import (
	"testing"
	"github.com/saitamOsirb/mondria-explorers-of-destiny/server/src/dungeon/iq"
)

func TestOriginalIQGroups(t *testing.T){
	base:=iq.Default()
	rows,err:=base.Choices()
	if err!=nil||len(rows)!=5||base.Points!=1||!base.Enabled(2)||!base.Enabled(3)||!base.Enabled(22)||base.Enabled(21)||base.Enabled(23){t.Fatal(base,rows,err)}
	if _,ok,err:=base.Set(6,true);err!=nil||ok{t.Fatal("locked skill accepted",err)}
	full:=base;full.Points=999
	rows,err=full.Choices();if err!=nil||len(rows)!=23{t.Fatal(len(rows),err)}
	for _,pair:=range [][2]int{{1,4},{4,5},{6,23},{9,21},{10,11},{12,13},{14,15},{16,17},{17,18},{19,20}}{
		s,ok,err:=full.Set(pair[0],true);if err!=nil||!ok{t.Fatal(pair,s,err)}
		s,ok,err=s.Set(pair[1],true)
		if err!=nil||!ok||s.Enabled(pair[0])||!s.Enabled(pair[1]){t.Fatal("exclusive group",pair,s,err)}
	}
	if (iq.State{Points:1,Flags:1<<6}).Validate()==nil||(iq.State{Points:999,Flags:1<<6|1<<23}).Validate()==nil{t.Fatal("invalid flags accepted")}
	if _,ok,err:=base.Set(0,true);err!=nil||ok{t.Fatal("sentinel skill accepted",err)}
}

func TestOriginalGummiTables(t *testing.T){
	for _,tc:=range []struct{types [2]string;item,gain,belly int}{
		{[2]string{"TYPE_NORMAL","TYPE_NONE"},86,7,60},
		{[2]string{"TYPE_GRASS","TYPE_POISON"},89,9,80},
		{[2]string{"TYPE_FIRE","TYPE_NONE"},92,3,25},
		{[2]string{"TYPE_GHOST","TYPE_NONE"},86,1,5},
		{[2]string{"TYPE_STEEL","TYPE_ELECTRIC"},102,9,80},
	}{
		m,err:=iq.Eat(iq.Default(),tc.types,tc.item)
		if err!=nil||m.Gained!=tc.gain||m.Belly!=tc.belly||m.State.Points!=1+tc.gain||m.State.Flags!=iq.Default().Flags{t.Fatal(tc,m,err)}
	}
	s:=iq.Default();s.Points=998
	m,err:=iq.Eat(s,[2]string{"TYPE_NORMAL","TYPE_NONE"},86)
	if err!=nil||m.State.Points!=999||m.Gained!=1||m.Belly!=60{t.Fatal(m,err)}
	if _,err:=iq.Eat(s,[2]string{"TYPE_FIRE","TYPE_NONE"},85);err==nil{t.Fatal("non-gummi accepted")}
}

func TestMtSteelGummiCategory(t *testing.T){
	for _,d:=range []string{"tiny-woods","thunderwave-cave","mt-steel"}{
		for f:=1;f<=9;f++{
			got:=iq.FloorGummi(d,f,5000,5000)
			if (d=="mt-steel"&&got!=86)||(d!="mt-steel"&&got!=0){t.Fatal(d,f,got)}
		}
	}
	for _,tc:=range []struct{cat,item,want int}{{-1,5000,0},{10001,5000,0},{4745,0,0},{4746,0,86},{5620,5000,86},{5620,5001,92},{5621,10000,0},{5000,-1,0},{5000,10001,0}}{
		if got:=iq.FloorGummi("mt-steel",1,tc.cat,tc.item);got!=tc.want{t.Fatal(tc,got)}
	}
}
