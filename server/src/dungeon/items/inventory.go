package items

import "strconv"

// InventorySize is INVENTORY_SIZE in pret/pmd-red@69fd3c11/include/constants/item.h.
// The original Tiny Woods, Thunderwave Cave and Mt. Steel allow all 20 slots
// (data/dungeon/dungeon_data.json). Stacks are a web representation: each
// individual item still occupies a slot.
const InventorySize = 20

func ValidSupply(kind string) bool {
 switch kind {
 case "ration","healing-herb","pp-tonic","oran-berry","pecha-berry","rawst-berry",ReviverSeed,PlainSeed:
  return true
 }
 if len(kind)<7 || kind[:6]!="gummi-" {return false}
 id,err:=strconv.Atoi(kind[6:])
 return err==nil&&id>=86&&id<=102&&kind=="gummi-"+strconv.Itoa(id)
}

// Count rejects malformed or overfull inventory without truncating it.
func Count(bag []Stack,capacity int)(int,bool){
 if capacity<1||capacity>InventorySize{return 0,false}
 count:=0
 seen:=map[string]bool{}
 for _,s:=range bag{
  if !ValidSupply(s.Kind)||s.Quantity<1||s.Quantity>capacity||seen[s.Kind]{return 0,false}
  seen[s.Kind]=true
  count+=s.Quantity
  if count>capacity{return 0,false}
 }
 return count,true
}

type GroundResult struct {
 Bag []Stack `json:"bag"`
 Ground string `json:"ground"`
 Accepted bool `json:"accepted"`
}

// GroundExchange transfers one item. Terrain, tile occupancy and identity
// are verified by the expedition reducer, never supplied by the player.
// Source: dungeon_action_handler.c HandlePlaceItemAction_Async,
// sub_8066E14 (switch with item on ground), HandlePickUpPlayerAction_Async.
func GroundExchange(bag []Stack,ground,action,kind string,capacity int) GroundResult {
 rejected:=GroundResult{copyBag(bag),ground,false}
 count,ok:=Count(bag,capacity)
 if !ok||(ground!=""&&!ValidSupply(ground)){return rejected}
 next:=copyBag(bag)
 switch action {
 case "pickup-item":
  if ground==""||kind!=""||count>=capacity{return rejected}
  return GroundResult{add(next,ground),"",true}
 case "drop-item":
  if ground!=""||!ValidSupply(kind){return rejected}
  next,ok=remove(next,kind)
  if !ok{return rejected}
  return GroundResult{next,kind,true}
 case "swap-item":
  if ground==""||ground==kind||!ValidSupply(kind){return rejected}
  next,ok=remove(next,kind)
  if !ok{return rejected}
  return GroundResult{add(next,ground),kind,true}
 }
 return rejected
}
