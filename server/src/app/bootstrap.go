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
	"github.com/saitamOsirb/mondria-explorers-of-destiny/server/src/config"
	"github.com/saitamOsirb/mondria-explorers-of-destiny/server/src/dungeon/progression"
	"github.com/saitamOsirb/mondria-explorers-of-destiny/server/src/dungeon/combatdata"
	"github.com/saitamOsirb/mondria-explorers-of-destiny/server/src/persistence"
)

func Run() {
	if err := config.Load("server"); err != nil {
		log.Fatal(err)
	}
	// Explicitly report which source data are configured; a configured file
	// is not evidence that the corresponding mechanic has native parity.
	for _, key := range []string{"MONDRIA_PMD_SPECIES_JSON", "MONDRIA_PMD_MOVES_JSON", "MONDRIA_PMD_MOVEMENT_JSON", "MONDRIA_PMD_COMBAT_TYPES_JSON", "MONDRIA_PMD_COMBAT_WEIGHTS_JSON"} {
		if path := os.Getenv(key); path != "" {
			info, err := os.Stat(path)
			if err != nil || !info.Mode().IsRegular() {
				log.Fatalf("GBA catalog %s: configured file is unavailable", key)
			}
			if key == "MONDRIA_PMD_SPECIES_JSON" {
				catalog, err := progression.Shared(path)
				if err != nil { log.Fatalf("GBA catalog %s: validation failed: %v", key, err) }
				log.Printf("GBA catalog %s: validated (native progression, digest %s); legacy saves unchanged", key, catalog.Digest()[:12])
			} else {
				if key == "MONDRIA_PMD_MOVEMENT_JSON" { log.Printf("GBA catalog %s: configured (terrain integration pending)", key) } else { log.Printf("GBA catalog %s: configured (combat validation follows for complete set)", key) }
			}
		} else {
			log.Printf("GBA catalog %s: not configured", key)
		}
	}
	if speciesPath, movesPath, typesPath, weightsPath := os.Getenv("MONDRIA_PMD_SPECIES_JSON"), os.Getenv("MONDRIA_PMD_MOVES_JSON"), os.Getenv("MONDRIA_PMD_COMBAT_TYPES_JSON"), os.Getenv("MONDRIA_PMD_COMBAT_WEIGHTS_JSON"); speciesPath != "" && movesPath != "" && typesPath != "" && weightsPath != "" {
		species, err := progression.Shared(speciesPath)
		if err != nil { log.Fatal(err) }
		combat, err := combatdata.Shared(movesPath, typesPath, weightsPath, species)
		if err != nil { log.Fatalf("GBA combat catalogs: validation failed: %v", err) }
		log.Printf("GBA combat catalogs: validated (moves %s); original move/AI profile available for new GBA expeditions", combat.Digests()["moves"][:12])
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
	handler := NewHandler(db, endpoint, strings.Split(os.Getenv("MONDRIA_PUBLIC_ORIGINS"), ","))
	server := http.Server{Addr: config.Value("EXPLORERS_ADDR", "127.0.0.1:4001"), Handler: handler, ReadHeaderTimeout: 5 * time.Second, IdleTimeout: 60 * time.Second}
	log.Print("Explorers ", server.Addr)
	log.Fatal(server.ListenAndServe())
}
