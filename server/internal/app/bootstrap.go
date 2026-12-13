package app

import (
	"context"
	"log"
	"mime"
	"net/http"
	"net/url"
	"os"
	"strings"
	"time"
	"github.com/jackc/pgx/v5/pgxpool"
	"github.com/saitamOsirb/mondria-explorers-of-destiny/server/internal/config"
	"github.com/saitamOsirb/mondria-explorers-of-destiny/server/internal/persistence"
)

func Run() {
	if err := config.Load("server"); err != nil {
		log.Fatal(err)
	}
	mime.AddExtensionType(".mjs", "text/javascript; charset=utf-8")
	ctx := context.Background()
	var endpoint *url.URL
	if address := os.Getenv("MONDRIA_PLATFORM_INTERNAL_URL"); address != "" {
		var err error
		endpoint, err = url.Parse(address)
		if err != nil || endpoint.Host == "" || endpoint.User != nil || endpoint.RawQuery != "" || endpoint.Fragment != "" || (endpoint.Scheme != "https" && !(endpoint.Scheme == "http" && local(endpoint.Hostname()))) {
			log.Fatal("Invalid Platform URL")
		}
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
	if _, err = db.Exec(ctx, persistence.Schema); err != nil {
		log.Fatal(err)
	}
	app := &service{db: db, platform: endpoint, origins: map[string]bool{}}
	for _, origin := range strings.Split(os.Getenv("MONDRIA_PUBLIC_ORIGINS"), ",") {
		app.origins[strings.TrimSpace(origin)] = true
	}
	app.square.Init()
	server := http.Server{Addr: config.Value("EXPLORERS_ADDR", "127.0.0.1:4001"), Handler: app.routes(), ReadHeaderTimeout: 5 * time.Second, IdleTimeout: 60 * time.Second}
	log.Print("Explorers ", server.Addr)
	log.Fatal(server.ListenAndServe())
}
