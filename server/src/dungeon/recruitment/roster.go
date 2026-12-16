package recruitment

import (
	"fmt"
	"sort"
	"strings"
	"unicode"
	"unicode/utf8"

	"github.com/saitamOsirb/mondria-explorers-of-destiny/server/src/dungeon/combatdata"
	"github.com/saitamOsirb/mondria-explorers-of-destiny/server/src/dungeon/friendarea"
	"github.com/saitamOsirb/mondria-explorers-of-destiny/server/src/dungeon/iq"
	"github.com/saitamOsirb/mondria-explorers-of-destiny/server/src/dungeon/items"
	"github.com/saitamOsirb/mondria-explorers-of-destiny/server/src/dungeon/progression"
	"github.com/saitamOsirb/mondria-explorers-of-destiny/server/src/dungeon/tactics"
)

// Member captures permanent identity and combat data; a wild actor is not a
// permanent recruit until consolidation. ID is minted by the server, never
// by a join/rename request. Slot is assigned separately by the Friend Area.
type Member struct {
	ID string `json:"id"`
	PMDID int `json:"pmdId"`
	Name string `json:"name"`
	Progress progression.Progress `json:"progress"`
	Moves []combatdata.Slot `json:"moves"`
	PendingMoves []int `json:"pendingMoves,omitempty"`
	DeferredMoves []int `json:"deferredMoves,omitempty"`
	DisabledMoveIDs []int `json:"disabledMoveIds,omitempty"`
	IQ int `json:"iq"`
	HeldSeed string `json:"heldSeed,omitempty"`
	Tactic tactics.ID `json:"tactic,omitempty"` // zero is Together for historical residents
	IQFlags *uint32 `json:"iqFlags,omitempty"` // optional for existing residents
	Role string `json:"role"`
}

type Resident struct {
	Slot int `json:"slot"`
	Member Member `json:"member"`
}

type Roster struct {
	Owned friendarea.Ownership `json:"owned"`
	Residents []Resident `json:"residents"`
}

// Pending recruit and overflow choices are separate from the persistent
// roster. The original game prompts for release at successful dungeon exit,
// not at the eligibility roll. See dungeon_misc.c sub_8068BDC.
type Overflow struct {
	AreaID int `json:"areaId"`
	Required int `json:"required"`
	ReleaseCandidates []string `json:"releaseCandidates"`
}

func ValidNickname(name string) bool {
	if name==""||name!=strings.TrimSpace(name)||utf8.RuneCountInString(name)>10||!utf8.ValidString(name){return false}
	for _,r:=range name{if unicode.IsControl(r)||unicode.Is(unicode.Cf,r){return false}}
	return true
}

// Existing Mondria hero/partner names may be up to 16 runes. Preserve
// these saved identities; only newly recruited nicknames use the GBA limit.
func validMemberName(m Member) bool {
	if m.Role=="recruit"{return ValidNickname(m.Name)}
	if m.Name==""||m.Name!=strings.TrimSpace(m.Name)||utf8.RuneCountInString(m.Name)>16||!utf8.ValidString(m.Name){return false}
	for _,r:=range m.Name{if unicode.IsControl(r)||unicode.Is(unicode.Cf,r){return false}}
	return true
}
func validateMember(c *progression.Catalog,m Member)(progression.Species,error){
	if c==nil||m.ID==""||len(m.ID)>128||!validMemberName(m)||m.IQ<1||m.IQ>999||
		(m.Role!="hero"&&m.Role!="companion"&&m.Role!="recruit"){
		return progression.Species{},fmt.Errorf("invalid-recruit-member")
	}
	if !items.ValidHeldSeed(m.HeldSeed){return progression.Species{},fmt.Errorf("invalid-resident-held-seed")}
	if m.IQFlags!=nil { if err:=(iq.State{Points:m.IQ,Flags:*m.IQFlags}).Validate();err!=nil{return progression.Species{},err} }
	p,err:=c.Metadata(m.PMDID,false);if err!=nil{return p,err}
	if _,ok:=friendarea.Lookup(p.FriendArea);!ok{return p,fmt.Errorf("unknown-recruit-friend-area")}
	v:=m.Progress
	if !tactics.Allowed(m.Tactic,v.Level){return p,fmt.Errorf("invalid-resident-tactic")}
	if v.Level<1||v.Level>100||v.Experience<0||v.Experience>progression.ExperienceCap||
		v.MaxHP<1||v.MaxHP>999||v.HP<0||v.HP>v.MaxHP||
		v.Attack<0||v.Attack>255||v.Defense<0||v.Defense>255||
		v.SpecialAttack<0||v.SpecialAttack>255||v.SpecialDefense<0||v.SpecialDefense>255||len(m.Moves)>4{
		return p,fmt.Errorf("invalid-recruit-progress")
	}
	seen:=map[int]bool{}
	for _,move:=range m.Moves{
		if move.MoveID<1||move.MoveID>412||move.MaxPP<1||move.MaxPP>99||move.PP<0||move.PP>move.MaxPP||seen[move.MoveID]{
			return p,fmt.Errorf("invalid-recruit-moves")
		}
		seen[move.MoveID]=true
	}
	disabled:=map[int]bool{}
	for _,id:=range m.DisabledMoveIDs{if !seen[id]||disabled[id]{return p,fmt.Errorf("invalid-resident-disabled-move")};disabled[id]=true}
	for _,queue:=range [][]int{m.PendingMoves,m.DeferredMoves}{if len(queue)>412{return p,fmt.Errorf("invalid-resident-learning-queue")};for _,id:=range queue{if id<1||id>412||seen[id]{return p,fmt.Errorf("invalid-resident-learning-queue")};seen[id]=true}}
	return p,nil
}

