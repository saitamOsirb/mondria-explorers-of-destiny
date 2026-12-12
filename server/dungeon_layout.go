package main

const (
	dungeonFloorWidth  = 41
	dungeonFloorHeight = 29
	defaultDungeonID   = "mondria-deepwood"
)

type floorPoint struct {
	X int `json:"x"`
	Y int `json:"y"`
}

func (p floorPoint) distance(other floorPoint) int {
	dx, dy := p.X-other.X, p.Y-other.Y
	return max(dx, -dx) + max(dy, -dy)
}

type floorRoom struct {
	ID int `json:"id"`
	floorPoint
	Width  int `json:"width"`
	Height int `json:"height"`
}

func (room floorRoom) center() floorPoint {
	return floorPoint{room.X + room.Width/2, room.Y + room.Height/2}
}

type dungeonLayout struct {
	DungeonID string      `json:"dungeonId"`
	Number    int         `json:"number"`
	Width     int         `json:"width"`
	Height    int         `json:"height"`
	Rows      []string    `json:"rows"`
	Rooms     []floorRoom `json:"rooms"`
	Spawn     floorPoint  `json:"spawn"`
	Stairs    floorPoint  `json:"stairs"`
}

type dungeonGrid [dungeonFloorHeight][dungeonFloorWidth]byte

func newDungeonGrid() dungeonGrid {
	var grid dungeonGrid
	for y := range grid {
		for x := range grid[y] {
			grid[y][x] = '#'
		}
	}
	return grid
}

func (grid *dungeonGrid) carveRoom(room floorRoom) {
	for y := room.Y; y < room.Y+room.Height; y++ {
		for x := room.X; x < room.X+room.Width; x++ {
			grid[y][x] = '.'
		}
	}
}

func (grid *dungeonGrid) layout(id string, number int, rooms []floorRoom, spawn, stairs floorPoint) dungeonLayout {
	rows := make([]string, dungeonFloorHeight)
	for y := range grid {
		rows[y] = string(grid[y][:])
	}
	return dungeonLayout{id, number, dungeonFloorWidth, dungeonFloorHeight, rows, rooms, spawn, stairs}
}

func generateDungeonLayout(seed int64, number int, id string, roomChance float64) dungeonLayout {
	// Preserve the original 32-bit seed mixing and random draw order so existing
	// runs generate the same next floor after a server upgrade.
	var salt uint32
	if id != defaultDungeonID {
		for i := range len(id) {
			salt = salt*31 + uint32(id[i])
		}
	}
	state := uint32(seed) ^ uint32(number)*2654435761 ^ salt
	random := func() float64 {
		state = state*1664525 + 1013904223
		return float64(state) / 4294967296
	}
	pick := func(n int) int { return int(random() * float64(n)) }

	grid := newDungeonGrid()
	columns, rows := 3+pick(2), 2+pick(2)
	type placement struct {
		cell, center floorPoint
	}
	rooms := make([]floorRoom, 0, columns*rows)
	placements := make([]placement, 0, cap(rooms))
	for row := range rows {
		for column := range columns {
			required := row == 0 && column == 0 ||
				row == rows-1 && column == columns-1 ||
				row == rows/2 && column == columns/2
			if !required && random() > roomChance {
				continue
			}
			startX, endX := 1+column*(dungeonFloorWidth-2)/columns, 1+(column+1)*(dungeonFloorWidth-2)/columns
			startY, endY := 1+row*(dungeonFloorHeight-2)/rows, 1+(row+1)*(dungeonFloorHeight-2)/rows
			width := 4 + pick(min(7, endX-startX-2)-3)
			height := 4 + pick(min(6, endY-startY-2)-3)
			x := startX + 1 + pick(endX-startX-width-1)
			y := startY + 1 + pick(endY-startY-height-1)
			room := floorRoom{len(rooms), floorPoint{x, y}, width, height}
			grid.carveRoom(room)
			rooms = append(rooms, room)
			placements = append(placements, placement{floorPoint{column, row}, room.center()})
		}
	}

	corridor := func(from, to floorPoint) {
		horizontalY, verticalX := from.Y, to.X
		if random() >= 0.5 {
			horizontalY, verticalX = to.Y, from.X
		}
		for x := min(from.X, to.X); x <= max(from.X, to.X); x++ {
			grid[horizontalY][x] = '.'
		}
		for y := min(from.Y, to.Y); y <= max(from.Y, to.Y); y++ {
			grid[y][verticalX] = '.'
		}
	}
	for i, from := range placements {
		if i == 0 {
			continue
		}
		bestScore := dungeonFloorWidth * dungeonFloorHeight
		nearest := placements[0]
		for _, candidate := range placements[:i] {
			score := from.cell.distance(candidate.cell)*100 + from.center.distance(candidate.center)
			if score < bestScore {
				bestScore, nearest = score, candidate
			}
		}
		corridor(from.center, nearest.center)
	}
	if len(rooms) >= 5 && random() < 0.7 {
		corridor(rooms[1].center(), rooms[len(rooms)-2].center())
	}

	spawn := rooms[0].center()
	stairs, farthest := rooms[1].center(), -1
	for _, room := range rooms[1:] {
		center := room.center()
		if distance := spawn.distance(center); distance > farthest {
			stairs, farthest = center, distance
		}
	}
	grid[stairs.Y][stairs.X] = '>'
	return grid.layout(id, number, rooms, spawn, stairs)
}

func tinyWoodsRescueLayout() dungeonLayout {
	x, y := dungeonFloorWidth/2, dungeonFloorHeight/2
	room := floorRoom{0, floorPoint{x - 4, y - 4}, 9, 9}
	grid := newDungeonGrid()
	grid.carveRoom(room)
	return grid.layout("tiny-woods", 4, []floorRoom{room}, floorPoint{x, y + 3}, floorPoint{x, y - 3})
}
