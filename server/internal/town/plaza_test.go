package town

import (
	"testing"
)

func TestPlaza(t *testing.T) {
	var p Plaza
	p.Init()
	if len(p.Terrain) != 90 || len(p.Citizens) > 16 || p.Terrain[40][64] != '.' {
		t.Fatal("invalid town", len(p.Citizens))
	}
	if got := p.nearestInteraction(37, 36); got["id"] != "kecleon" || got["kind"] != "npc" {
		t.Fatal("expected nearby NPC to take priority over the portal", got)
	}
	if got := p.nearestInteraction(10, 41); got["id"] != "mailbox" || got["kind"] != "portal" {
		t.Fatal("missing mailbox portal", got)
	}
	if got := p.nearestInteraction(-1, 40); got != nil {
		t.Fatal("interaction outside town", got)
	}
}
