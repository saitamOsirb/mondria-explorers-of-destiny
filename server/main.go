package main

import (
	"context"
	"encoding/json"
	"errors"
	"log"
	"mime"
	"net/http"
	"net/http/httputil"
	"net/url"
	"os"
	"regexp"
	"strings"
	"time"

	"github.com/google/uuid"
	"github.com/gorilla/websocket"
	"github.com/jackc/pgx/v5/pgxpool"
)

type object = map[string]any
type service struct {
	db       *pgxpool.Pool
	platform *url.URL
	origins  map[string]bool
	square   plaza
}
type player struct {
	server              *service
	ws                  *websocket.Conn
	owner               int64
	selected            string
	challenge, deleting string
	expires             time.Time
	events              chan object
	engine              *engine
}

func env(key, fallback string) string {
	if value := os.Getenv(key); value != "" {
		return value
	}
	return fallback
}
func main() {
	mime.AddExtensionType(".mjs", "text/javascript; charset=utf-8")
	ctx := context.Background()
	endpoint, err := url.Parse(env("MONDRIA_PLATFORM_INTERNAL_URL", "http://127.0.0.1:4004"))
	if err != nil || endpoint.Host == "" || endpoint.User != nil || endpoint.RawQuery != "" || endpoint.Fragment != "" || (endpoint.Scheme != "https" && !(endpoint.Scheme == "http" && local(endpoint.Hostname()))) {
		log.Fatal("Invalid Platform URL")
	}
	dsn := os.Getenv("MONDRIA_EXPLORERS_DATABASE_URL")
	if dsn == "" {
		log.Fatal("Set MONDRIA_EXPLORERS_DATABASE_URL")
	}
	db, err := pgxpool.New(ctx, dsn)
	if err != nil {
		log.Fatal(err)
	}
	defer db.Close()
	if _, err = db.Exec(ctx, schema); err != nil {
		log.Fatal(err)
	}
	app := &service{db: db, platform: endpoint, origins: map[string]bool{}}
	for _, origin := range strings.Split(os.Getenv("MONDRIA_PUBLIC_ORIGINS"), ",") {
		app.origins[strings.TrimSpace(origin)] = true
	}
	app.square.init()
	mux := http.NewServeMux()
	mux.HandleFunc("/explorers-campaign", app.campaign)
	proxy := httputil.NewSingleHostReverseProxy(endpoint)
	mux.HandleFunc("/auth/", func(writer http.ResponseWriter, request *http.Request) {
		switch request.URL.Path {
		case "/auth/session", "/auth/google", "/auth/local", "/auth/logout", "/auth/sso/start", "/auth/sso/finish", "/auth/sso/callback":
			proxy.ServeHTTP(writer, request)
		default:
			http.NotFound(writer, request)
		}
	})
	mux.HandleFunc("GET /health", func(writer http.ResponseWriter, request *http.Request) {
		if db.Ping(request.Context()) != nil {
			http.Error(writer, "database unavailable", 503)
			return
		}
		writer.Write([]byte("ok"))
	})
	mux.Handle("GET /", http.FileServer(http.Dir(env("EXPLORERS_WEB_DIR", "client/dist"))))
	server := http.Server{Addr: env("EXPLORERS_ADDR", "127.0.0.1:4001"), Handler: mux, ReadHeaderTimeout: 5 * time.Second, IdleTimeout: 60 * time.Second}
	log.Print("Explorers ", server.Addr)
	log.Fatal(server.ListenAndServe())
}
func local(host string) bool { return host == "127.0.0.1" || host == "localhost" || host == "::1" }
func (app *service) allowed(request *http.Request) bool {
	origin := request.Header.Get("Origin")
	parsed, err := url.Parse(origin)
	return err == nil && parsed.Host != "" && origin == parsed.Scheme+"://"+parsed.Host && (app.origins[origin] || parsed.Scheme == "http" && local(parsed.Hostname()))
}

var tokenPattern = regexp.MustCompile(`^[A-Za-z0-9_-]{43}$`)
var platformClient = http.Client{Timeout: 5 * time.Second, CheckRedirect: func(*http.Request, []*http.Request) error { return http.ErrUseLastResponse }}

func (app *service) account(request *http.Request) (int64, error) {
	cookies := request.CookiesNamed("mondria_session")
	if len(cookies) != 1 || !tokenPattern.MatchString(cookies[0].Value) {
		return 0, nil
	}
	check, err := http.NewRequestWithContext(request.Context(), "POST", app.platform.JoinPath("auth/session").String(), strings.NewReader("{}"))
	if err != nil {
		return 0, err
	}
	check.AddCookie(cookies[0])
	check.Header.Set("Origin", request.Header.Get("Origin"))
	check.Header.Set("Content-Type", "application/json")
	response, err := platformClient.Do(check)
	if err != nil {
		return 0, err
	}
	defer response.Body.Close()
	if response.StatusCode == 401 || response.StatusCode == 403 {
		return 0, nil
	}
	if response.StatusCode != 200 {
		return 0, errors.New("platform unavailable")
	}
	var identity struct {
		AccountID int64 `json:"accountId"`
	}
	err = json.NewDecoder(response.Body).Decode(&identity)
	return identity.AccountID, err
}
func (person *player) notify(event object) {
	select {
	case person.events <- event:
	default:
		person.ws.Close()
	}
}
func (person *player) writeEvents() {
	for event := range person.events {
		person.ws.SetWriteDeadline(time.Now().Add(3 * time.Second))
		if person.ws.WriteJSON(event) != nil {
			person.ws.Close()
			return
		}
	}
}
func (app *service) campaign(writer http.ResponseWriter, request *http.Request) {
	upgrader := websocket.Upgrader{CheckOrigin: app.allowed}
	socket, err := upgrader.Upgrade(writer, request, nil)
	if err != nil {
		return
	}
	defer socket.Close()
	socket.SetReadLimit(4096)
	closeWith := func(code int, reason string) {
		socket.WriteControl(websocket.CloseMessage, websocket.FormatCloseMessage(code, reason), time.Now().Add(time.Second))
	}
	owner, err := app.account(request)
	if err != nil {
		closeWith(1011, "platform-unavailable")
		return
	}
	if owner <= 0 {
		closeWith(1008, "account-session-required")
		return
	}
	person := &player{server: app, ws: socket, owner: owner, events: make(chan object, 128)}
	go person.writeEvents()
	defer close(person.events)
	defer app.square.leave(person)
	person.notify(object{"kind": "ready"})
	for {
		typ, raw, err := socket.ReadMessage()
		if err != nil {
			return
		}
		var command object
		if typ != websocket.TextMessage || json.Unmarshal(raw, &command) != nil || !validID(str(command, "requestId")) {
			closeWith(1008, "invalid-command")
			return
		}
		current, err := app.account(request)
		if err != nil {
			closeWith(1011, "platform-unavailable")
			return
		}
		if current != owner {
			closeWith(1008, "account-session-ended")
			return
		}
		ctx, cancel := context.WithTimeout(request.Context(), 8*time.Second)
		result, err := person.handle(ctx, command)
		cancel()
		if err != nil {
			log.Printf("campaign %s: %v", str(command, "kind"), err)
			result = failure("UNAVAILABLE")
		}
		result["requestId"] = command["requestId"]
		person.notify(result)
	}
}
func validID(value string) bool {
	id, err := uuid.Parse(value)
	return err == nil && id.Version() == 4 && id.Variant() == uuid.RFC4122 && id.String() == value
}
func str(data object, key string) string { value, _ := data[key].(string); return value }
func failure(code string) object         { return object{"kind": "error", "error": code} }
