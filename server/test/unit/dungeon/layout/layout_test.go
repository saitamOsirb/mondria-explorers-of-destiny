package layout_test

import (
	"github.com/saitamOsirb/mondria-explorers-of-destiny/server/src/dungeon/layout"
	"bytes"
	"crypto/sha256"
	"encoding/json"
	"fmt"
	"testing"
)

func TestDungeonLayoutLegacyParity(t *testing.T) {
	// Hashes captured from the JavaScript generator at e7be2b3.
	cases := []struct {
		name   string
		layout layout.Layout
		hash   string
	}{
		{"deepwood", layout.Generate(0, 1, "mondria-deepwood", 0.73), "f3a0bf5ed8d363165c3dd9492ebb9c7ed98a1eb44c811bdeb08ca413ec693a97"},
		{"tiny woods", layout.Generate(1, 2, "tiny-woods", 0.76), "ad20c585bf8a53a77e7741a93399acbad7e662d1a6939265b3b12b547b5bf21d"},
		{"thunderwave", layout.Generate(12345, 5, "thunderwave-cave", 0.67), "045142e3bf517ee65ef49b861dba76ff79349f577ca2bb5f6d7688df8f6ac42f"},
		{"negative seed", layout.Generate(-1, 100, "mt-steel", 0.66), "513526f32abbfe00c74eecd5ac31364ab58359ca96f32953758a7d307fdca05b"},
		{"wide seed", layout.Generate(9007199254740991, 9, "mt-steel", 0.66), "5ab5dd4a7e145e01211bc8ebea2f54f33784f7fbfc2205ee74124f0c56b47cad"},
		{"rescue chamber", layout.TinyWoodsRescue(), "4189d74e543fb23dbdd209c75523b0140bd4974f50fecb8bfe914db8e71cff9d"},
	}
	for _, tc := range cases {
		t.Run(tc.name, func(t *testing.T) {
			var data bytes.Buffer
			encoder := json.NewEncoder(&data)
			encoder.SetEscapeHTML(false)
			if err := encoder.Encode(tc.layout); err != nil {
				t.Fatal(err)
			}
			if got := fmt.Sprintf("%x", sha256.Sum256(bytes.TrimSuffix(data.Bytes(), []byte("\n")))); got != tc.hash {
				t.Fatalf("floor differs from historical generator: got %s, want %s", got, tc.hash)
			}
		})
	}
}

func TestDungeonLiquidLegacyParity(t *testing.T) {
	for _, tc := range []struct {
		dungeon, kind  string
		floor, tileset int
		chance         float64
		points         [][2]int
	}{
		{"sky-tower", "water", 1, 35, 0.65, [][2]int{{14, 7}, {13, 8}, {14, 8}, {15, 8}}},
		{"magma-cavern", "lava", 5, 46, 0.54, [][2]int{{3, 27}, {4, 27}, {5, 27}}},
	} {
		t.Run(tc.dungeon, func(t *testing.T) {
			floor := layout.Generate(42, tc.floor, tc.dungeon, tc.chance)
			got := layout.PlanLiquid(floor, 42, tc.tileset, 0, tc.kind)
			if len(got) != len(tc.points) {
				t.Fatalf("liquid cells = %v, want %v", got, tc.points)
			}
			for i, point := range tc.points {
				if got[i].X != point[0] || got[i].Y != point[1] || got[i].Kind != tc.kind {
					t.Fatalf("liquid cells = %v, want %v of kind %s", got, tc.points, tc.kind)
				}
			}
		})
	}
}
