package friendarea

import (
	"fmt"
	"sort"

	"github.com/saitamOsirb/mondria-explorers-of-destiny/server/src/dungeon/progression"
)

// Ownership is separate from the roster. Creating the original leader and
// partner grants their respective areas (pokemon.c). The other scripted grants
// must be committed by the actual Wigglytuff introduction, not a dungeon clear.
type Ownership []int

func (owned Ownership) Has(id int) bool {
	for _,v:=range owned {if v==id{return true}}
	return false
}

func (owned Ownership) Grant(id int) (Ownership,error) {
	if _,ok:=Lookup(id);!ok{return nil,fmt.Errorf("unknown-friend-area-%d",id)}
	if err:=owned.Validate();err!=nil{return nil,err}
	next:=append(Ownership{},owned...)
	if !owned.Has(id){next=append(next,id);sort.Ints(next)}
	return next,nil
}

func (owned Ownership) Validate() error {
	last:=0
	for _,id:=range owned {
		if _,ok:=Lookup(id);!ok||id<=last{return fmt.Errorf("invalid-friend-area-ownership")}
		last=id
	}
	return nil
}

func StarterAreas(c *progression.Catalog, heroDex,partnerDex int)(Ownership,error){
	if c==nil{return nil,fmt.Errorf("missing-red-species-catalog")}
	owned:=Ownership{}
	for _,id:=range []int{heroDex,partnerDex}{
		p,err:=c.Metadata(id,true);if err!=nil{return nil,err}
		owned,err=owned.Grant(p.FriendArea);if err!=nil{return nil,err}
	}
	return owned,nil
}

// ShopContext is trusted campaign state, not a client command. Recruitment
// quest and shop introduction are separate gates. Postgame goods are gated
// independently. The current campaign does not yet issue the intro receipt.
type ShopContext struct {
	IntroductionComplete bool
	Postgame bool
}

func (s ShopContext) CanBuy(a Area) bool {
	return s.IntroductionComplete && (a.Method=="story-shop"||a.Method=="postgame-shop"&&s.Postgame)
}

// Buy is a pure transition. Persist both outputs in one transaction; a repeated
// purchase never charges twice. Gift and Wonder Mail areas cannot be purchased.
func Buy(owned Ownership, money,id int, shop ShopContext)(Ownership,int,string,error){
	if err:=owned.Validate();err!=nil{return nil,money,"",err}
	if money<0||money>99999{return nil,money,"",fmt.Errorf("invalid-team-money")}
	a,ok:=Lookup(id)
	if !ok{return owned,money,"unknown",nil}
	if owned.Has(id){return owned,money,"owned",nil}
	if !shop.CanBuy(a){return owned,money,"locked",nil}
	if money<a.Price{return owned,money,"insufficient",nil}
	next,err:=owned.Grant(id)
	if err!=nil{return nil,money,"",err}
	return next,money-a.Price,"purchased",nil
}

// SlotRange mirrors sub_80923D4 and TryAddPokemonToRecruited: each area owns
// a contiguous range of permanent slots. Capacity is not a species-unique count.
func SlotRange(id int)(start,end int,ok bool){
	a,ok:=Lookup(id);if !ok{return 0,0,false}
	for i:=1;i<id;i++{start+=areas[i].Capacity}
	return start,start+a.Capacity,true
}

func FirstFreeSlot(owned Ownership,id int,occupied []int)(int,bool,error){
	if err:=owned.Validate();err!=nil{return 0,false,err}
	start,end,ok:=SlotRange(id)
	if !ok{return 0,false,fmt.Errorf("unknown-friend-area-%d",id)}
	seen:=map[int]bool{}
	_,limit,_:=SlotRange(len(areas)-1)
	for _,slot:=range occupied{
		if slot<0||slot>=limit||seen[slot]{return 0,false,fmt.Errorf("invalid-friend-area-slot")}
		seen[slot]=true
	}
	if !owned.Has(id){return 0,false,nil}
	for slot:=start;slot<end;slot++{if !seen[slot]{return slot,true,nil}}
	return 0,false,nil
}

// MemberRef is a stable permanent roster reference. The current campaign
// projects the two existing saved identities; no synthetic recruit is inserted.
type MemberRef struct {
	Slot int `json:"slot"`
	PMDID int `json:"pmdId"`
	DexID int `json:"speciesId"`
	AreaID int `json:"areaId"`
	Role string `json:"role"`
}

type OwnedArea struct {
	Area
	Occupied int `json:"occupied"`
}

type Preview struct {
	ShopOpen bool `json:"shopOpen"`
	RecruitmentEnabled bool `json:"recruitmentEnabled"`
	Areas []OwnedArea `json:"areas"`
	Members []MemberRef `json:"members"`
}

// StarterPreview recovers exactly the ownership and permanent slots created
// by CreateStarterPokemon. No post-Mt. Steel receipt exists in the current
// campaign; the service and wild recruitment therefore remain closed.
func StarterPreview(c *progression.Catalog, heroDex,partnerDex int)(Preview,error){
	owned,err:=StarterAreas(c,heroDex,partnerDex)
	if err!=nil{return Preview{},err}
	out:=Preview{Areas:[]OwnedArea{},Members:[]MemberRef{}}
	occupied:=[]int{}
	counts:=map[int]int{}
	for i,dex:=range []int{heroDex,partnerDex}{
		p,err:=c.Metadata(dex,true);if err!=nil{return Preview{},err}
		slot,ok,err:=FirstFreeSlot(owned,p.FriendArea,occupied)
		if err!=nil{return Preview{},err}
		if !ok{return Preview{},fmt.Errorf("starter-friend-area-full")}
		role:="hero";if i==1{role="companion"}
		out.Members=append(out.Members,MemberRef{Slot:slot,PMDID:p.PMDID,DexID:p.DexID,AreaID:p.FriendArea,Role:role})
		occupied=append(occupied,slot);counts[p.FriendArea]++
	}
	for _,id:=range owned{a,_:=Lookup(id);out.Areas=append(out.Areas,OwnedArea{Area:a,Occupied:counts[id]})}
	return out,nil
}
