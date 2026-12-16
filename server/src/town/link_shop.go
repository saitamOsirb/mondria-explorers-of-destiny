package town

import (
 "context"
 "os"
 "time"
 "github.com/saitamOsirb/mondria-explorers-of-destiny/server/src/dungeon/progression"
 "github.com/saitamOsirb/mondria-explorers-of-destiny/server/src/persistence"
 "github.com/saitamOsirb/mondria-explorers-of-destiny/server/src/protocol"
)

func (p *Plaza) leaderLinkShop(ctx context.Context,person *Participant,role string,mask,revision int)(object,error){
 p.Lock()
 v:=p.visitors[person.Owner]
 allowed:=v!=nil&&v.person==person&&time.Since(v.seen)<=25*time.Second&&p.NearestInteraction(v.x,v.y)["id"]=="gulpin"
 if allowed{v.seen=time.Now()}
 p.Unlock()
 if !allowed{return protocol.Failure("LINK_SHOP_LOCKED"),nil}
 path:=os.Getenv("MONDRIA_PMD_SPECIES_JSON")
 if path==""{return protocol.Failure("LINK_SHOP_LOCKED"),nil}
 c,err:=progression.Shared(path);if err!=nil{return nil,err}
 tx,err:=person.DB.Begin(ctx);if err!=nil{return nil,err}
 defer tx.Rollback(context.Background())
 view,err:=persistence.TeamLinkShop(ctx,tx,person.Owner,person.Selected,c,role,mask,revision)
 if err!=nil{return nil,err}
 if err=tx.Commit(ctx);err!=nil{return nil,err}
 p.Lock()
 defer p.Unlock()
 if current:=p.visitors[person.Owner];current!=nil&&current.person==person{
  event:=town("leader-link-shop");event["shop"]=view;person.Notify(event)
 }
 return object{"kind":"town-ack"},nil
}
