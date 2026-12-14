package friendarea_test

import (
	"testing"

	"github.com/saitamOsirb/mondria-explorers-of-destiny/server/src/dungeon/friendarea"
	"github.com/saitamOsirb/mondria-explorers-of-destiny/server/src/dungeon/progression"
	"github.com/saitamOsirb/mondria-explorers-of-destiny/server/test/unit/progression/fixture"
)

func TestOriginalAreaCatalog(t *testing.T) {
	rows:=friendarea.All()
	if len(rows)!=57{t.Fatal("incorrect area count",len(rows))}
	counts:=map[string]int{}
	sum:=0
	for _,a:=range rows{
		start,end,ok:=friendarea.SlotRange(a.ID)
		if !ok||start!=sum||end-start!=a.Capacity{t.Fatal("invalid area slot range",a)}
		sum=end;counts[a.Method]++
	}
	if sum!=413||counts["story-shop"]!=19||counts["postgame-shop"]!=26||counts["wonder-mail"]!=4||counts["legendary"]!=8{t.Fatal(sum,counts)}
	for _,tc:=range []struct{id,price,cap int;method string}{{8,130,12,"story-shop"},{12,100,13,"story-shop"},{41,600,6,"story-shop"},{54,7500,3,"legendary"},{57,8500,1,"postgame-shop"}}{
		a,ok:=friendarea.Lookup(tc.id)
		if !ok||a.Price!=tc.price||a.Capacity!=tc.cap||a.Method!=tc.method{t.Fatal(a,tc)}
	}
	rows[0].Price=0
	a,_:=friendarea.Lookup(1)
	if a.Price!=5500{t.Fatal("catalog modified")}
}

func TestStarterAreasAndPurchase(t *testing.T){
	c,err:=progression.Parse(fixture.Catalog());if err!=nil{t.Fatal(err)}
	view,err:=friendarea.StarterPreview(c,1,4)
	if err!=nil||view.ShopOpen||view.RecruitmentEnabled||len(view.Areas)!=1||view.Areas[0].Occupied!=2||len(view.Members)!=2||view.Members[0].Slot==view.Members[1].Slot{t.Fatal(view,err)}
	owned,err:=friendarea.StarterAreas(c,1,4);if err!=nil{t.Fatal(err)}
	shop:=friendarea.ShopContext{IntroductionComplete:true}
	for _,tc:=range []struct{id,money int;ctx friendarea.ShopContext;want string}{{8,500,friendarea.ShopContext{},"locked"},{8,100,shop,"insufficient"},{2,99999,shop,"locked"},{14,99999,shop,"locked"},{54,99999,friendarea.ShopContext{IntroductionComplete:true,Postgame:true},"locked"},{1,500,shop,"owned"},{0,500,shop,"unknown"}}{
		_,cash,status,err:=friendarea.Buy(owned,tc.money,tc.id,tc.ctx)
		if err!=nil||status!=tc.want||cash!=tc.money{t.Fatal(tc,cash,status,err)}
	}
	next,money,status,err:=friendarea.Buy(owned,500,8,shop)
	if err!=nil||status!="purchased"||money!=370||!next.Has(8)||owned.Has(8){t.Fatal(next,money,status,err)}
	_,money,status,err=friendarea.Buy(next,money,8,shop)
	if err!=nil||status!="owned"||money!=370{t.Fatal("duplicate purchase charged",money,status,err)}
	_,money,status,err=friendarea.Buy(next,10000,57,friendarea.ShopContext{IntroductionComplete:true,Postgame:true})
	if err!=nil||status!="purchased"||money!=1500{t.Fatal("postgame purchase",money,status,err)}
}
