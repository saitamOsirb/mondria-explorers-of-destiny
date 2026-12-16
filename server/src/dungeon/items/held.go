// Package items ports the supported non-sticky held-item subset.
// Sources: pret/pmd-red@69fd3c11, include/constants/item.h,
// dungeon_action_handler.c HandleGiveItemAction_Async / HandleTakeItemAction_Async,
// dungeon_damage.c (IQ_ITEM_MASTER, held Reviver Seed before the bag).
package items

const (
 ReviverSeed = "reviver-seed"
 PlainSeed = "plain-seed"
)

type Stack struct {
 Kind string `json:"kind"`
 Quantity int `json:"quantity"`
}

type HeldResult struct {
 Bag []Stack `json:"bag"`
 Held string `json:"held"`
 Accepted bool `json:"accepted"`
}

func ValidHeldSeed(kind string) bool { return kind==""||kind==ReviverSeed||kind==PlainSeed }

func copyBag(bag []Stack) []Stack {return append([]Stack{},bag...)}
func add(bag []Stack,kind string) []Stack {
 for i:=range bag {if bag[i].Kind==kind{bag[i].Quantity++;return bag}}
 return append(bag,Stack{kind,1})
}
func remove(bag []Stack,kind string)([]Stack,bool){
 for i,s:=range bag {if s.Kind==kind&&s.Quantity>0{
  if s.Quantity==1{return append(bag[:i],bag[i+1:]...),true}
  bag[i].Quantity--;return bag,true
 }}
 return bag,false
}

// Exchange moves one owned seed into the single held slot (give/swap), or
// returns it to the bag (take). The caller supplies the existing pilot capacity.
func Exchange(bag []Stack,held,kind string,capacity int) HeldResult {
 rejected:=HeldResult{copyBag(bag),held,false}
 if _,ok:=Count(bag,capacity);!ok||!ValidHeldSeed(held)||!ValidHeldSeed(kind)||kind==held{return rejected}
 next:=copyBag(bag)
 if kind!=""{
  var ok bool
  next,ok=remove(next,kind);if !ok{return rejected}
 }
 if held!=""{
  count:=0;for _,s:=range next{count+=s.Quantity}
  if count>=capacity{return rejected}
  next=add(next,held)
 }
 return HeldResult{next,kind,true}
}

// Revive only when Item Master is enabled. A held seed takes priority;
// replace it in place, never move the consumed seed into the bag.
func Revive(bag []Stack,held string,itemMaster bool) HeldResult {
 rejected:=HeldResult{copyBag(bag),held,false}
 if _,ok:=Count(bag,InventorySize);!ok||!itemMaster||!ValidHeldSeed(held){return rejected}
 if held==ReviverSeed{return HeldResult{copyBag(bag),PlainSeed,true}}
 next,ok:=remove(copyBag(bag),ReviverSeed)
 if !ok{return rejected}
 return HeldResult{add(next,PlainSeed),held,true}
}
