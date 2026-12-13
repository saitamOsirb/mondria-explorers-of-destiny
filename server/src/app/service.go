package app

import (
	"net/http"
	"net/url"
	"strings"
	"github.com/jackc/pgx/v5/pgxpool"
	"github.com/saitamOsirb/mondria-explorers-of-destiny/server/src/auth"
	"github.com/saitamOsirb/mondria-explorers-of-destiny/server/src/town"
)

type service struct {
	db *pgxpool.Pool
	platform *url.URL
	origins map[string]bool
	square town.Plaza
}

func (app *service) authService() *auth.Service {
	return &auth.Service{DB: app.db, Platform: app.platform, Allowed: app.allowed}
}

// NewHandler composes a game instance with its own plaza and routes.
// The caller owns the database pool and must initialize the schema first.
func NewHandler(db *pgxpool.Pool, platform *url.URL, origins []string) http.Handler {
	app := &service{db: db, platform: platform, origins: make(map[string]bool, len(origins))}
	for _, origin := range origins {
		app.origins[strings.TrimSpace(origin)] = true
	}
	app.square.Init()
	return app.routes()
}
