package config

import (
	"bufio"
	"fmt"
	"os"
	"path/filepath"
	"strings"
)

// Only backend configuration is loaded; VITE_* and unrelated keys are ignored.
// The real process environment takes precedence over .env.local and .env.
var serverEnvKeys = map[string]bool{
	"MONDRIA_EXPLORERS_DATABASE_URL": true,
	"PGPASSWORD": true,
	"GOOGLE_CLIENT_ID": true,
	"EXPLORERS_ADDR": true,
	"EXPLORERS_WEB_DIR": true,
	"MONDRIA_PUBLIC_ORIGINS": true,
	"MONDRIA_PLATFORM_INTERNAL_URL": true,
	"MONDRIA_PMD_SPECIES_JSON": true,
	"MONDRIA_PMD_MOVES_JSON": true,
	"MONDRIA_PMD_MOVEMENT_JSON": true,
	"MONDRIA_PMD_COMBAT_TYPES_JSON": true,
	"MONDRIA_PMD_COMBAT_WEIGHTS_JSON": true,
}

func readServerEnv(path string) (map[string]string, error) {
	values := make(map[string]string)
	file, err := os.Open(path)
	if os.IsNotExist(err) {
		return values, nil
	}
	if err != nil {
		return nil, err
	}
	defer file.Close()
	scanner := bufio.NewScanner(file)
	for lineNo := 1; scanner.Scan(); lineNo++ {
		line := strings.TrimSpace(strings.TrimPrefix(scanner.Text(), "\uFEFF"))
		if line == "" || strings.HasPrefix(line, "#") {
			continue
		}
		key, value, ok := strings.Cut(line, "=")
		key = strings.TrimSpace(key)
		if !ok || !serverEnvKeys[key] {
			continue
		}
		value = strings.TrimSpace(value)
		if len(value) > 0 && (value[0] == '"' || value[0] == '\'') {
			if len(value) < 2 || value[len(value)-1] != value[0] {
				return nil, fmt.Errorf("%s:%d: invalid quoted value for %s", path, lineNo, key)
			}
			value = value[1:len(value)-1]
		}
		values[key] = value
	}
	return values, scanner.Err()
}

func Load(dir string) error {
	// Local overrides are read first, without overriding process variables.
	for _, name := range []string{".env.local", ".env"} {
		values, err := readServerEnv(filepath.Join(dir, name))
		if err != nil {
			return err
		}
		for key, value := range values {
			if _, exists := os.LookupEnv(key); !exists {
				if err := os.Setenv(key, value); err != nil {
					return err
				}
			}
		}
	}
	return nil
}

func Value(key, fallback string) string {
	if value := os.Getenv(key); value != "" {
		return value
	}
	return fallback
}
