package expedition_test

import (
	"github.com/saitamOsirb/mondria-explorers-of-destiny/server/src/expedition"
	"encoding/json"
	"testing"
	"github.com/google/uuid"
)

func TestExpedition(t *testing.T) {
	t.Setenv("MONDRIA_PMD_SPECIES_JSON", "")
	save := map[string]any{"id": uuid.NewString(), "hero": float64(7), "partner": float64(255)}
	runtime := expedition.New()
	var run map[string]any
	step := func(action string, params map[string]any) map[string]any {
		params["kind"] = "expedition"
		params["version"] = 1
		params["requestId"] = "test"
		params["action"] = action
		raw, _ := json.Marshal(params)
		response, next, _, _, err := runtime.Expedition(save, map[string]any{"kind": "expedition", "command": string(raw), "runId": run["runId"]}, run, nil, nil)
		if err != nil || next == nil {
			t.Fatal(err, response)
		}
		run = next
		return response["event"].(map[string]any)
	}
	if step("state", map[string]any{})["kind"] != "session" {
		t.Fatal("missing session")
	}
	original := run["runId"]
	turn := map[string]any{"turn": map[string]any{"type": "wait", "expectedRevision": run["revision"]}}
	if step("turn", turn)["accepted"] != true || step("turn", turn)["accepted"] != false {
		t.Fatal("turn revision")
	}
	if step("abandon", map[string]any{"expectedRevision": run["revision"]})["kind"] != "abandon" {
		t.Fatal("abandon")
	}
	_, next, _, _, err := runtime.Expedition(save, map[string]any{"kind": "retry-expedition", "runId": original, "requestId": "test"}, run, nil, nil)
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
		{`"turn","turn":{"type":"use-item","expectedRevision":1,"kind":"oran-berry"}}`, true},
		{`"turn","turn":{"type":"use-item","expectedRevision":1,"kind":"pecha-berry"}}`, true},
		{`"turn","turn":{"type":"use-item","expectedRevision":1,"kind":"rawst-berry"}}`, true},
		{`"turn","turn":{"type":"use-item","expectedRevision":1,"kind":"unknown"}}`, false},
	} {
		if got := expedition.DecodeCommand(prefix + tc.body); (got != nil) != tc.valid {
			t.Errorf("command %s: expected valid=%t, got %v", tc.body, tc.valid, got)
		}
	}
}
