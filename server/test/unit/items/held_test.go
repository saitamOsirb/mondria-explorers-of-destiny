package items_test

import (
 "reflect"
 "testing"
 "github.com/saitamOsirb/mondria-explorers-of-destiny/server/src/dungeon/items"
)

func TestHeldSeedExchange(t *testing.T) {
 bag:=[]items.Stack{{Kind:items.ReviverSeed,Quantity:2},{Kind:"ration",Quantity:6}}
 give:=items.Exchange(bag,"",items.ReviverSeed,8)
 if !give.Accepted||give.Held!=items.ReviverSeed||give.Bag[0].Quantity!=1||bag[0].Quantity!=2{t.Fatal(give,bag)}
 if got:=items.Exchange(bag,items.PlainSeed,"",8);got.Accepted||!reflect.DeepEqual(got.Bag,bag){t.Fatal("full bag accepted",got)}
 swap:=items.Exchange(bag,items.PlainSeed,items.ReviverSeed,8)
 if !swap.Accepted||swap.Held!=items.ReviverSeed||swap.Bag[0].Quantity!=1||swap.Bag[2].Kind!=items.PlainSeed{t.Fatal(swap)}
 take:=items.Exchange(give.Bag,give.Held,"",8)
 if !take.Accepted||take.Held!=""||!reflect.DeepEqual(take.Bag,bag){t.Fatal(take)}
 for _,kind:=range []string{"","plain-seed","invalid"}{if items.Exchange(bag,"",kind,8).Accepted{t.Fatal("invalid transfer",kind)}}
}
func TestHeldReviverPrecedence(t *testing.T) {
 bag:=[]items.Stack{{Kind:items.ReviverSeed,Quantity:1}}
 if got:=items.Revive(bag,items.ReviverSeed,false);got.Accepted||got.Held!=items.ReviverSeed{t.Fatal(got)}
 got:=items.Revive(bag,items.ReviverSeed,true)
 if !got.Accepted||got.Held!=items.PlainSeed||!reflect.DeepEqual(got.Bag,bag){t.Fatal(got)}
 got=items.Revive(bag,items.PlainSeed,true)
 if !got.Accepted||got.Held!=items.PlainSeed||len(got.Bag)!=1||got.Bag[0].Kind!=items.PlainSeed||bag[0].Kind!=items.ReviverSeed{t.Fatal(got,bag)}
 if items.Revive(nil,"",true).Accepted{t.Fatal("revived without seed")}
}
