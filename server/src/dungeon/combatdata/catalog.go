// Package combatdata validates and shares the original local move, type and
// weight catalogs. Reference: pret/pmd-red@69fd3c11cb8d90fc727984344ef5f3e90226f2c8.
package combatdata

import (
	"crypto/sha256"
	"encoding/hex"
	"encoding/json"
	"fmt"
	"os"
	"path/filepath"
	"regexp"
	"sync"

	"github.com/saitamOsirb/mondria-explorers-of-destiny/server/src/dungeon/progression"
)

type object = map[string]any
type Entry struct {
	MoveID int `json:"moveId"`
	Level int `json:"level"`
}
type Slot struct {
	MoveID int `json:"moveId"`
	PP int `json:"pp"`
	MaxPP int `json:"maxPp"`
}
type Catalog struct {
	moveDigest, typeDigest, weightDigest, speciesDigest string
	moves [413]string
	symbols [413]string
	pp [413]int
	learnsets [420]string
	entries [420][]Entry
	types [420][2]string
	weights [420]int
}
var moveSymbol=regexp.MustCompile("^MOVE_[A-Za-z0-9_]+$")
var moveRange=regexp.MustCompile("^MOVE_RANGE_[A-Z0-9_]+$")
var sha=regexp.MustCompile("^[a-f0-9]{64}$")
var types=map[string]bool{"TYPE_NONE":true,"TYPE_NORMAL":true,"TYPE_FIRE":true,"TYPE_WATER":true,"TYPE_GRASS":true,"TYPE_ELECTRIC":true,"TYPE_ICE":true,"TYPE_FIGHTING":true,"TYPE_POISON":true,"TYPE_GROUND":true,"TYPE_FLYING":true,"TYPE_PSYCHIC":true,"TYPE_BUG":true,"TYPE_ROCK":true,"TYPE_GHOST":true,"TYPE_DRAGON":true,"TYPE_DARK":true,"TYPE_STEEL":true}
func str(v any) string {s,_:=v.(string);return s}
func obj(v any) object {o,_:=v.(object);return o}
func array(v any) []any {a,_:=v.([]any);return a}
func integer(v any,low,high int) (int,bool) {
	n,ok:=v.(float64)
	if !ok || n<float64(low) || n>float64(high) || n!=float64(int(n)) {return 0,false}
	return int(n),true
}
func number(o object,k string,low,high int) bool {_,ok:=integer(o[k],low,high);return ok}
func digest(b []byte) string {s:=sha256.Sum256(b);return hex.EncodeToString(s[:])}
func decode(b []byte) (object,error) {
	var o object
	if err:=json.Unmarshal(b,&o);err!=nil{return nil,err}
	ref:=obj(o["reference"])
	if !number(o,"schemaVersion",1,1)||str(ref["repository"])!="pret/pmd-red"||str(ref["commit"])!=progression.Reference{return nil,fmt.Errorf("invalid-red-combat-catalog-header")}
	return o,nil
}
func compact(o any) string {b,_:=json.Marshal(o);return string(b)}

