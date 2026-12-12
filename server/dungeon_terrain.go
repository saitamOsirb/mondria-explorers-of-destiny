package main

import "sort"

type liquidCell struct {
	floorPoint
	Kind string `json:"kind"`
}

func planDungeonLiquid(floor dungeonLayout, seed int64, tileset, density int, kind string) []liquidCell {
	cell := func(x, y int) byte {
		if y < 0 || y >= len(floor.Rows) || x < 0 || x >= len(floor.Rows[y]) {
			return 0
		}
		return floor.Rows[y][x]
	}
	eligible := func(p floorPoint) bool {
		if p.X <= 0 || p.X >= floor.Width-1 || p.Y <= 0 || p.Y >= floor.Height-1 ||
			cell(p.X, p.Y) != '#' || p == floor.Spawn || p == floor.Stairs {
			return false
		}
		for _, room := range floor.Rooms {
			if p.X >= room.X && p.X < room.X+room.Width && p.Y >= room.Y && p.Y < room.Y+room.Height {
				return false
			}
		}
		return true
	}
	mix := func(p floorPoint) uint32 {
		hash := uint32(seed) ^ uint32(floor.Number)*2654435761 ^ uint32(tileset)*2246822507 ^
			uint32(p.X+1)*2146121005 ^ uint32(p.Y+1)*2221713035
		hash = (hash ^ hash>>16) * 2146121005
		return hash ^ hash>>15
	}

	var candidates []floorPoint
	for y := 1; y < floor.Height-1; y++ {
		for x := 1; x < floor.Width-1; x++ {
			p := floorPoint{x, y}
			if eligible(p) && (cell(x+1, y) == '.' || cell(x-1, y) == '.' || cell(x, y+1) == '.' || cell(x, y-1) == '.') {
				candidates = append(candidates, p)
			}
		}
	}
	// Candidate insertion is row-major, which also resolves equal hashes.
	sort.SliceStable(candidates, func(i, j int) bool { return mix(candidates[i]) < mix(candidates[j]) })
	count := min(len(candidates), 1+density/10)
	offsets := [...]floorPoint{{0, 0}, {1, 0}, {0, 1}, {-1, 0}, {0, -1}}
	seen := make(map[floorPoint]bool)
	cells := make([]liquidCell, 0, count*len(offsets))
	for _, origin := range candidates[:count] {
		for _, offset := range offsets {
			p := floorPoint{origin.X + offset.X, origin.Y + offset.Y}
			if !seen[p] && eligible(p) {
				seen[p] = true
				cells = append(cells, liquidCell{p, kind})
			}
		}
	}
	sort.Slice(cells, func(i, j int) bool {
		a, b := cells[i], cells[j]
		return a.Y < b.Y || a.Y == b.Y && a.X < b.X
	})
	return cells
}
