// Package recruitment contains the original ordinary recruitment eligibility
// and thousandths roll. It is intentionally separate from the join sequence,
// dungeon actors and persistent Friend Area roster.
// Reference pret/pmd-red@69fd3c11cb8d90fc727984344ef5f3e90226f2c8:
// src/dungeon_damage.c, src/dungeon_mon_recruit.c, src/event_flag.c,
// src/dungeon_config.c, include/constants/{global,monster}.h.
package recruitment

import (
	"fmt"
	"github.com/saitamOsirb/mondria-explorers-of-destiny/server/src/dungeon/progression"
)

const MaxMembers = 4
const MaxBodySize = 6

// StoryAllowsRecruitment is QUEST_CAN_RECRUIT's SCENARIO_MAIN > (5,0).
// Mondria's campaign checkpoint numbers are NOT these native scenario values.
func StoryAllowsRecruitment(main, sub int) bool {
	return main>5 || main==5 && sub>0
}

func Threshold(rate, level int, friendBow bool) (int,error) {
	if rate < -999 || rate > 1000 || level<1 || level>100 {return 0,fmt.Errorf("invalid-red-recruit-input")}
	if rate == -999 {return 0,nil}
	bonus:=0
	switch {
	case level>=90: bonus=240
	case level>=80: bonus=175
	case level>=70: bonus=150
	case level>=60: bonus=125
	case level>=50: bonus=100
	case level>=40: bonus=75
	case level>=30: bonus=50
	}
	if friendBow{bonus+=100}
	return max(0,min(1000,rate+bonus)),nil
}

type Eligibility struct {
	// All these fields must be derived from trusted server state. Fixed-room
	// and scripted join exceptions are deliberately outside this ordinary path.
	DungeonEnabled bool
	StoryEnabled bool
	RecruitmentSuppressed bool
	LeaderKO bool
	Adjacent bool
	VisibleToTarget bool
	CutsceneComplete bool
	ClientPokemon bool
	ExcludedBehavior bool
	OutOnRescue bool
	FriendAreaOwned bool
	AlreadyRecruited bool
	BodySizes []int
	OccupiedRosterSlots int
	OccupiedEntitySlots int
}

type Decision struct {
	Eligible bool
	Threshold int
	Reason string
}

// Evaluate ports the eligibility checks without consuming RNG. Profile is the
// source species record (internal PMD ID); apparent body size must be resolved
// separately before special transformations are supported.
func Evaluate(profile progression.Species, e Eligibility, level int, friendBow bool)(Decision,error){
	chance,err:=Threshold(profile.RecruitRate,level,friendBow)
	if err!=nil{return Decision{},err}
	if profile.PMDID<1||profile.PMDID>419||profile.BodySize<1||profile.BodySize>6||
		e.OccupiedRosterSlots<0||e.OccupiedRosterSlots>4||e.OccupiedEntitySlots<0||e.OccupiedEntitySlots>4||len(e.BodySizes)>4{
		return Decision{},fmt.Errorf("invalid-red-recruit-state")
	}
	size:=0
	for _,n:=range e.BodySizes{if n<1||n>6{return Decision{},fmt.Errorf("invalid-red-body-size")};size+=n}
	if size>6||len(e.BodySizes)!=e.OccupiedEntitySlots{return Decision{},fmt.Errorf("invalid-red-team-capacity")}
	block:=func(reason string)(Decision,error){return Decision{Reason:reason},nil}
	if !e.DungeonEnabled||!e.StoryEnabled||e.RecruitmentSuppressed{return block("locked")}
	if !e.LeaderKO||!e.Adjacent||!e.VisibleToTarget{return block("attacker")}
	if !e.CutsceneComplete||e.ClientPokemon||e.ExcludedBehavior{return block("target")}
	switch profile.PMDID {
	case 408,409,417,418,419:return block("special-join")
	case 151:if e.OutOnRescue{return block("special-join")}
	case 144,145,146,268,269,270,405,406,407,412,413,414:
		if e.AlreadyRecruited{return block("unique")}
	}
	if !profile.FriendAreaException&&!e.FriendAreaOwned{return block("friend-area")}
	if e.OccupiedRosterSlots>=MaxMembers||e.OccupiedEntitySlots>=MaxMembers||size+profile.BodySize>MaxBodySize{return block("capacity")}
	if chance==0{return block("rate")}
	return Decision{Eligible:true,Threshold:chance},nil
}

// Roll accepts only an already-derived eligibility decision and server RNG.
func Roll(d Decision, roll int)(bool,error){
	if roll<0||roll>=1000||d.Threshold<0||d.Threshold>1000{return false,fmt.Errorf("invalid-red-recruit-roll")}
	return d.Eligible&&roll<d.Threshold,nil
}
