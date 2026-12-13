// Package fixture builds deterministic, non-ROM combat catalog inputs.
package fixture

import (
	"encoding/json"
	"strings"

	"github.com/saitamOsirb/mondria-explorers-of-destiny/server/src/dungeon/progression"
)

func Combat(species *progression.Catalog) (moves, types, weights []byte) {
	ref:=func()map[string]any{return map[string]any{"repository":"pret/pmd-red","commit":progression.Reference}}
	moveRef:=ref()
	moveRef["blobs"]=map[string]string{
		"data/move/move_data.json":"19f186845d6c41afe1584feddbf4e278c57885f9",
		"data/monster/learnset/learnset_data.json":"ae69f7cb5538c00be37238ed267916bfcbfb1863",
		"include/constants/move_id.h":"2b2c5db22f9fdf19e864cc40e76b7b9f93899ec8",
	}
	rows:=make([]map[string]any,413)
	for i:=range rows {
		rows[i]=map[string]any{"id":i,"symbol":nil,"nameKey":"fixture","effectKey":"MoveDescriptionDamage",
			"basePower":7,"basePP":22,"type":"TYPE_NORMAL","rangeID":"MOVE_RANGE_FRONT_FOE",
			"accuracy1":125,"accuracy2":125,"aiWeight":10,"aiConditionRandomChance":75,
			"numberOfChainedHits":1,"targetingFlags":0,"aiTargetingFlags":0,"critChance":0}
	}
	rows[154]["symbol"]="MOVE_TACKLE"
	rows[217]["symbol"]="MOVE_GROWL"
	rows[217]["effectKey"]="MoveDescriptionGrowl"
	rows[217]["rangeID"]="MOVE_RANGE_ROOM_FOES"
	rows[217]["basePP"]=20
	rows[217]["basePower"]=2
	rows[182]["symbol"]="MOVE_VINE_WHIP"
	rows[182]["type"]="TYPE_GRASS"
	rows[182]["basePP"]=17
	names:=map[int]string{1:"Bulbasaur",25:"Pikachu",290:"Wurmple",419:"DeoxysSpeed"}
	learn:=make([]map[string]any,419)
	typeRows:=make([]map[string]any,419)
	weightRows:=make([]map[string]any,419)
	for i:=1;i<=419;i++{
		name:=names[i];if name==""{name="fixture"}
		learn[i-1]=map[string]any{"pmdId":i,"speciesKey":name,"levelUp":[]map[string]int{{"moveId":154,"level":1},{"moveId":217,"level":4},{"moveId":182,"level":7}},"tmHm":[]int{}}
		p,err:=species.Metadata(i,false);if err!=nil{panic(err)}
		pair:=[]string{"TYPE_NORMAL","TYPE_NONE"}
		switch i{case 1:pair=[]string{"TYPE_GRASS","TYPE_POISON"};case 4:pair[0]="TYPE_FIRE";case 7:pair[0]="TYPE_WATER";case 25:pair[0]="TYPE_ELECTRIC"}
		typeRows[i-1]=map[string]any{"pmdId":i,"dexId":p.DexID,"types":pair}
		weightRows[i-1]=map[string]any{"pmdId":i,"dexId":p.DexID,"weightQ8":256}
	}
	derived:=func(rows []map[string]any)map[string]any{return map[string]any{"schemaVersion":1,"reference":ref(),"speciesDigest":species.Digest(),"cartridgeSha256":strings.Repeat("a",64),"profiles":rows}}
	encode:=func(v any)[]byte{b,e:=json.Marshal(v);if e!=nil{panic(e)};return b}
	return encode(map[string]any{"schemaVersion":1,"reference":moveRef,"moves":rows,"species":learn}),encode(derived(typeRows)),encode(derived(weightRows))
}
