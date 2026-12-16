package items_test

import (
 "reflect"
 "testing"
 "github.com/saitamOsirb/mondria-explorers-of-destiny/server/src/dungeon/items"
)

func TestGroundInventory(t *testing.T){
 if items.InventorySize!=20{t.Fatal("native capacity")}
 bag:=[]items.Stack{{Kind:"ration",Quantity:19},{Kind:"reviver-seed",Quantity:1}}
 for _,tc:=range []struct{ground,action,kind string}{
  {"plain-seed","pickup-item",""},
  {"plain-seed","drop-item","ration"},
  {"","drop-item","gummi-86"},
  {"","swap-item","ration"},
  {"ration","swap-item","ration"},
  {"","drop-item","invalid"},
 }{
  r:=items.GroundExchange(bag,tc.ground,tc.action,tc.kind,items.InventorySize)
  if r.Accepted||r.Ground!=tc.ground||!reflect.DeepEqual(r.Bag,bag){t.Fatal("invalid transfer",tc,r)}
 }
 r:=items.GroundExchange(bag,"gummi-86","swap-item","ration",items.InventorySize)
 if !r.Accepted||r.Ground!="ration"||r.Bag[0].Quantity!=18||r.Bag[2].Kind!="gummi-86"||bag[0].Quantity!=19{t.Fatal("full swap",r)}
 r=items.GroundExchange(bag,"","drop-item","reviver-seed",items.InventorySize)
 if !r.Accepted||r.Ground!="reviver-seed"||len(r.Bag)!=1{t.Fatal("drop",r)}
 r=items.GroundExchange(r.Bag,r.Ground,"pickup-item","",items.InventorySize)
 if !r.Accepted||r.Ground!=""||!reflect.DeepEqual(r.Bag,bag){t.Fatal("round trip",r)}
 if _,ok:=items.Count([]items.Stack{{Kind:"ration",Quantity:21}},20);ok{t.Fatal("overfull")}
 if _,ok:=items.Count([]items.Stack{{Kind:"ration",Quantity:1},{Kind:"ration",Quantity:1}},20);ok{t.Fatal("duplicate stack")}
 if _,ok:=items.Count([]items.Stack{{Kind:"gummi-103",Quantity:1}},20);ok{t.Fatal("unknown item")}
}
