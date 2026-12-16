package recruitment

import (
	"fmt"
	"reflect"

	"github.com/saitamOsirb/mondria-explorers-of-destiny/server/src/dungeon/combatdata"
	"github.com/saitamOsirb/mondria-explorers-of-destiny/server/src/dungeon/friendarea"
	"github.com/saitamOsirb/mondria-explorers-of-destiny/server/src/dungeon/progression"
)

// TeamState is the permanent area/roster state of one campaign.
// Starter combat progression stays in the existing expedition snapshot:
// these references never duplicate the authoritative HP, EXP or moves.
// Source of the scripted grants: pret/pmd-red@69fd3c1,
// ground_data_t01p01_station.h s_gs1_g9_s0_lives0_dlg0, ground_script.c.
type TeamState struct {
	Version int `json:"version"`
	SpeciesDigest string `json:"speciesDigest"`
	Owned friendarea.Ownership `json:"owned"`
	Starters []friendarea.MemberRef `json:"starters"`
	Reserves []Resident `json:"reserves"`
	DepartureReserveID string `json:"departureReserveId,omitempty"` // prepared third member; not yet a combat actor
	Introduction int `json:"introduction"` // 0: not started, 1: two gifts, 2: Magnemite, 3: scene ended
}

func NewTeamState(c *progression.Catalog, hero, partner int)(TeamState,error){
	p,err:=friendarea.StarterPreview(c,hero,partner)
	if err!=nil{return TeamState{},err}
	owned:=friendarea.Ownership{}
	for _,a:=range p.Areas{owned=append(owned,a.ID)}
	return TeamState{Version:1,SpeciesDigest:c.Digest(),Owned:owned,Starters:p.Members,Reserves:[]Resident{}},nil
}

func (s TeamState) Validate(c *progression.Catalog,hero,partner int)error{
	if c==nil||s.Version!=1||s.SpeciesDigest!=c.Digest()||s.Introduction<0||s.Introduction>3{return fmt.Errorf("invalid-team-state-header")}
	base,err:=NewTeamState(c,hero,partner);if err!=nil{return err}
	if !reflect.DeepEqual(s.Starters,base.Starters){return fmt.Errorf("invalid-team-starters")}
	if err:=s.Owned.Validate();err!=nil{return err}
	for _,id:=range base.Owned{if !s.Owned.Has(id){return fmt.Errorf("missing-starter-area")}}
	if err:=(Roster{Owned:s.Owned,Residents:s.Reserves}).Validate(c);err!=nil{return err}
	used:=map[int]bool{}
	for _,v:=range s.Starters{used[v.Slot]=true}
	for _,v:=range s.Reserves{
		if v.Member.Role!="recruit"||used[v.Slot]{return fmt.Errorf("invalid-team-reserve-slot")}
		used[v.Slot]=true
	}
	if s.DepartureReserveID!="" {
		if s.Introduction!=3{return fmt.Errorf("departure-plan-locked")}
		if _,err:=s.departure(c,s.DepartureReserveID,2);err!=nil{return err}
	}
	if s.Introduction==0&&(!reflect.DeepEqual(s.Owned,base.Owned)||len(s.Reserves)!=0){return fmt.Errorf("unexpected-pre-introduction-grant")}
	if s.Introduction>=1&&(!s.Owned.Has(12)||!s.Owned.Has(18)){return fmt.Errorf("missing-story-gift-areas")}
	if s.Introduction>=2&&!s.Owned.Has(41){return fmt.Errorf("missing-story-power-plant")}
	// At the exact join checkpoint Magnemite must exist. Later story may
	// explicitly allow dismissal, so do not recreate it on subsequent loads.
	if s.Introduction==2{
		found:=false
		for _,v:=range s.Reserves{if v.Member.ID=="story-magnemite"&&v.Member.PMDID==81{found=true}}
		if !found{return fmt.Errorf("missing-story-magnemite")}
	}
	return nil
}

func (s TeamState) Preview(c *progression.Catalog,hero,partner int)(friendarea.Preview,error){
	if err:=s.Validate(c,hero,partner);err!=nil{return friendarea.Preview{},err}
	// Do not enable wild recruitment until the extra dungeon actors exist.
	// Shop availability is derived independently from the finished introduction.
	out:=friendarea.Preview{ShopOpen:s.Introduction==3,RecruitmentEnabled:false,Areas:[]friendarea.OwnedArea{},Members:append([]friendarea.MemberRef{},s.Starters...)}
	counts:=map[int]int{}
	for _,v:=range s.Starters{counts[v.AreaID]++}
	for _,v:=range s.Reserves{
		p,_:=c.Metadata(v.Member.PMDID,false)
		out.Members=append(out.Members,friendarea.MemberRef{Slot:v.Slot,PMDID:p.PMDID,DexID:p.DexID,AreaID:p.FriendArea,Role:"recruit"})
		counts[p.FriendArea]++
	}
	for _,id:=range s.Owned{a,_:=friendarea.Lookup(id);out.Areas=append(out.Areas,friendarea.OwnedArea{Area:a,Occupied:counts[id]})}
	return out,nil
}

