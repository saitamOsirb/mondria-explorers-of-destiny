// Original IQ thresholds, exclusive groups and default skills.
// pret/pmd-red@69fd3c11cb8d90fc727984344ef5f3e90226f2c8: constants/iq_skill.h,
// dungeon_data.c gReqIQSkillPts, pokemon_3.c SetIQSkill/SetDefaultIQSkills.
package iq

import "fmt"

type Skill struct {
	ID int `json:"id"`
	Required int `json:"required"`
	Group int `json:"group"`
	Symbol string `json:"symbol"`
}
var skills = [...]Skill{
	{0, 9999, 9999, "IQ_NONE"},
	{1, 105, 4, "IQ_TYPE_ADVANTAGE_MASTER"},
	{2, 1, 1, "IQ_ITEM_CATCHER"},
	{3, 1, 2, "IQ_COURSE_CHECKER"},
	{4, 500, 4, "IQ_SURE_HIT_ATTACKER"},
	{5, 100, 4, "IQ_QUICK_DODGER"},
	{6, 2, 6, "IQ_PP_CHECKER"},
	{7, 40, 7, "IQ_NONTRAITOR"},
	{8, 25, 8, "IQ_STATUS_CHECKER"},
	{9, 200, 9, "IQ_EXP_GO_GETTER"},
	{10, 10, 9, "IQ_EFFICIENCY_EXPERT"},
	{11, 125, 9, "IQ_WEAK_TYPE_PICKER"},
	{12, 400, 10, "IQ_ALL_TERRAIN_HIKER"},
	{13, 990, 10, "IQ_SUPER_MOBILE"},
	{14, 140, 11, "IQ_TRAP_AVOIDER"},
	{15, 800, 11, "IQ_HOUSE_AVOIDER"},
	{16, 250, 14, "IQ_ENERGY_SAVER"},
	{17, 160, 14, "IQ_NONSLEEPER"},
	{18, 70, 14, "IQ_SELF_CURER"},
	{19, 600, 16, "IQ_TRAP_SEER"},
	{20, 300, 16, "IQ_LAVA_EVADER"},
	{21, 1, 9, "IQ_DEDICATED_TRAVELER"},
	{22, 1, 17, "IQ_ITEM_MASTER"},
	{23, 1, 6, "IQ_EXCLUSIVE_MOVE_USER"},
}

const (
	DedicatedTraveler = 21
	ExclusiveMoveUser = 23
)

type State struct {
	Points int `json:"points"`
	Flags uint32 `json:"flags"`
}

func Default() State { return State{Points:1,Flags:1<<2|1<<3|1<<22} }

func (s State) Validate() error {
	if s.Points<1||s.Points>999||s.Flags&^uint32(0xfffffe)!=0{return fmt.Errorf("invalid-iq-state")}
	groups:=map[int]bool{}
	for _,v:=range skills[1:] {
		if s.Enabled(v.ID){
			if s.Points<v.Required||groups[v.Group]{return fmt.Errorf("invalid-iq-skill-group")}
			groups[v.Group]=true
		}
	}
	return nil
}

func (s State) Enabled(id int) bool {
	return id>0&&id<len(skills)&&s.Flags&(1<<id)!=0
}

type Choice struct {
	Skill
	Enabled bool `json:"enabled"`
	// Only these effects currently have explicit gameplay consumers.
	Integrated bool `json:"integrated"`
}

func (s State) Choices() ([]Choice,error) {
	if err:=s.Validate();err!=nil{return nil,err}
	out:=[]Choice{}
	for _,v:=range skills[1:]{
		if s.Points>=v.Required{out=append(out,Choice{v,s.Enabled(v.ID),Integrated("hero",v.ID)||Integrated("companion",v.ID)})}
	}
	return out,nil
}

// Set matches the native exclusive groups; a newly unlocked skill is not
// automatically enabled. The caller validates ownership/revision separately.
func (s State) Set(id int,enabled bool)(State,bool,error){
	if err:=s.Validate();err!=nil{return s,false,err}
	if id<=0||id>=len(skills)||s.Points<skills[id].Required||s.Enabled(id)==enabled{return s,false,nil}
	if enabled{
		for _,v:=range skills[1:]{if v.Group==skills[id].Group{s.Flags &^=1<<v.ID}}
		s.Flags|=1<<id
	}else{s.Flags &^=1<<id}
	return s,true,s.Validate()
}
