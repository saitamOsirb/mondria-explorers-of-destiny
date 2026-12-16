package recruitment

import (
 "fmt"
 "github.com/saitamOsirb/mondria-explorers-of-destiny/server/src/dungeon/progression"
)

// DeparturePlan is a server-owned preparation, not a dungeon actor snapshot.
// Original story leader and partner cannot stand by before leader changes
// are unlocked (friend_area_action_menu.c sub_8027D9C).
// Native body-size limit: pokemon.c sub_808D750; per-dungeon admission:
// data/dungeon/dungeon_data.json, pret/pmd-red@69fd3c11.
type DepartureCandidate struct {
 ID string `json:"id"`
 DexID int `json:"dexId"`
 BodySize int `json:"bodySize"`
 Eligible bool `json:"eligible"`
}
type DeparturePlan struct {
 SelectedID string `json:"selectedId"`
 Members int `json:"members"`
 BodySize int `json:"bodySize"`
 MaxMembers int `json:"maxMembers"`
 MaxBodySize int `json:"maxBodySize"`
 CombatReady bool `json:"combatReady"`
 Candidates []DepartureCandidate `json:"candidates"`
}

func (s TeamState) departure(c *progression.Catalog,selected string,dungeonID int)(DeparturePlan,error){
 rule,ok:=Dungeon(dungeonID)
 if !ok{return DeparturePlan{},fmt.Errorf("unknown-departure-dungeon")}
 out:=DeparturePlan{SelectedID:selected,Members:len(s.Starters),MaxMembers:rule.EntryMaxMembers,MaxBodySize:MaxBodySize,Candidates:[]DepartureCandidate{}}
 for _,m:=range s.Starters {
  p,err:=c.Metadata(m.PMDID,false);if err!=nil{return DeparturePlan{},err}
  out.BodySize+=p.BodySize
 }
 if out.Members>out.MaxMembers||out.BodySize>MaxBodySize{return DeparturePlan{},fmt.Errorf("starter-team-exceeds-dungeon-limit")}
 found:=selected==""
 baseSize:=out.BodySize
 for _,r:=range s.Reserves{
  p,err:=c.Metadata(r.Member.PMDID,false);if err!=nil{return DeparturePlan{},err}
  eligible:=s.Introduction==3&&len(s.Starters)+1<=rule.EntryMaxMembers&&baseSize+p.BodySize<=MaxBodySize&&r.Member.Progress.HP>0
  out.Candidates=append(out.Candidates,DepartureCandidate{ID:r.Member.ID,DexID:p.DexID,BodySize:p.BodySize,Eligible:eligible})
  if r.Member.ID==selected{
   if !eligible{return DeparturePlan{},fmt.Errorf("departure-reserve-ineligible")}
   found=true;out.Members++;out.BodySize+=p.BodySize
  }
 }
 if !found{return DeparturePlan{},fmt.Errorf("departure-reserve-not-found")}
 // The combat pilot accepts only species with an integrated PMD profile.
 out.CombatReady=selected==""
 if selected!=""{for _,r:=range s.Reserves{if r.Member.ID==selected&&SupportedDeparture(r.Member.PMDID){out.CombatReady=true}}}
 return out,nil
}

func (s TeamState) Departure(c *progression.Catalog,hero,partner,dungeonID int)(DeparturePlan,error){
 if err:=s.Validate(c,hero,partner);err!=nil{return DeparturePlan{},err}
 return s.departure(c,s.DepartureReserveID,dungeonID)
}

// PlanDeparture validates a requested stable resident identity against the
// authoritative roster. It does not copy client-supplied HP, moves or stats.
func (s TeamState) PlanDeparture(c *progression.Catalog,hero,partner,dungeonID int,id string)(TeamState,DeparturePlan,error){
 if err:=s.Validate(c,hero,partner);err!=nil{return s,DeparturePlan{},err}
 if s.Introduction!=3{return s,DeparturePlan{},fmt.Errorf("departure-plan-locked")}
 plan,err:=s.departure(c,id,dungeonID);if err!=nil{return s,DeparturePlan{},err}
 next:=s;next.DepartureReserveID=id
 return next,plan,nil
}
