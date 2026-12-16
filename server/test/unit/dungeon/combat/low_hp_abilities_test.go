package combat_test

import (
	"testing"

	"github.com/saitamOsirb/mondria-explorers-of-destiny/server/src/dungeon/combat"
)

func TestLowHPAbilityDamageModifier(t *testing.T) {
	baseDamage, base, err := combat.CalculateDamage(30,40,20,20,65536,256,8192,true,false,false,false)
	if err != nil { t.Fatal(err) }
	boosted, boostedBase, err := combat.CalculateDamageWithAbility(30,40,20,20,65536,256,8192,true,false,false,false,true)
	if err != nil { t.Fatal(err) }
	if base != boostedBase || boosted < 2*baseDamage-1 || boosted > 2*baseDamage+1 { t.Fatal(baseDamage,boosted,base,boostedBase) }
	same, _, err := combat.CalculateDamageWithAbility(30,40,20,20,65536,256,8192,true,false,false,false,false)
	if err != nil || same != baseDamage { t.Fatal(same,err) }
}
