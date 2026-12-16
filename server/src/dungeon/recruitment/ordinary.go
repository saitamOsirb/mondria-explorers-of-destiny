package recruitment

import (
 "fmt"
 "github.com/saitamOsirb/mondria-explorers-of-destiny/server/src/dungeon/friendarea"
 "github.com/saitamOsirb/mondria-explorers-of-destiny/server/src/dungeon/progression"
)

// Ordinary pilot: verified native spawns in Thunderwave Cave, with existing
// PMD animation sheets. Magnemite remains the scripted resident. No invented
// spawn table or recruitment rates. Source: pret/pmd-red@69fd3c11,
// monster_data.json, dungeon_damage.c, dungeon_mon_recruit.c.
func OrdinarySpecies(id int) (string,bool) {
 switch id {case 19:return "Rattata",true;case 29:return "Nidoran♀",true;case 100:return "Voltorb",true}
 return "",false
}
func SupportedDeparture(id int)bool{_,ok:=OrdinarySpecies(id);return id==81||ok}

// Admission is a private snapshot of the owner-locked roster at departure.
// Area capacity includes starter slots. The pilot reserves space before the
// offer instead of presenting the native overflow-release dialogue at exit.
type Admission struct {
 Owned friendarea.Ownership `json:"owned"`
 Free map[int]int `json:"free"`
 Species []int `json:"species"`
}
func (s TeamState) OrdinaryAdmission(c *progression.Catalog,hero,partner int,assets []int)(Admission,error){
 if err:=s.Validate(c,hero,partner);err!=nil{return Admission{},err}
 out:=Admission{Owned:append(friendarea.Ownership{},s.Owned...),Free:map[int]int{},Species:[]int{}}
 if s.Introduction!=3{return out,nil}
 for _,id:=range s.Owned{a,_:=friendarea.Lookup(id);out.Free[id]=a.Capacity}
 for _,m:=range s.Starters{out.Free[m.AreaID]--}
 for _,r:=range s.Reserves{p,err:=c.Metadata(r.Member.PMDID,false);if err!=nil{return Admission{},err};out.Free[p.FriendArea]--}
 for _,id:=range []int{19,29,100}{
  for _,v:=range assets{if v==id{out.Species=append(out.Species,id);break}}
 }
 return out,nil
}

// OfferFromDefeat evaluates the original ordinary roll in Go. Its input is
// produced by the authoritative reducer, never by a WebSocket payload.
func OfferFromDefeat(c *progression.Catalog,a Admission,m Member,e Eligibility,temporaryInArea,leaderLevel,roll int)(*Offer,error){
 name,ok:=OrdinarySpecies(m.PMDID);if !ok{return nil,nil}
 allowed:=false;for _,id:=range a.Species{if id==m.PMDID{allowed=true}}
 if !allowed{return nil,nil}
 if err:=a.Owned.Validate();err!=nil{return nil,err}
 p,err:=c.Metadata(m.PMDID,false);if err!=nil{return nil,err}
 if temporaryInArea<0||temporaryInArea>2{return nil,fmt.Errorf("invalid-temporary-recruit-count")}
 if !a.Owned.Has(p.FriendArea)||a.Free[p.FriendArea]<=temporaryInArea{return nil,nil}
 m.Name=name;m.Role="recruit";m.IQ=1
 e.FriendAreaOwned=true
 return MakeOffer(c,m,e,leaderLevel,false,roll)
}

type ExpeditionResident struct {
 Member Member `json:"member"`
 Temporary bool `json:"temporary,omitempty"`
}

// SettleExpedition preserves the starting residents and allocates genuine
// free native slots for surviving new recruits. The caller writes this in
// the same transaction as the successful exit. No client-supplied stats.
func (s TeamState) SettleExpedition(c *progression.Catalog,hero,partner int,actors []ExpeditionResident)(TeamState,error){
 if err:=s.Validate(c,hero,partner);err!=nil{return s,err}
 if s.Introduction!=3||len(actors)>2{return s,fmt.Errorf("invalid-expedition-roster")}
 next:=s;next.Reserves=append([]Resident{},s.Reserves...)
 occupied:=[]int{};ids:=map[string]bool{}
 for _,v:=range s.Starters{occupied=append(occupied,v.Slot)}
 for _,v:=range s.Reserves{occupied=append(occupied,v.Slot);ids[v.Member.ID]=true}
 seen:=map[string]bool{}
 for _,actor:=range actors{
  m:=cloneMember(actor.Member)
  if seen[m.ID]{return s,fmt.Errorf("duplicate-expedition-member")};seen[m.ID]=true
  p,err:=validateMember(c,m);if err!=nil{return s,err}
  if !SupportedDeparture(m.PMDID)||m.Role!="recruit"||!s.Owned.Has(p.FriendArea){return s,fmt.Errorf("invalid-expedition-member")}
  alive:=m.Progress.HP>0
  m.Progress.HP=m.Progress.MaxHP
  for i:=range m.Moves{m.Moves[i].PP=m.Moves[i].MaxPP}
  if actor.Temporary{
   if _,ok:=OrdinarySpecies(m.PMDID);!ok||ids[m.ID]{return s,fmt.Errorf("invalid-new-recruit")}
   if !alive{continue}
   slot,ok,err:=friendarea.FirstFreeSlot(s.Owned,p.FriendArea,occupied);if err!=nil{return s,err};if !ok{return s,fmt.Errorf("recruit-area-full")}
   occupied=append(occupied,slot);ids[m.ID]=true
   next.Reserves=append(next.Reserves,Resident{Slot:slot,Member:m})
   continue
  }
  found:=false
  for i,row:=range s.Reserves{
   if row.Member.ID!=m.ID{continue}
   if m.ID!=s.DepartureReserveID||m.PMDID!=row.Member.PMDID||m.Name!=row.Member.Name||m.IQ!=row.Member.IQ||m.Progress.Level<row.Member.Progress.Level||m.Progress.Experience<row.Member.Progress.Experience{return s,fmt.Errorf("invalid-departure-identity")}
   next.Reserves[i].Member=m;found=true;break
  }
  if !found{return s,fmt.Errorf("departure-resident-not-found")}
 }
 if err:=next.Validate(c,hero,partner);err!=nil{return s,err}
 return next,nil
}
