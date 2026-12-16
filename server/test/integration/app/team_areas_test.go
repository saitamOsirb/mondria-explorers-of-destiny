package app_test

import (
	"errors"
	"os"
	"path/filepath"
	"testing"

	"github.com/google/uuid"
	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgxpool"
	"github.com/saitamOsirb/mondria-explorers-of-destiny/server/src/dungeon/progression"
	"github.com/saitamOsirb/mondria-explorers-of-destiny/server/src/persistence"
	"github.com/saitamOsirb/mondria-explorers-of-destiny/server/test/unit/progression/fixture"
)

func TestPersistentTeamAreas(t *testing.T){
	dsn:=os.Getenv("EXPLORERS_TEST_DATABASE_URL")
	if dsn==""{t.Skip("requires disposable PostgreSQL")}
	ctx:=t.Context()
	db,err:=pgxpool.New(ctx,dsn);if err!=nil{t.Fatal(err)}
	defer db.Close()
	if _,err=db.Exec(ctx,persistence.Schema);err!=nil{t.Fatal(err)}
	c,err:=progression.Parse(fixture.Catalog());if err!=nil{t.Fatal(err)}
	id:=uuid.NewString()
	const owner int64=42
	_,err=db.Exec(ctx,`INSERT INTO mondria_explorers_campaigns(id,account_id,hero_species,partner_species,hero_name,partner_name)
		VALUES($1,$2,1,4,'Hero','Partner')`,id,owner)
	if err!=nil{t.Fatal(err)}
	defer db.Exec(ctx,"DELETE FROM mondria_explorers_campaigns WHERE id=$1",id)
	for i:=0;i<2;i++{
		tx,err:=db.Begin(ctx);if err!=nil{t.Fatal(err)}
		s,h,p,err:=persistence.EnsureTeamAreas(ctx,tx,owner,id,c)
		if err!=nil||h!=1||p!=4||s.Introduction!=0||len(s.Starters)!=2||len(s.Reserves)!=0{
			tx.Rollback(ctx);t.Fatal(s,h,p,err)
		}
		if err=tx.Commit(ctx);err!=nil{t.Fatal(err)}
	}
	var n int
	if err=db.QueryRow(ctx,"SELECT count(*) FROM mondria_explorers_team_areas WHERE campaign_id=$1",id).Scan(&n);err!=nil||n!=1{t.Fatal(n,err)}
	tx,err:=db.Begin(ctx);if err!=nil{t.Fatal(err)}
	_,_,_,err=persistence.EnsureTeamAreas(ctx,tx,owner+1,id,c)
	tx.Rollback(ctx)
	if !errors.Is(err,pgx.ErrNoRows){t.Fatal("foreign account access",err)}
	if err=db.QueryRow(ctx,"SELECT count(*) FROM mondria_explorers_campaign_expeditions WHERE campaign_id=$1",id).Scan(&n);err!=nil||n!=0{t.Fatal("area initialization modified expedition",n,err)}
	// Shop remains locked in an actual pre-introduction state, even if
	// a client asks for a legitimate purchasable area.
	buy:=func(area int,want string,cash int){
		t.Helper()
		tx,err:=db.Begin(ctx);if err!=nil{t.Fatal(err)}
		defer tx.Rollback(ctx)
		v,err:=persistence.TeamAreaShop(ctx,tx,owner,id,c,area)
		if err!=nil||v.Outcome!=want||v.Money!=cash{t.Fatal(v,err)}
		if err=tx.Commit(ctx);err!=nil{t.Fatal(err)}
	}
	if _,err=db.Exec(ctx,"UPDATE mondria_explorers_campaigns SET team_money=500 WHERE id=$1",id);err!=nil{t.Fatal(err)}
	buy(8,"locked",500)
	// Seed a synthetic completed introduction, only in this disposable DB.
	// Production still has no command capable of writing this receipt.
	if _,err=db.Exec(ctx,`UPDATE mondria_explorers_team_areas SET state_json=jsonb_set(jsonb_set(state_json,'{introduction}','3'),'{owned}','[1,12,18,41]') WHERE campaign_id=$1`,id);err!=nil{t.Fatal(err)}
	buy(8,"locked",500)
	if _,err=db.Exec(ctx,`INSERT INTO mondria_explorers_campaign_expeditions(campaign_id,run_json) VALUES($1,'{"status":"cleared"}')`,id);err!=nil{t.Fatal(err)}
	buy(8,"purchased",370)
	buy(8,"owned",370)
	buy(14,"locked",370)
	buy(15,"insufficient",370)
	if _,err=db.Exec(ctx,`UPDATE mondria_explorers_campaign_expeditions SET revisit_json='{"status":"active"}' WHERE campaign_id=$1`,id);err!=nil{t.Fatal(err)}
	buy(18,"locked",370)
	var money int
	if err=db.QueryRow(ctx,"SELECT team_money FROM mondria_explorers_campaigns WHERE id=$1",id).Scan(&money);err!=nil||money!=370{t.Fatal("wrong persisted balance",money,err)}
 // Gulpin uses the same account/campaign lock and atomic cash ledger.
 link:=func(mask,rev int,want string,cash,wantMask,wantRev int){
  t.Helper()
  tx,err:=db.Begin(ctx);if err!=nil{t.Fatal(err)}
  defer tx.Rollback(ctx)
  v,err:=persistence.LeaderLinkShop(ctx,tx,owner,id,c,mask,rev)
  if err!=nil||v.Outcome!=want||v.Money!=cash||v.Mask!=wantMask||v.Revision!=wantRev{t.Fatal(v,err)}
  if err=tx.Commit(ctx);err!=nil{t.Fatal(err)}
 }
 if _,err=db.Exec(ctx,`UPDATE mondria_explorers_campaign_expeditions SET run_json='{"status":"cleared","revision":5,"hero":{"moves":[{"name":"Tackle"},{"name":"Vine Whip"}]},"redMovePilot":{"heroMoveIds":[154,182]}}' WHERE campaign_id=$1`,id);err!=nil{t.Fatal(err)}
 link(2,5,"locked",370,0,0)
 if _,err=db.Exec(ctx,"UPDATE mondria_explorers_campaign_expeditions SET revisit_json=NULL WHERE campaign_id=$1",id);err!=nil{t.Fatal(err)}
 link(-1,-1,"ready",370,0,5)
 link(2,5,"updated",220,2,6)
 link(2,5,"stale",220,2,6)
 link(2,6,"unchanged",220,2,6)
 link(0,6,"updated",220,0,7)
 link(4,7,"invalid",220,0,7)
 if err=db.QueryRow(ctx,"SELECT team_money FROM mondria_explorers_campaigns WHERE id=$1",id).Scan(&money);err!=nil||money!=220{t.Fatal("link fee duplicated",money,err)}
 m,ty,w:=fixture.Combat(c)
 dir:=t.TempDir()
 for key,data:=range map[string][]byte{"MOVES":m,"COMBAT_TYPES":ty,"COMBAT_WEIGHTS":w}{
  path:=filepath.Join(dir,key+".json")
  if err=os.WriteFile(path,data,0600);err!=nil{t.Fatal(err)}
  t.Setenv("MONDRIA_PMD_"+key+"_JSON",path)
 }
 if _,err=db.Exec(ctx,`UPDATE mondria_explorers_campaign_expeditions SET run_json=jsonb_set(run_json,'{redMovePilot,companionLearning}','{"slots":[{"moveId":154,"pp":22,"maxPp":22},{"moveId":217,"pp":20,"maxPp":20}]}') WHERE campaign_id=$1`,id);err!=nil{t.Fatal(err)}
 partnerLink:=func(mask,rev int,want string,cash,wantMask,wantRev int){
  t.Helper()
  tx,err:=db.Begin(ctx);if err!=nil{t.Fatal(err)}
  defer tx.Rollback(ctx)
  v,err:=persistence.TeamLinkShop(ctx,tx,owner,id,c,"companion",mask,rev)
  if err!=nil||v.Role!="companion"||v.Outcome!=want||v.Money!=cash||v.Mask!=wantMask||v.Revision!=wantRev{t.Fatal(v,err)}
  if err=tx.Commit(ctx);err!=nil{t.Fatal(err)}
 }
 partnerLink(-1,-1,"ready",220,0,7)
 partnerLink(2,7,"updated",70,2,8)
 partnerLink(2,7,"stale",70,2,8)
 link(-1,-1,"ready",70,0,8)
 partnerLink(0,8,"updated",70,0,9)
 partnerLink(2,9,"insufficient",70,0,9)


	if _,err=db.Exec(ctx,"DELETE FROM mondria_explorers_campaigns WHERE id=$1 AND account_id=$2",id,owner);err!=nil{t.Fatal(err)}
	if err=db.QueryRow(ctx,"SELECT count(*) FROM mondria_explorers_team_areas WHERE campaign_id=$1",id).Scan(&n);err!=nil||n!=0{t.Fatal("orphan area state",n,err)}
}
