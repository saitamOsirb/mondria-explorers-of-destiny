package protocol

import (
	"github.com/google/uuid"
)

type Object = map[string]any

func ValidID(value string) bool {
	id, err := uuid.Parse(value)
	return err == nil && id.Version() == 4 && id.Variant() == uuid.RFC4122 && id.String() == value
}
func Str(data Object, key string) string { value, _ := data[key].(string); return value }
func Failure(code string) Object         { return Object{"kind": "error", "error": code} }
