package app_test

import (
	"errors"
	"os"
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
	if _,err=db.Exec(ctx,"DELETE FROM mondria_explorers_campaigns WHERE id=$1 AND account_id=$2",id,owner);err!=nil{t.Fatal(err)}
	if err=db.QueryRow(ctx,"SELECT count(*) FROM mondria_explorers_team_areas WHERE campaign_id=$1",id).Scan(&n);err!=nil||n!=0{t.Fatal("orphan area state",n,err)}
}
