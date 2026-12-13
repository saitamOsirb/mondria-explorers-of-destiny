// Package fixture generates synthetic catalogs for Go tests. No ROM-derived data.
package fixture

import (
	"encoding/json"
	"strings"

	"github.com/saitamOsirb/mondria-explorers-of-destiny/server/src/dungeon/progression"
)

// Catalog returns 419 internal profiles and 386 Dex identities. The required
// nonidentity mappings are represented by swaps, then duplicate form entries.
func Catalog() []byte {
	ids := make([]int, 419)
	for i := range ids { ids[i] = i%386 + 1 }
	for pmd, dex := range map[int]int{290:265,286:261,264:239,336:311,337:312} {
		ids[pmd-1],ids[dex-1] = ids[dex-1],ids[pmd-1]
	}
	profiles := make([]progression.Species,419)
	for i,dex := range ids {
		step := 100
		if dex == 4 { step = 10 }
		growth := make([]progression.Growth,100)
		for j := range growth {
			growth[j] = progression.Growth{Level:j+1,Experience:j*step}
			if j>0 {
				growth[j].HP=2
				growth[j].Stats=progression.Stats{Attack:1,SpecialAttack:1,Defense:1,SpecialDefense:1}
			}
		}
		profiles[i] = progression.Species{PMDID:i+1,DexID:dex,BaseHP:20,ExpYield:23,
			Stats:progression.Stats{Attack:5,SpecialAttack:4,Defense:2,SpecialDefense:2},
			BodySize:1,FriendArea:1,RecruitRate:125,Growth:growth}
	}
	raw,err:=json.Marshal(map[string]any{"schemaVersion":1,
		"reference":map[string]any{"repository":"pret/pmd-red","commit":progression.Reference},
		"cartridge":map[string]any{"gameCode":"B24P","sha256":strings.Repeat("a",64)},
		"profiles":profiles})
	if err!=nil { panic(err) }
	return raw
}