func (r Roster) Validate(c *progression.Catalog) error {
	if err:=r.Owned.Validate();err!=nil{return err}
	ids,slots,roles:=map[string]bool{},map[int]bool{},map[string]bool{}
	for _,v:=range r.Residents{
		p,err:=validateMember(c,v.Member);if err!=nil{return err}
		start,end,ok:=friendarea.SlotRange(p.FriendArea)
		if !ok||!r.Owned.Has(p.FriendArea)||v.Slot<start||v.Slot>=end||ids[v.Member.ID]||slots[v.Slot]||
			(v.Member.Role!="recruit"&&roles[v.Member.Role]){
			return fmt.Errorf("invalid-recruit-roster")
		}
		ids[v.Member.ID]=true;slots[v.Slot]=true;roles[v.Member.Role]=true
	}
	return nil
}

func cloneMember(m Member) Member {m.Moves=append([]combatdata.Slot{},m.Moves...);m.PendingMoves=append([]int(nil),m.PendingMoves...);m.DeferredMoves=append([]int(nil),m.DeferredMoves...);m.DisabledMoveIDs=append([]int(nil),m.DisabledMoveIDs...);if m.IQFlags!=nil{flags:=*m.IQFlags;m.IQFlags=&flags};return m}

func cloneRoster(r Roster) Roster {
	next:=Roster{Owned:append(friendarea.Ownership{},r.Owned...),Residents:[]Resident{}}
	for _,v:=range r.Residents{next.Residents=append(next.Residents,Resident{Slot:v.Slot,Member:cloneMember(v.Member)})}
	return next
}

// Offer records a server-authorized successful ordinary recruitment roll.
// A scene actor is never inferred from this object; the caller must spawn the
// actual team entity before recording acceptance in the expedition snapshot.
type Offer struct {
	Member Member `json:"member"`
	AreaID int `json:"areaId"`
}

func MakeOffer(c *progression.Catalog,m Member,e Eligibility,leaderLevel int,bow bool,roll int)(*Offer,error){
	p,err:=validateMember(c,m);if err!=nil{return nil,err}
	if m.Role!="recruit"{return nil,fmt.Errorf("invalid-recruit-role")}
	d,err:=Evaluate(p,e,leaderLevel,bow);if err!=nil{return nil,err}
	ok,err:=Roll(d,roll);if err!=nil||!ok{return nil,err}
	return &Offer{Member:cloneMember(m),AreaID:p.FriendArea},nil
}

// AcceptOffer models the ownership grant in MonsterJoinSequence_Async.
// The actual team actor spawn is a separate required runtime operation.
// A declined offer cannot grant an area or create a member.
func AcceptOffer(c *progression.Catalog,owned friendarea.Ownership,offer Offer,accept bool,nickname string)(friendarea.Ownership,*Member,error){
	p,err:=validateMember(c,offer.Member);if err!=nil{return nil,nil,err}
	if offer.Member.Role!="recruit"||p.FriendArea!=offer.AreaID{return nil,nil,fmt.Errorf("invalid-recruit-offer")}
	if err:=owned.Validate();err!=nil{return nil,nil,err}
	if !accept{return append(friendarea.Ownership{},owned...),nil,nil}
	if !owned.Has(p.FriendArea)&&!p.FriendAreaException{return nil,nil,fmt.Errorf("missing-recruit-friend-area")}
	m:=cloneMember(offer.Member)
	if nickname!=""{
		if !ValidNickname(nickname){return nil,nil,fmt.Errorf("invalid-recruit-nickname")}
		m.Name=nickname
	}
	next,err:=owned.Grant(p.FriendArea)
	if err!=nil{return nil,nil,err}
	return next,&m,nil
}

