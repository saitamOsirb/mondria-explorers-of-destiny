package town

import (
	"context"
	"os"
	"time"

	"github.com/saitamOsirb/mondria-explorers-of-destiny/server/src/dungeon/progression"
	"github.com/saitamOsirb/mondria-explorers-of-destiny/server/src/persistence"
	"github.com/saitamOsirb/mondria-explorers-of-destiny/server/src/protocol"
)

// A shop transaction must be authorized by both proximity and the persisted
// campaign receipt. No database I/O under the shared plaza mutex.
func (p *Plaza) friendAreaShop(ctx context.Context,person *Participant,areaID int)(object,error){
	p.Lock()
	v:=p.visitors[person.Owner]
	allowed:=v!=nil&&v.person==person&&time.Since(v.seen)<=25*time.Second&&p.NearestInteraction(v.x,v.y)["id"]=="wigglytuff"
	if allowed{v.seen=time.Now()}
	p.Unlock()
	if !allowed{return protocol.Failure("FRIEND_AREA_LOCKED"),nil}
	path:=os.Getenv("MONDRIA_PMD_SPECIES_JSON")
	if path==""{return protocol.Failure("FRIEND_AREA_LOCKED"),nil}
	c,err:=progression.Shared(path);if err!=nil{return nil,err}
	tx,err:=person.DB.Begin(ctx);if err!=nil{return nil,err}
	defer tx.Rollback(context.Background())
	view,err:=persistence.TeamAreaShop(ctx,tx,person.Owner,person.Selected,c,areaID)
	if err!=nil{return nil,err}
	if err=tx.Commit(ctx);err!=nil{return nil,err}
	p.Lock()
	defer p.Unlock()
	if current:=p.visitors[person.Owner];current!=nil&&current.person==person{
		current.friendAreas=&view.Areas
		event:=town("friend-area-shop")
		event["shop"]=view
		person.Notify(event)
	}
	return object{"kind":"town-ack"},nil
}