func Parse(moveBytes,typeBytes,weightBytes []byte, species *progression.Catalog) (*Catalog,error) {
	if species==nil{return nil,fmt.Errorf("missing-red-species-catalog")}
	c:=&Catalog{moveDigest:digest(moveBytes),typeDigest:digest(typeBytes),weightDigest:digest(weightBytes),speciesDigest:species.Digest()}
	m,err:=decode(moveBytes);if err!=nil{return nil,err}
	blobs:=obj(obj(m["reference"])["blobs"])
	if str(blobs["data/move/move_data.json"])!="19f186845d6c41afe1584feddbf4e278c57885f9"||
		str(blobs["data/monster/learnset/learnset_data.json"])!="ae69f7cb5538c00be37238ed267916bfcbfb1863"||
		str(blobs["include/constants/move_id.h"])!="2b2c5db22f9fdf19e864cc40e76b7b9f93899ec8"||
		len(array(m["moves"]))!=413||len(array(m["species"]))!=419{return nil,fmt.Errorf("invalid-red-move-catalog-header")}
	for i,v:=range array(m["moves"]) {
		row:=obj(v);symbol,present:=row["symbol"]
		_,nameOK:=row["nameKey"].(string);_,effectOK:=row["effectKey"].(string)
		if !number(row,"id",i,i)||!present||(symbol!=nil&&!moveSymbol.MatchString(str(symbol)))||
			!nameOK||!effectOK||!types[str(row["type"])]||!moveRange.MatchString(str(row["rangeID"])) {
			return nil,fmt.Errorf("invalid-red-move-%d",i)
		}
		for k,bounds:=range map[string][2]int{"basePower":{0,200},"basePP":{1,99},"accuracy1":{0,125},"accuracy2":{0,125},"aiWeight":{0,70},"aiConditionRandomChance":{0,100},"numberOfChainedHits":{0,5},"targetingFlags":{0,65535},"aiTargetingFlags":{0,65535}} {
			if !number(row,k,bounds[0],bounds[1]) {return nil,fmt.Errorf("invalid-red-move-%d-%s",i,k)}
		}
		if _,ok:=row["critChance"];ok&&!number(row,"critChance",0,100){return nil,fmt.Errorf("invalid-red-crit-%d",i)}
		c.moves[i]=compact(row);c.symbols[i]=str(symbol);c.pp[i],_=integer(row["basePP"],1,99)
	}
	learnable:=func(v any)(int,bool){id,ok:=integer(v,1,412);return id,ok&&c.symbols[id]!=""}
	anchors:=map[int]string{1:"Bulbasaur",25:"Pikachu",290:"Wurmple",419:"DeoxysSpeed"}
	for i,v:=range array(m["species"]) {
		id:=i+1;row:=obj(v);name,nameOK:=row["speciesKey"].(string)
		level,levelOK:=row["levelUp"].([]any);tm,tmOK:=row["tmHm"].([]any)
		if !number(row,"pmdId",id,id)||!nameOK||!levelOK||!tmOK{return nil,fmt.Errorf("invalid-red-learnset-%d",id)}
		if a,ok:=anchors[id];ok&&name!=a{return nil,fmt.Errorf("invalid-red-learnset-mapping-%d",id)}
		previous,first:=0,0
		for _,v:=range level {
			e:=obj(v);move,ok:=learnable(e["moveId"]);lv,ok2:=integer(e["level"],1,100)
			if !ok||!ok2||lv<previous{return nil,fmt.Errorf("invalid-red-learn-entry-%d",id)}
			if lv==1{first++};previous=lv;c.entries[id]=append(c.entries[id],Entry{move,lv})
		}
		if first<1||first>4{return nil,fmt.Errorf("invalid-red-initial-moves-%d",id)}
		for _,v:=range tm{if _,ok:=learnable(v);!ok{return nil,fmt.Errorf("invalid-red-tm-%d",id)}}
		c.learnsets[id]=compact(row)
	}
	for index,raw:=range [][]byte{typeBytes,weightBytes} {
		d,err:=decode(raw);if err!=nil{return nil,err}
		if str(d["speciesDigest"])!=species.Digest()||!sha.MatchString(str(d["cartridgeSha256"]))||len(array(d["profiles"]))!=419{return nil,fmt.Errorf("invalid-red-derived-catalog-%d",index)}
		seen:=map[int]bool{}
		for _,v:=range array(d["profiles"]) {
			row:=obj(v);id,ok:=integer(row["pmdId"],1,419)
			if !ok||seen[id]{return nil,fmt.Errorf("invalid-red-derived-id")}
			p,err:=species.Metadata(id,false);if err!=nil||!number(row,"dexId",p.DexID,p.DexID){return nil,fmt.Errorf("invalid-red-derived-species-%d",id)}
			seen[id]=true
			if index==0 {
				pair:=array(row["types"])
				if len(pair)!=2||str(pair[0])=="TYPE_NONE"||!types[str(pair[0])]||!types[str(pair[1])]{return nil,fmt.Errorf("invalid-red-types-%d",id)}
				c.types[id]=[2]string{str(pair[0]),str(pair[1])}
			} else {
				w,ok:=integer(row["weightQ8"],0,65535);if !ok{return nil,fmt.Errorf("invalid-red-weight-%d",id)};c.weights[id]=w
			}
		}
	}
	for id,pair:=range map[int][2]string{1:{"TYPE_GRASS","TYPE_POISON"},4:{"TYPE_FIRE","TYPE_NONE"},7:{"TYPE_WATER","TYPE_NONE"},25:{"TYPE_ELECTRIC","TYPE_NONE"}} {
		if c.types[id]!=pair{return nil,fmt.Errorf("invalid-red-type-anchor-%d",id)}
	}
	return c,nil
}
func (c *Catalog) Digests() map[string]string{return map[string]string{"moves":c.moveDigest,"types":c.typeDigest,"weights":c.weightDigest,"species":c.speciesDigest}}
func (c *Catalog) Move(id int)(string,error){if id<0||id>412{return "",fmt.Errorf("unknown-red-move-%d",id)};return c.moves[id],nil}
func (c *Catalog) Learnset(id int)(string,error){if id<1||id>419{return "",fmt.Errorf("unknown-red-learnset-%d",id)};return c.learnsets[id],nil}
func (c *Catalog) Types(id int)([2]string,error){if id<1||id>419{return [2]string{},fmt.Errorf("unknown-red-types-%d",id)};return c.types[id],nil}
func (c *Catalog) Weight(id int)(int,error){if id<1||id>419{return 0,fmt.Errorf("unknown-red-weight-%d",id)};return c.weights[id],nil}

