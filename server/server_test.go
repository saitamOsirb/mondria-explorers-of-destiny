package main

import (
	"encoding/json"
	"github.com/google/uuid"
	"github.com/gorilla/websocket"
	"github.com/jackc/pgx/v5/pgxpool"
	"net/http"
	"net/http/httptest"
	"net/url"
	"os"
	"strings"
	"testing"
	"time"
)

func TestExpedition(t *testing.T) {
	save := object{"id": uuid.NewString(), "hero": float64(7), "partner": float64(255)}
	runtime := newEngine()
	var run object
	step := func(action string, params object) object {
		params["kind"] = "expedition"
		params["version"] = 1
		params["requestId"] = "test"
		params["action"] = action
		raw, _ := json.Marshal(params)
		response, next, _, _, err := runtime.expedition(save, object{"kind": "expedition", "command": string(raw), "runId": run["runId"]}, run, nil, nil)
		if err != nil || next == nil {
			t.Fatal(err, response)
		}
		run = next
		return response["event"].(object)
	}
	if step("state", object{})["kind"] != "session" {
		t.Fatal("missing session")
	}
	original := run["runId"]
	turn := object{"turn": object{"type": "wait", "expectedRevision": run["revision"]}}
	if step("turn", turn)["accepted"] != true || step("turn", turn)["accepted"] != false {
		t.Fatal("turn revision")
	}
	if step("abandon", object{"expectedRevision": run["revision"]})["kind"] != "abandon" {
		t.Fatal("abandon")
	}
	_, next, _, _, err := runtime.expedition(save, object{"kind": "retry-expedition", "runId": original, "requestId": "test"}, run, nil, nil)
	if err != nil || next["runId"] == original || next["status"] != "active" {
		t.Fatal("retry", err)
	}
}

func TestExpeditionCommandValidation(t *testing.T) {
	const prefix = `{"kind":"expedition","version":1,"requestId":"test","action":`
	for _, tc := range []struct {
		body  string
		valid bool
	}{
		{`"state"}`, true},
		{`"state","turn":null}`, false},
		{`"abandon","expectedRevision":1999999998}`, true},
		{`"abandon","expectedRevision":1999999999}`, false},
		{`"turn","turn":{"type":"move","expectedRevision":1,"slot":3,"dx":1,"dy":-1}}`, true},
		{`"turn","turn":{"type":"move","expectedRevision":1,"slot":3,"dx":0,"dy":0}}`, false},
		{`"turn","turn":{"type":"scene-next","expectedRevision":1,"expectedStep":2}}`, true},
		{`"turn","turn":{"type":"scene-next","expectedRevision":1,"expectedStep":3}}`, false},
		{`"turn","turn":{"type":"use-item","expectedRevision":1,"kind":"pp-tonic"}}`, true},
		{`"turn","turn":{"type":"use-item","expectedRevision":1,"kind":"unknown"}}`, false},
	} {
		if got := decodeExpeditionCommand(prefix + tc.body); (got != nil) != tc.valid {
			t.Errorf("command %s: expected valid=%t, got %v", tc.body, tc.valid, got)
		}
	}
}

func TestPlaza(t *testing.T) {
	var p plaza
	p.init()
	if len(p.Terrain) != 90 || len(p.Citizens) > 16 || p.Terrain[40][64] != '.' {
		t.Fatal("invalid town", len(p.Citizens))
	}
	if got := p.nearestInteraction(37, 36); got["id"] != "kecleon" || got["kind"] != "npc" {
		t.Fatal("expected nearby NPC to take priority over the portal", got)
	}
	if got := p.nearestInteraction(10, 41); got["id"] != "mailbox" || got["kind"] != "portal" {
		t.Fatal("missing mailbox portal", got)
	}
	if got := p.nearestInteraction(-1, 40); got != nil {
		t.Fatal("interaction outside town", got)
	}
}
func TestCampaignSocket(t *testing.T) {
	dsn := os.Getenv("EXPLORERS_TEST_DATABASE_URL")
	if dsn == "" {
		t.Skip("requires disposable PostgreSQL")
	}
	ctx := t.Context()
	db, err := pgxpool.New(ctx, dsn)
	if err != nil {
		t.Fatal(err)
	}
	defer db.Close()
	if _, err = db.Exec(ctx, schema); err != nil {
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
	app := service{platform: endpoint, db: db}
	t.Run("IndependentLogin", func(t *testing.T) {
		game := service{db: db}
		handler := game.routes()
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
	app.square.init()
	server := httptest.NewServer(app.routes())
	defer server.Close()
	ws, _, err := websocket.DefaultDialer.Dial("ws"+server.URL[4:]+"/explorers-campaign", http.Header{"Origin": {server.URL}, "Cookie": {"mondria_session=" + strings.Repeat("a", 43)}})
	if err != nil {
		t.Fatal(err)
	}
	defer ws.Close()
	ws.SetReadDeadline(time.Now().Add(10 * time.Second))
	read := func(kind string) object {
		var result object
		if err := ws.ReadJSON(&result); err != nil || result["kind"] != kind {
			t.Fatal(kind, err, result)
		}
		return result
	}
	send := func(cmd object) {
		cmd["requestId"] = uuid.NewString()
		if err := ws.WriteJSON(cmd); err != nil {
			t.Fatal(err)
		}
	}
	read("ready")
	id := uuid.NewString()
	defer db.Exec(ctx, "DELETE FROM mondria_explorers_campaigns WHERE id=$1", id)
	send(object{"kind": "create", "identity": object{"id": id, "hero": 7, "partner": 255, "heroName": "Rio", "partnerName": "Sol"}})
	read("created")
	var run any
	for range 2 {
		send(object{"kind": "list"})
		read("list")
		send(object{"kind": "select", "id": id})
		read("selected")
		send(object{"kind": "expedition", "command": `{"kind":"expedition","action":"state","version":1,"requestId":"test"}`})
		view := read("expedition")["event"].(object)["view"].(object)
		if run != nil && run != view["runId"] {
			t.Fatal("lost run")
		}
		run = view["runId"]
	}
	if _, err = db.Exec(ctx, "UPDATE mondria_explorers_campaigns SET post_rescue_step=11 WHERE id=$1", id); err != nil {
		t.Fatal(err)
	}
	send(object{"kind": "town", "command": `{"kind":"town-presence","version":1,"action":"join"}`})
	if read("town-presence")["action"] != "welcome" {
		t.Fatal("join")
	}
	read("town-presence")
	read("town-ack")
}