// AdvanceIntroduction applies only the server-owned original scene checkpoints.
// The campaign transaction invokes this only at its matching persisted scene
// checkpoint. Repeated receipts cannot duplicate gifts.
func (s TeamState) AdvanceIntroduction(c *progression.Catalog,moves *combatdata.Catalog,hero,partner,expected int,nickname string)(TeamState,bool,error){
	if err:=s.Validate(c,hero,partner);err!=nil{return s,false,err}
	if expected!=s.Introduction||expected<0||expected>=3{return s,false,nil}
	next:=s
	next.Owned=append(friendarea.Ownership{},s.Owned...)
	next.Reserves=append([]Resident{},s.Reserves...)
	switch expected{
	case 0:
		for _,id:=range []int{12,18}{var err error;next.Owned,err=next.Owned.Grant(id);if err!=nil{return s,false,err}}
	case 1:
		if moves==nil||moves.Digests()["species"]!=c.Digest(){return s,false,fmt.Errorf("missing-story-move-catalog")}
		p,err:=c.Metadata(81,false);if err!=nil{return s,false,err}
		if p.DexID!=81||p.FriendArea!=41{return s,false,fmt.Errorf("invalid-story-magnemite-species")}
		name:=nickname;if name==""{name="Magnemite"}
		if !ValidNickname(name){return s,false,fmt.Errorf("invalid-recruit-nickname")}
		next.Owned,err=next.Owned.Grant(41);if err!=nil{return s,false,err}
		occupied:=[]int{}
		for _,v:=range s.Starters{occupied=append(occupied,v.Slot)}
		for _,v:=range s.Reserves{occupied=append(occupied,v.Slot)}
		slot,ok,err:=friendarea.FirstFreeSlot(next.Owned,41,occupied)
		if err!=nil{return s,false,err};if !ok{return s,false,fmt.Errorf("story-magnemite-area-full")}
		slots:=[]combatdata.Slot{}
		for _,v:=range []struct{id,pp int;symbol string}{{83,17,"MOVE_METAL_SOUND"},{154,22,"MOVE_TACKLE"},{188,17,"MOVE_THUNDERSHOCK"}}{
			move,err:=moves.StorySlot(v.id,v.symbol,v.pp)
			if err!=nil{return s,false,err}
			slots=append(slots,move)
		}
		next.Reserves=append(next.Reserves,Resident{Slot:slot,Member:Member{ID:"story-magnemite",PMDID:81,Name:name,Role:"recruit",IQ:1,Moves:slots,
			Progress:progression.Progress{Level:6,Experience:4560,HP:38,MaxHP:38,Stats:progression.Stats{Attack:20,SpecialAttack:18,Defense:20,SpecialDefense:16}}}})
	case 2:
		// The native station advances to (5,4) after the final dialogue.
	}
	next.Introduction++
	if err:=next.Validate(c,hero,partner);err!=nil{return s,false,err}
	return next,true,nil
}

// ReleaseResident removes only a permanent reserve after the introduction.
// The native farewell protects leader and partner. Until ground item return
// is implemented, require retrieval of held seeds before dismissal.
func (s TeamState) ReleaseResident(c *progression.Catalog, hero, partner int, id string) (TeamState, bool, error) {
 if err:=s.Validate(c,hero,partner);err!=nil{return s,false,err}
 if s.Introduction!=3||id==""||len(id)>128{return s,false,fmt.Errorf("resident-release-locked")}
 next:=s
 next.Reserves=make([]Resident,0,len(s.Reserves))
 found:=false
 for _,row:=range s.Reserves{
  if row.Member.ID==id{if row.Member.HeldSeed!=""{return s,false,fmt.Errorf("resident-held-item-return-required")};found=true;continue}
  next.Reserves=append(next.Reserves,row)
 }
 if !found{return s,false,nil}
 if next.DepartureReserveID==id{next.DepartureReserveID=""}
 if err:=next.Validate(c,hero,partner);err!=nil{return s,false,err}
 return next,true,nil
}
