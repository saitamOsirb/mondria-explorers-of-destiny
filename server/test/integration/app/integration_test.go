package app_test

import (
	"github.com/saitamOsirb/mondria-explorers-of-destiny/server/src/app"
	"net/http"
	"net/http/httptest"
	"net/url"
	"os"
	"path/filepath"
	"github.com/saitamOsirb/mondria-explorers-of-destiny/server/test/unit/progression/fixture"
	"strings"
	"testing"
	"time"
	"github.com/google/uuid"
	"github.com/gorilla/websocket"
	"github.com/jackc/pgx/v5/pgxpool"
	"github.com/saitamOsirb/mondria-explorers-of-destiny/server/src/persistence"
)

func TestCampaignSocket(t *testing.T) {
	dsn := os.Getenv("EXPLORERS_TEST_DATABASE_URL")
	if dsn == "" {
		t.Skip("requires disposable PostgreSQL")
	}
	path:=filepath.Join(t.TempDir(),"species.json")
	if err:=os.WriteFile(path,fixture.Catalog(),0600);err!=nil{t.Fatal(err)}
	t.Setenv("MONDRIA_PMD_SPECIES_JSON",path)
	for _,kind:=range []string{"MOVES","COMBAT_TYPES","COMBAT_WEIGHTS","MOVEMENT"}{t.Setenv("MONDRIA_PMD_"+kind+"_JSON","")}
	ctx := t.Context()
	db, err := pgxpool.New(ctx, dsn)
	if err != nil {
		t.Fatal(err)
	}
	defer db.Close()
	if _, err = db.Exec(ctx, persistence.Schema); err != nil {
		t.Fatal(err)
	}
	platform := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		if r.URL.Path != "/auth/session" || r.Header.Get("Cookie") == "" {
			http.Error(w, "", 401)
			return
		}
		w.Write([]byte(`{"accountId":42}`))
	}))
	defer platform.Close()
	endpoint, _ := url.Parse(platform.URL)
	handler := app.NewHandler(db, endpoint, nil)
	t.Run("IndependentLogin", func(t *testing.T) {
		handler := app.NewHandler(db, nil, nil)
		name := "player" + strings.ReplaceAll(uuid.NewString(), "-", "")[:14]
		defer db.Exec(ctx, "DELETE FROM explorers_accounts WHERE identity_key=$1", "local:"+name)
		var cookie *http.Cookie
		post := func(path, body string, status int) {
			t.Helper()
			req := httptest.NewRequest("POST", "http://localhost/auth/"+path, strings.NewReader(body))
			req.Header.Set("Origin", "http://localhost")
			if cookie != nil {
				req.AddCookie(cookie)
			}
			w := httptest.NewRecorder()
			handler.ServeHTTP(w, req)
			if w.Code != status {
				t.Fatalf("%s: %d", path, w.Code)
			}
			if cookies := w.Result().Cookies(); len(cookies) > 0 {
				cookie = cookies[0]
			}
		}
		body := `{"username":"` + name + `","password":"test-secret-123"}`
		post("local", strings.Replace(body, "}", `,"register":true}`, 1), 200)
		post("session", "{}", 200)
		old := cookie
		post("logout", "{}", 200)
		cookie = old
		post("session", "{}", 401)
		post("local", strings.Replace(body, "123", "456", 1), 401)
		post("local", body, 200)
		post("session", "{}", 200)
		post("logout", "{}", 200)
	})
	server := httptest.NewServer(handler)
	defer server.Close()
	ws, _, err := websocket.DefaultDialer.Dial("ws"+server.URL[4:]+"/explorers-campaign", http.Header{"Origin": {server.URL}, "Cookie": {"mondria_session=" + strings.Repeat("a", 43)}})
	if err != nil {
		t.Fatal(err)
	}
	defer ws.Close()
	ws.SetReadDeadline(time.Now().Add(10 * time.Second))
	read := func(kind string) map[string]any {
		var result map[string]any
		if err := ws.ReadJSON(&result); err != nil || result["kind"] != kind {
			t.Fatal(kind, err, result)
		}
		return result
	}
	send := func(cmd map[string]any) {
		cmd["requestId"] = uuid.NewString()
		if err := ws.WriteJSON(cmd); err != nil {
			t.Fatal(err)
		}
	}
	read("ready")
	id := uuid.NewString()
	defer db.Exec(ctx, "DELETE FROM mondria_explorers_campaigns WHERE id=$1", id)
	send(map[string]any{"kind": "create", "identity": map[string]any{"id": id, "hero": 7, "partner": 255, "heroName": "Rio", "partnerName": "Sol"}})
	read("created")
	var areas int
	if err:=db.QueryRow(ctx,"SELECT count(*) FROM mondria_explorers_team_areas WHERE campaign_id=$1 AND state_json->'introduction'='0'::jsonb",id).Scan(&areas);err!=nil||areas!=1{t.Fatal("create did not persist areas",areas,err)}
	var run any
	for range 2 {
		send(map[string]any{"kind": "list"})
		read("list")
		send(map[string]any{"kind": "select", "id": id})
		read("selected")
		send(map[string]any{"kind": "expedition", "command": `{"kind":"expedition","action":"state","version":1,"requestId":"test"}`})
		view := read("expedition")["event"].(map[string]any)["view"].(map[string]any)
		if run != nil && run != view["runId"] {
			t.Fatal("lost run")
		}
		run = view["runId"]
	}
	if _, err = db.Exec(ctx, "UPDATE mondria_explorers_campaigns SET post_rescue_step=11 WHERE id=$1", id); err != nil {
		t.Fatal(err)
	}
	send(map[string]any{"kind": "town", "command": `{"kind":"town-presence","version":1,"action":"join"}`})
	if read("town-presence")["action"] != "welcome" {
		t.Fatal("join")
	}
	read("town-presence")
	read("town-ack")
}
