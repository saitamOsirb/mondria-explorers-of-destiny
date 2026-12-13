package auth

import (
	"context"
	"crypto/rand"
	"crypto/sha256"
	"encoding/base64"
	"encoding/json"
	"errors"
	"net/http"
	"net/url"
	"os"
	"regexp"
	"strings"
	"time"
	"unicode/utf8"
	"github.com/coreos/go-oidc/v3/oidc"
	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgxpool"
	"golang.org/x/crypto/bcrypt"
	"github.com/saitamOsirb/mondria-explorers-of-destiny/server/internal/protocol"
)

type object = protocol.Object

type Service struct {
	DB *pgxpool.Pool
	Platform *url.URL
	Allowed func(*http.Request) bool
}

const SessionName = "explorers_session"

var username = regexp.MustCompile(`^[\pL\pN_.-]{3,24}$`)
var loginSlots = make(chan struct{}, 4)
var googleKeys = oidc.NewRemoteKeySet(context.Background(), "https://www.googleapis.com/oauth2/v3/certs")

func digest(value string) []byte {
	sum := sha256.Sum256([]byte(value))
	return sum[:]
}

func (app *Service) session(r *http.Request, token string) (int64, error) {
	if !tokenPattern.MatchString(token) {
		return 0, nil
	}
	var id int64
	err := app.DB.QueryRow(r.Context(), "SELECT account_id FROM explorers_sessions WHERE digest=$1 AND expires_at>now()", digest(token)).Scan(&id)
	if errors.Is(err, pgx.ErrNoRows) {
		return 0, nil
	}
	return id, err
}

type credentials struct {
	Username, Password, Credential string
	Register                       bool
}

func (app *Service) login(ctx context.Context, google bool, c credentials) (int64, error) {
	var id int64
	if google {
		client := os.Getenv("GOOGLE_CLIENT_ID")
		if client == "" {
			return 0, nil
		}
		verifier := oidc.NewVerifier("https://accounts.google.com", googleKeys, &oidc.Config{ClientID: client})
		token, err := verifier.Verify(ctx, c.Credential)
		if err != nil || token.Subject == "" {
			return 0, nil
		}
		err = app.DB.QueryRow(ctx, `INSERT INTO explorers_accounts(identity_key) VALUES($1)
 ON CONFLICT(identity_key) DO UPDATE SET identity_key=excluded.identity_key RETURNING id`, "google:"+token.Subject).Scan(&id)
		return id, err
	}
	name := strings.ToLower(strings.TrimSpace(c.Username))
	length := utf8.RuneCountInString(c.Password)
	if !username.MatchString(name) || length < 10 || length > 128 {
		return 0, nil
	}
	key := "local:" + name
	password := []byte(base64.StdEncoding.EncodeToString(digest(c.Password)))
	if c.Register {
		hash, err := bcrypt.GenerateFromPassword(password, 12)
		if err != nil {
			return 0, err
		}
		err = app.DB.QueryRow(ctx, "INSERT INTO explorers_accounts(identity_key,password_hash) VALUES($1,$2) ON CONFLICT DO NOTHING RETURNING id", key, string(hash)).Scan(&id)
		return id, err
	}
	var hash string
	err := app.DB.QueryRow(ctx, "SELECT id,password_hash FROM explorers_accounts WHERE identity_key=$1", key).Scan(&id, &hash)
	if err != nil {
		return 0, err
	}
	if bcrypt.CompareHashAndPassword([]byte(hash), password) != nil {
		return 0, nil
	}
	return id, nil
}

func (app *Service) Handler(w http.ResponseWriter, r *http.Request) {
	w.Header().Set("Cache-Control", "no-store")
	w.Header().Set("Content-Type", "application/json")
	if !app.Allowed(r) {
		w.WriteHeader(403)
		return
	}
	ctx, cancel := context.WithTimeout(r.Context(), 10*time.Second)
	defer cancel()
	var id int64
	var err error
	cookie := &http.Cookie{Name: SessionName, Path: "/", HttpOnly: true, SameSite: http.SameSiteLaxMode, Secure: strings.HasPrefix(r.Header.Get("Origin"), "https://"), MaxAge: 604800}
	old, _ := r.Cookie(SessionName)
	switch r.URL.Path {
	case "/auth/logout":
		if old != nil {
			_, err = app.DB.Exec(ctx, "DELETE FROM explorers_sessions WHERE digest=$1", digest(old.Value))
		}
		if err != nil {
			w.WriteHeader(503)
			return
		}
		cookie.Value = "signed-out"
		http.SetCookie(w, cookie)
		w.Write([]byte("{}"))
		return
	case "/auth/session":
		id, err = app.Account(r.WithContext(ctx))
	case "/auth/local", "/auth/google":
		select {
		case loginSlots <- struct{}{}:
			defer func() { <-loginSlots }()
		default:
			w.WriteHeader(429)
			return
		}
		var c credentials
		if json.NewDecoder(http.MaxBytesReader(w, r.Body, 16384)).Decode(&c) != nil {
			w.WriteHeader(400)
			return
		}
		id, err = app.login(ctx, r.URL.Path == "/auth/google", c)
	default:
		w.WriteHeader(404)
		return
	}
	if err != nil && !errors.Is(err, pgx.ErrNoRows) {
		w.WriteHeader(503)
		return
	}
	if id <= 0 {
		w.WriteHeader(401)
		return
	}
	if r.URL.Path != "/auth/session" || old == nil {
		var token [32]byte
		rand.Read(token[:])
		cookie.Value = base64.RawURLEncoding.EncodeToString(token[:])
		previous := ""
		if old != nil {
			previous = old.Value
		}
		_, err = app.DB.Exec(ctx, `WITH expired AS (DELETE FROM explorers_sessions WHERE expires_at<=now() OR digest=$3)
 INSERT INTO explorers_sessions(digest,account_id,expires_at) VALUES($1,$2,now()+interval '7 days')`, digest(cookie.Value), id, digest(previous))
		if err != nil {
			w.WriteHeader(503)
			return
		}
		http.SetCookie(w, cookie)
	}
	json.NewEncoder(w).Encode(object{"accountId": id})
}
var tokenPattern = regexp.MustCompile(`^[A-Za-z0-9_-]{43}$`)
var platformClient = http.Client{Timeout: 5 * time.Second, CheckRedirect: func(*http.Request, []*http.Request) error { return http.ErrUseLastResponse }}

func (app *Service) Account(request *http.Request) (int64, error) {
	if cookies := request.CookiesNamed(SessionName); len(cookies) > 0 {
		if len(cookies) != 1 {
			return 0, nil
		}
		return app.session(request, cookies[0].Value)
	}
	if app.Platform == nil {
		return 0, nil
	}
	cookies := request.CookiesNamed("mondria_session")
	if len(cookies) != 1 || !tokenPattern.MatchString(cookies[0].Value) {
		return 0, nil
	}
	check, err := http.NewRequestWithContext(request.Context(), "POST", app.Platform.JoinPath("auth/session").String(), strings.NewReader("{}"))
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
	if identity.AccountID >= 8000000000000000 {
		return 0, errors.New("reserved account range")
	}
	return identity.AccountID, err
}