func (c *Catalog) LearnedBetween(id,from,to,iq int)([]Entry,error){
	if id<1||id>419||from<0||to<from||to>100||iq<0||iq>999{return nil,fmt.Errorf("invalid-red-learn-range")}
	out:=[]Entry{}
	for _,e:=range c.entries[id]{
		if e.Level<=from||e.Level>to{continue}
		switch c.symbols[e.MoveID]{case "MOVE_FRENZY_PLANT","MOVE_HYDRO_CANNON","MOVE_BLAST_BURN","MOVE_VOLT_TACKLE":if iq<333{continue}}
		out=append(out,e)
	}
	return out,nil
}
// StorySlot validates a script-defined move identity against the pinned
// catalog. Reserves hold zero PP as in InitZeroedPPPokemonMove; dungeon
// admission restores it from the catalog, not from a client request.
func (c *Catalog) StorySlot(id int,symbol string,pp int)(Slot,error){
	if id<1||id>412||c.symbols[id]!=symbol||c.pp[id]!=pp{return Slot{},fmt.Errorf("invalid-story-move-%d",id)}
	return Slot{MoveID:id,PP:0,MaxPP:pp},nil
}

func (c *Catalog) Initial(id int)([]Slot,error){
	entries,err:=c.LearnedBetween(id,0,5,999);if err!=nil{return nil,err}
	out:=[]Slot{}
	for _,e:=range entries[:min(4,len(entries))]{pp:=c.pp[e.MoveID];out=append(out,Slot{e.MoveID,pp,pp})}
	return out,nil
}

var shared struct{sync.Mutex;items map[[4]string]*Catalog}
func Shared(movePath,typePath,weightPath string,species *progression.Catalog)(*Catalog,error){
	if species==nil{return nil,fmt.Errorf("missing-red-species-catalog")}
	key:=[4]string{"","","",species.Digest()}
	for i,p:=range []string{movePath,typePath,weightPath}{
		if p==""{return nil,fmt.Errorf("incomplete-red-combat-catalogs")}
		a,err:=filepath.Abs(p);if err!=nil{return nil,err};key[i]=a
	}
	shared.Lock();defer shared.Unlock()
	if c:=shared.items[key];c!=nil{return c,nil}
	var raw [3][]byte
	for i:=range raw{b,err:=os.ReadFile(key[i]);if err!=nil{return nil,err};raw[i]=b}
	c,err:=Parse(raw[0],raw[1],raw[2],species);if err!=nil{return nil,err}
	if shared.items==nil{shared.items=make(map[[4]string]*Catalog)}
	shared.items[key]=c;return c,nil
}
