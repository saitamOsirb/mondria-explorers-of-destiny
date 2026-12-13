package combat_test

import (
	"github.com/saitamOsirb/mondria-explorers-of-destiny/server/src/dungeon/combat"
	"errors"
	"testing"
)

func TestDungeonDamageLegacyParity(t *testing.T) {
	// Results captured from redCalculateDamage at e7be2b3, using the
	// corresponding stats after the stage and type rules have been applied.
	cases := []struct {
		name                                   string
		raw, attack, defense, effect, modifier int64
		variance, damage, base                 int64
		member, stab, waterSport, critical     bool
	}{
		{"critical with same-type bonus", 40, 70, 19, 147456, 256, 8192, 176, 2277424, true, true, false, true},
		{"water sport", 40, 70, 19, 147456, 256, 16383, 66, 2277424, true, true, true, false},
		{"normal against ghost", 37, 67, 50, 32768, 256, 8192, 1, 65536, true, false, false, true},
		{"minimum enemy damage", 0, 0, 250, 65536, 256, 8192, 1, 65536, false, false, false, false},
		{"zero move modifier", 40, 70, 19, 147456, 0, 8192, 0, 2277424, true, true, false, true},
	}
	for _, tc := range cases {
		t.Run(tc.name, func(t *testing.T) {
			damage, base, err := combat.CalculateDamage(tc.raw, tc.attack, tc.defense, 14, tc.effect, tc.modifier,
				tc.variance, tc.member, tc.stab, tc.waterSport, tc.critical)
			if err != nil || damage != tc.damage || base != tc.base {
				t.Fatalf("damage=%d base=%d err=%v, want damage=%d base=%d", damage, base, err, tc.damage, tc.base)
			}
		})
	}
	if _, _, err := combat.CalculateDamage(1, 4, 50994, 1, 65536, 256, 0, true, false, false, false); !errors.Is(err, combat.ErrFixedOverflow) {
		t.Fatalf("expected overflow protection, got %v", err)
	}
}
