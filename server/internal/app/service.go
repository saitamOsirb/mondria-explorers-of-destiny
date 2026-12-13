package app

import (
	"net/url"
	"github.com/jackc/pgx/v5/pgxpool"
	"github.com/saitamOsirb/mondria-explorers-of-destiny/server/internal/auth"
	"github.com/saitamOsirb/mondria-explorers-of-destiny/server/internal/town"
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
