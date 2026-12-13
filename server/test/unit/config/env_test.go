package config_test

import (
	"github.com/saitamOsirb/mondria-explorers-of-destiny/server/src/config"
	"os"
	"path/filepath"
	"testing"
)

func TestServerEnvPrecedenceAndIsolation(t *testing.T) {
	dir := t.TempDir()
	for _, key := range []string{"GOOGLE_CLIENT_ID", "PGPASSWORD", "EXPLORERS_ADDR", "EXPLORERS_WEB_DIR", "VITE_GOOGLE_CLIENT_ID"} {
		t.Setenv(key, "")
		if err := os.Unsetenv(key); err != nil {
			t.Fatal(err)
		}
	}
	t.Setenv("EXPLORERS_ADDR", "process")
	if err := os.WriteFile(filepath.Join(dir, ".env"), []byte("GOOGLE_CLIENT_ID=base\nPGPASSWORD='a # b=c'\nEXPLORERS_ADDR=file\nEXPLORERS_WEB_DIR=client/dist\nVITE_GOOGLE_CLIENT_ID=not-for-server\n"), 0600); err != nil {
		t.Fatal(err)
	}
	if err := os.WriteFile(filepath.Join(dir, ".env.local"), []byte("GOOGLE_CLIENT_ID=override\nEXPLORERS_ADDR=override\n"), 0600); err != nil {
		t.Fatal(err)
	}
	if err := config.Load(dir); err != nil {
		t.Fatal(err)
	}
	for key, want := range map[string]string{"GOOGLE_CLIENT_ID": "override", "PGPASSWORD": "a # b=c", "EXPLORERS_ADDR": "process", "EXPLORERS_WEB_DIR": "client/dist"} {
		if got := os.Getenv(key); got != want {
			t.Errorf("unexpected value for %s", key)
		}
	}
	if _, ok := os.LookupEnv("VITE_GOOGLE_CLIENT_ID"); ok {
		t.Error("client-only value loaded into server")
	}
}

func TestServerEnvRejectsUnclosedQuote(t *testing.T) {
	path := filepath.Join(t.TempDir(), ".env")
	if err := os.WriteFile(path, []byte("PGPASSWORD=\"unclosed\n"), 0600); err != nil {
		t.Fatal(err)
	}
	if err := config.Load(filepath.Dir(path)); err == nil {
		t.Fatal("expected invalid quoted value to fail")
	}
}

func TestServerEnvMissingFiles(t *testing.T) {
	if err := config.Load(t.TempDir()); err != nil {
		t.Fatal(err)
	}
}

func TestOriginalCatalogEnv(t *testing.T) {
	dir := t.TempDir()
	keys := []string{"MONDRIA_PMD_SPECIES_JSON", "MONDRIA_PMD_MOVES_JSON", "MONDRIA_PMD_MOVEMENT_JSON", "MONDRIA_PMD_COMBAT_TYPES_JSON", "MONDRIA_PMD_COMBAT_WEIGHTS_JSON"}
	var content string
	for _, key := range keys {
		t.Setenv(key, "")
		if err := os.Unsetenv(key); err != nil { t.Fatal(err) }
		content += key + "=local/" + key + ".json\n"
	}
	if err := os.WriteFile(filepath.Join(dir, ".env"), []byte(content), 0600); err != nil { t.Fatal(err) }
	if err := config.Load(dir); err != nil { t.Fatal(err) }
	for _, key := range keys {
		if got := os.Getenv(key); got != "local/" + key + ".json" { t.Errorf("catalog config not loaded: %s", key) }
	}
}
