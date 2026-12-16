package mechanics_test

import (
	"testing"
	"github.com/saitamOsirb/mondria-explorers-of-destiny/server/src/dungeon/mechanics"
)

func TestOffensiveAbilityBatch(t *testing.T) {
	for _, id := range []int{183, 184, 323, 332, 333} {
		if mechanics.OffensiveStat(id,41,true,false,32)!=61 ||
			mechanics.OffensiveStat(id,41,true,false,33)!=41 ||
			mechanics.OffensiveStat(id,41,false,false,0)!=41 { t.Fatal(id) }
	}
	for _, id := range []int{19, 20, 66, 67, 68, 239, 242, 261, 271, 301, 302, 321, 322} {
		if mechanics.OffensiveStat(id,41,false,true,99)!=82 || mechanics.OffensiveStat(id,41,false,false,99)!=41 { t.Fatal(id) }
	}
	for _, id := range []int{175, 176, 247, 248, 250} {
		if mechanics.OffensiveStat(id,41,true,false,99)!=61 ||
			mechanics.HustleEvasion(id,19,true)!=20 ||
			mechanics.HustleEvasion(id,10,false)!=10 { t.Fatal(id) }
	}
	if mechanics.OffensiveStat(0,41,true,true,0)!=41 { t.Fatal("unknown species") }
}

func TestReactiveAbilitySpecies(t *testing.T) {
	for _, id := range []int{72, 73, 341, 342} {
		if !mechanics.HasLiquidOoze(id) { t.Fatal("HasLiquidOoze",id) }
	}
	if mechanics.HasLiquidOoze(0) { t.Fatal("HasLiquidOoze: unknown species") }
	for _, id := range []int{343, 344} {
		if !mechanics.HasRoughSkin(id) { t.Fatal("HasRoughSkin",id) }
	}
	if mechanics.HasRoughSkin(0) { t.Fatal("HasRoughSkin: unknown species") }
	for _, id := range []int{25, 26, 100, 101, 125, 172, 179, 180, 181, 264, 334, 335} {
		if !mechanics.HasStatic(id) { t.Fatal("HasStatic",id) }
	}
	if mechanics.HasStatic(0) { t.Fatal("HasStatic: unknown species") }
	for _, id := range []int{126, 243, 244, 265} {
		if !mechanics.HasFlameBody(id) { t.Fatal("HasFlameBody",id) }
	}
	if mechanics.HasFlameBody(0) { t.Fatal("HasFlameBody: unknown species") }
	for _, id := range []int{29, 30, 31, 32, 33, 34, 117, 236, 340} {
		if !mechanics.HasPoisonPoint(id) { t.Fatal("HasPoisonPoint",id) }
	}
	if mechanics.HasPoisonPoint(0) { t.Fatal("HasPoisonPoint: unknown species") }
	for _, id := range []int{46, 47, 310, 311} {
		if !mechanics.HasEffectSpore(id) { t.Fatal("HasEffectSpore",id) }
	}
	if mechanics.HasEffectSpore(0) { t.Fatal("HasEffectSpore: unknown species") }
	for _, id := range []int{35, 36, 39, 40, 173, 174, 325, 326} {
		if !mechanics.HasCuteCharm(id) { t.Fatal("HasCuteCharm",id) }
	}
	if mechanics.HasCuteCharm(0) { t.Fatal("HasCuteCharm: unknown species") }
	for _, id := range []int{63, 64, 65, 151, 177, 178, 196, 197, 305, 306, 307} {
		if !mechanics.HasSynchronize(id) { t.Fatal("HasSynchronize",id) }
	}
	if mechanics.HasSynchronize(0) { t.Fatal("HasSynchronize: unknown species") }
}
