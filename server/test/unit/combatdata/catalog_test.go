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
