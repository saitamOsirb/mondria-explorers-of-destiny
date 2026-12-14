package mechanics

// Tables ported from the existing production reducer; no new ROM certification.
var stageTables = map[string][21]int{
	"attack": {64, 69, 74, 79, 84, 89, 102, 115, 128, 179, 256, 332, 384, 409, 422, 435, 448, 460, 473, 486, 512},
	"defense": {64, 69, 74, 79, 84, 89, 102, 140, 179, 222, 256, 332, 384, 409, 422, 435, 448, 460, 473, 486, 512},
	"accuracy": {84, 89, 94, 102, 110, 115, 140, 153, 179, 204, 256, 320, 384, 409, 422, 435, 448, 460, 473, 486, 512},
	"evasion": {512, 486, 473, 460, 448, 435, 422, 409, 384, 345, 256, 204, 179, 153, 128, 102, 89, 76, 64, 51, 38},
}

func StageMultiplier(kind string, stage int) int {
	table, ok := stageTables[kind]
	if !ok || stage < 0 || stage > 20 { panic("invalid-red-stage") }
	return table[stage]
}

var combatTypes = [...]string{"TYPE_NONE", "TYPE_NORMAL", "TYPE_FIRE", "TYPE_WATER", "TYPE_GRASS", "TYPE_ELECTRIC", "TYPE_ICE", "TYPE_FIGHTING", "TYPE_POISON", "TYPE_GROUND", "TYPE_FLYING", "TYPE_PSYCHIC", "TYPE_BUG", "TYPE_ROCK", "TYPE_GHOST", "TYPE_DRAGON", "TYPE_DARK", "TYPE_STEEL"}
var typeChart = [...]string{
	"222222222222222222",
	"222222222222212221",
	"221132322222312123",
	"223112222322232122",
	"221312221312132121",
	"222311222032222122",
	"221132122332222321",
	"232222321211132233",
	"222232221122211220",
	"223213223202132223",
	"222231232222312221",
	"222222233221222201",
	"221232211213221231",
	"223222312132322221",
	"202222222223223211",
	"222222222222222321",
	"222222212223223211",
	"221121322222232221",
}
var effectQ16 = [...]int64{32768, 58982, 65536, 98304}
var combined = [4][4]int{{0,0,0,1},{0,1,1,2},{0,1,2,3},{1,2,3,3}}

func combatTypeIndex(name string) int {
	for i, t := range combatTypes { if t == name { return i } }
	panic("invalid-red-type")
}

func IsPhysical(name string) bool {
	switch combatTypeIndex(name) {
	case 0,1,7,8,9,10,12,13,14,17: return true
	default: return false
	}
}

func TypeEffect(move, first, second string, exposed bool) (int, int64) {
	row := typeChart[combatTypeIndex(move)]
	one := func(name string) int {
		i := combatTypeIndex(name)
		if !exposed && name == "TYPE_GHOST" && (move == "TYPE_NORMAL" || move == "TYPE_FIGHTING") { return 0 }
		return int(row[i]-'0')
	}
	a,b := one(first),one(second)
	return combined[a][b], (effectQ16[a]*effectQ16[b]+32768)/65536
}

var naturePowerMoves = [...]int{219, 124, 30, 127, 127, 30, 30, 127, 145, 30, 124, 118, 145, 145, 124, 145, 145, 127, 127, 127, 124, 118, 30, 145, 30, 124, 124, 145, 30, 251, 127, 127, 251, 251, 30, 145, 145, 127, 30, 30, 30, 124, 30, 30, 118, 145, 30, 30, 30, 219, 124, 124, 118, 255, 127, 30, 124, 145, 145, 30, 124, 127, 124, 124, 30, 251, 30, 30, 145, 145, 30, 145, 145, 219, 219, 30}

func NaturePowerMove(tileset int64) int {
	if tileset < 0 { tileset = 0 }
	if tileset > 74 { tileset = 74 }
	return naturePowerMoves[tileset]
}
