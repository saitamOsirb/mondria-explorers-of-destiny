package iq_test

import (
	"testing"
	"github.com/saitamOsirb/mondria-explorers-of-destiny/server/src/dungeon/iq"
)

func TestOriginalIQEffectBoundaries(t *testing.T) {
	for _,tc:=range []struct{base int;enabled bool;want int}{{100,true,70},{75,true,45},{20,true,0},{101,true,101},{125,true,125},{75,false,75}}{
		if got:=iq.Accuracy(tc.base,tc.enabled);got!=tc.want{t.Fatal(tc,got)}
	}
	for _,tc:=range []struct{rolled int;curable,enabled bool;want int}{{3,true,true,1},{4,true,true,2},{11,true,true,5},{127,true,true,127},{6,false,true,6},{6,true,false,6},{1,true,true,1}}{
		if got:=iq.StatusTurns(tc.rolled,tc.curable,tc.enabled);got!=tc.want{t.Fatal(tc,got)}
	}
	if iq.Hunger(false)!=4||iq.Hunger(true)!=3{t.Fatal("incorrect hunger cost")}
	for _,id:=range []int{5,17,18}{if !iq.Integrated("hero",id)||!iq.Integrated("companion",id){t.Fatal("missing effect",id)}}
	if !iq.Integrated("hero",16)||iq.Integrated("companion",16)||iq.Integrated("hero",23)||!iq.Integrated("companion",23)||iq.Integrated("hero",1){t.Fatal("wrong effect projection")}
}