// PlanConsolidation groups surviving temporary recruits by their permanent
// area. Failed exits do not retain newly recruited members. No resident is
// silently discarded, even when the area is full.
func PlanConsolidation(c *progression.Catalog,r Roster,survivors []Member,successful bool)([]Overflow,error){
	if err:=r.Validate(c);err!=nil{return nil,err}
	if !successful{return []Overflow{},nil}
	if len(survivors)>MaxMembers{return nil,fmt.Errorf("invalid-recruit-survivors")}
	groups:=map[int][]Member{}
	ids:=map[string]bool{}
	for _,v:=range r.Residents{
		p,_:=c.Metadata(v.Member.PMDID,false);groups[p.FriendArea]=append(groups[p.FriendArea],v.Member);ids[v.Member.ID]=true
	}
	for _,m:=range survivors{
		p,err:=validateMember(c,m);if err!=nil{return nil,err}
		if m.Role!="recruit"||m.Progress.HP<=0||ids[m.ID]||!r.Owned.Has(p.FriendArea){return nil,fmt.Errorf("invalid-recruit-survivor")}
		ids[m.ID]=true;groups[p.FriendArea]=append(groups[p.FriendArea],m)
	}
	out:=[]Overflow{}
	for _,a:=range friendarea.All(){
		members:=groups[a.ID]
		if len(members)<=a.Capacity{continue}
		row:=Overflow{AreaID:a.ID,Required:len(members)-a.Capacity,ReleaseCandidates:[]string{}}
		for _,m:=range members{if m.Role=="recruit"{row.ReleaseCandidates=append(row.ReleaseCandidates,m.ID)}}
		if len(row.ReleaseCandidates)<row.Required{return nil,fmt.Errorf("protected-roster-overflow")}
		out=append(out,row)
	}
	return out,nil
}

// Consolidate requires the precise release selection for every overfull area.
// The caller must persist the resulting roster and terminal expedition state
// atomically; repeat requests are rejected by the expedition revision fence.
func Consolidate(c *progression.Catalog,r Roster,survivors []Member,successful bool,release []string)(Roster,error){
	plan,err:=PlanConsolidation(c,r,survivors,successful);if err!=nil{return Roster{},err}
	if !successful{
		if len(release)!=0{return Roster{},fmt.Errorf("unexpected-recruit-release")}
		return cloneRoster(r),nil
	}
	selection:=map[string]bool{}
	for _,id:=range release{if selection[id]{return Roster{},fmt.Errorf("duplicate-recruit-release")};selection[id]=true}
	used:=0
	for _,row:=range plan{
		n:=0;for _,id:=range row.ReleaseCandidates{if selection[id]{n++}}
		if n!=row.Required{return Roster{},fmt.Errorf("recruit-release-required")}
		used+=n
	}
	if used!=len(selection){return Roster{},fmt.Errorf("unexpected-recruit-release")}
	next:=Roster{Owned:append(friendarea.Ownership{},r.Owned...),Residents:[]Resident{}}
	occupied:=[]int{}
	for _,v:=range r.Residents{
		if selection[v.Member.ID]{continue}
		next.Residents=append(next.Residents,Resident{Slot:v.Slot,Member:cloneMember(v.Member)});occupied=append(occupied,v.Slot)
	}
	for _,m:=range survivors{
		if selection[m.ID]{continue}
		p,_:=c.Metadata(m.PMDID,false)
		slot,ok,err:=friendarea.FirstFreeSlot(next.Owned,p.FriendArea,occupied)
		if err!=nil{return Roster{},err};if !ok{return Roster{},fmt.Errorf("recruit-area-full")}
		next.Residents=append(next.Residents,Resident{Slot:slot,Member:cloneMember(m)});occupied=append(occupied,slot)
	}
	sort.Slice(next.Residents,func(i,j int)bool{return next.Residents[i].Slot<next.Residents[j].Slot})
	return next,next.Validate(c)
}
