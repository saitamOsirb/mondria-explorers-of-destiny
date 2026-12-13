package progression_test

import (
	"bytes"
	"crypto/sha256"
	"encoding/hex"
	"testing"

	"github.com/saitamOsirb/mondria-explorers-of-destiny/server/src/dungeon/progression"
	"github.com/saitamOsirb/mondria-explorers-of-destiny/server/test/unit/progression/fixture"
)

func TestOriginalExperience(t *testing.T) {
	for _,tc:=range []struct{base,level int;method string;want int}{
		{23,3,"basic",13},{23,3,"move",27},{23,3,"linked",40},
		{0,1,"basic",1},{23,100,"move",250},
	} {
		got,err:=progression.EnemyExperience(tc.base,tc.level,tc.method)
		if err!=nil || got!=tc.want {t.Fatalf("%+v: got %d, %v",tc,got,err)}
	}
	for _,level:=range []int{0,101} {
		if _,err:=progression.EnemyExperience(23,level,"move");err==nil {t.Fatal("invalid level accepted")}
	}
	if _,err:=progression.EnemyExperience(23,5,"unknown");err==nil {t.Fatal("invalid attack method accepted")}
}

func TestCatalogGrowthAndIdentity(t *testing.T) {
	raw:=fixture.Catalog()
	c,err:=progression.Parse(raw)
	if err!=nil {t.Fatal(err)}
	d:=sha256.Sum256(raw)
	if c.Digest()!=hex.EncodeToString(d[:]) {t.Fatal("digest does not represent original bytes")}
	p,err:=c.Species(265,true)
	if err!=nil || p.PMDID!=290 {t.Fatalf("incorrect Dex to PMD mapping: %+v %v",p,err)}
	p.Growth[4].Experience=9999999
	start,err:=c.At(4,5)
	if err!=nil || start.Experience!=40 || start.MaxHP!=28 || start.Attack!=9 {t.Fatalf("bad initial stats: %+v %v",start,err)}
	start.HP=20
	next,err:=c.Award(4,start,27)
	if err!=nil || next.Level!=7 || next.Experience!=67 || next.HP!=24 || next.MaxHP!=32 || next.Attack!=11 || next.Defense!=8 || next.SpecialAttack!=10 || next.SpecialDefense!=8 {
		t.Fatalf("bad multiple level-up: %+v %v",next,err)
	}
	if start.Level!=5 || start.HP!=20 {t.Fatal("input modified")}
	b,err:=c.Bounds(4,next.Level)
	if err!=nil || b.Start!=60 || b.Next==nil || *b.Next!=70 {t.Fatalf("bad bounds: %+v %v",b,err)}
	max,err:=c.Award(4,next,progression.ExperienceCap)
	if err!=nil || max.Level!=100 || max.Experience!=progression.ExperienceCap {t.Fatalf("bad level cap: %+v %v",max,err)}
	b,err=c.Bounds(4,100)
	if err!=nil || b.Next!=nil {t.Fatal("level 100 must have no next threshold")}
	unchanged,err:=c.Award(4,max,5)
	if err!=nil || unchanged!=max {t.Fatal("max level progress changed")}
}

func TestCatalogRejectsInvalidInputs(t *testing.T) {
	raw:=fixture.Catalog()
	for _,bad:=range [][]byte{
		bytes.Replace(raw,[]byte(progression.Reference),[]byte("bad-reference"),1),
		bytes.Replace(raw,[]byte(`"friendAreaException":false`),[]byte(`"friendAreaException":null`),1),
		bytes.Replace(raw,[]byte(`"experience":0`),[]byte(`"experience":1`),1),
		bytes.Replace(raw,[]byte(`"attack":5`),[]byte(`"attack":1.5`),1),
	} {
		if bytes.Equal(raw,bad) {t.Fatal("invalid fixture mutation")}
		if _,err:=progression.Parse(bad);err==nil {t.Fatal("invalid catalog accepted")}
	}
}
