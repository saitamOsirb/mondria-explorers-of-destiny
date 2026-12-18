package iq

import "fmt"

// Native two-type additive tables. No stat growth in dungeon consumption;
// ground feeding has separate RNG/stat effects (items.c).
var iqBoost=map[string][18]int{
	"TYPE_NONE": {0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0},
	"TYPE_NORMAL": {0,7,3,3,3,3,3,4,3,3,3,3,3,3,1,3,3,3},
	"TYPE_FIRE": {0,3,7,4,2,3,2,3,3,4,3,3,2,4,3,3,3,2},
	"TYPE_WATER": {0,3,2,7,4,4,2,3,3,3,3,3,3,3,3,3,3,2},
	"TYPE_GRASS": {0,3,4,2,7,2,4,3,4,2,4,3,4,3,3,3,3,3},
	"TYPE_ELECTRIC": {0,3,3,3,3,7,3,3,3,4,2,3,3,3,3,3,3,2},
	"TYPE_ICE": {0,3,4,3,3,3,7,4,3,3,3,3,3,4,3,3,3,4},
	"TYPE_FIGHTING": {0,3,3,3,3,3,3,7,3,3,4,4,2,2,3,3,2,3},
	"TYPE_POISON": {0,3,3,3,2,3,3,2,7,4,3,4,2,3,3,3,3,3},
	"TYPE_GROUND": {0,3,3,4,4,1,4,3,2,7,3,3,3,2,3,3,3,3},
	"TYPE_FLYING": {0,3,3,3,2,4,4,2,3,1,7,3,2,4,3,3,3,3},
	"TYPE_PSYCHIC": {0,3,3,3,3,3,3,2,3,3,3,7,4,3,4,3,4,3},
	"TYPE_BUG": {0,3,4,3,2,3,3,2,3,2,4,3,7,4,3,3,3,3},
	"TYPE_ROCK": {0,2,2,4,4,3,3,4,2,4,2,3,3,7,3,3,3,4},
	"TYPE_GHOST": {0,1,3,3,3,3,3,1,2,3,3,4,2,3,7,3,4,3},
	"TYPE_DRAGON": {0,3,2,2,2,2,4,3,3,3,3,3,3,3,3,7,3,3},
	"TYPE_DARK": {0,3,3,3,3,3,3,4,3,3,3,1,4,3,2,3,7,3},
	"TYPE_STEEL": {0,2,4,3,2,3,2,4,1,4,2,2,2,2,2,2,2,7},
}
var bellyBoost=map[string][18]int{
	"TYPE_NONE": {0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0},
	"TYPE_NORMAL": {0,60,25,25,25,25,25,30,25,25,25,25,25,25,5,25,25,25},
	"TYPE_FIRE": {0,25,60,30,20,25,20,25,25,30,25,25,20,30,25,25,25,20},
	"TYPE_WATER": {0,25,20,60,30,30,20,25,25,25,25,25,25,25,25,25,25,20},
	"TYPE_GRASS": {0,25,30,20,60,20,30,25,30,20,30,25,30,25,25,25,25,25},
	"TYPE_ELECTRIC": {0,25,25,25,25,60,25,25,25,30,20,25,25,25,25,25,25,20},
	"TYPE_ICE": {0,25,30,25,25,25,60,30,25,25,25,25,25,30,25,25,25,30},
	"TYPE_FIGHTING": {0,25,25,25,25,25,25,60,25,25,30,30,20,20,25,25,20,25},
	"TYPE_POISON": {0,25,25,25,20,25,25,20,60,30,25,30,20,25,25,25,25,25},
	"TYPE_GROUND": {0,25,25,30,30,5,30,25,20,60,25,25,25,20,25,25,25,25},
	"TYPE_FLYING": {0,25,25,25,20,30,30,20,25,5,60,25,20,30,25,25,25,25},
	"TYPE_PSYCHIC": {0,25,25,25,25,25,25,20,25,25,25,60,30,25,30,25,30,25},
	"TYPE_BUG": {0,25,30,25,20,25,25,20,25,20,30,25,60,30,25,25,25,25},
	"TYPE_ROCK": {0,20,20,30,30,25,25,30,20,30,20,25,25,60,25,25,25,30},
	"TYPE_GHOST": {0,5,25,25,25,25,25,5,20,25,25,30,20,25,60,25,30,25},
	"TYPE_DRAGON": {0,25,20,20,20,20,30,25,25,25,25,25,25,25,25,60,25,25},
	"TYPE_DARK": {0,25,25,25,25,25,25,30,25,25,25,5,30,25,20,25,60,25},
	"TYPE_STEEL": {0,20,30,25,20,25,20,30,5,30,20,20,20,20,20,20,20,60},
}

type Meal struct{
	State State `json:"state"`
	Gained int `json:"gained"`
	Belly int `json:"belly"`
}

func Eat(s State,types [2]string,itemID int)(Meal,error){
	if err:=s.Validate();err!=nil{return Meal{},err}
	a,aok:=iqBoost[types[0]];b,bok:=iqBoost[types[1]]
	if !aok||!bok||types[0]=="TYPE_NONE"||itemID<86||itemID>102{return Meal{},fmt.Errorf("invalid-gummi")}
	i:=itemID-85
	next:=s;next.Points=min(999,s.Points+a[i]+b[i])
	return Meal{next,next.Points-s.Points,bellyBoost[types[0]][i]+bellyBoost[types[1]][i]},nil
}

// Ordinary ground-item tables 8/9/10 (Mt. Steel 1F–9F) have category
// thresholds 2190,4745,5620,8540,10000. Within food, White/Orange split 5000.
// Return zero for non-gummi outcomes, which remain outside this partial port.
// The cartridge samples 0..10000 inclusive and uses >= cumulative thresholds.
func FloorGummi(dungeon string,floor,categoryRoll,itemRoll int)int{
 if dungeon!="mt-steel"||floor<1||floor>9||categoryRoll<0||categoryRoll>10000||itemRoll<0||itemRoll>10000{return 0}
 if categoryRoll<=4745||categoryRoll>5620{return 0}
 if itemRoll<=5000{return 86};return 92
}
