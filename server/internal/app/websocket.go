package app

import (
	"context"
	"encoding/json"
	"log"
	"net/http"
	"time"
	"github.com/gorilla/websocket"
	"github.com/saitamOsirb/mondria-explorers-of-destiny/server/internal/campaign"
	"github.com/saitamOsirb/mondria-explorers-of-destiny/server/internal/protocol"
	"github.com/saitamOsirb/mondria-explorers-of-destiny/server/internal/town"
)

type object = protocol.Object

type player struct {
	ws *websocket.Conn
	events chan object
	session campaign.Session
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
	identity := app.authService()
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
	owner, err := identity.Account(request)
	if err != nil {
		closeWith(1011, "platform-unavailable")
		return
	}
	if owner <= 0 {
		closeWith(1008, "account-session-required")
		return
	}
	person := &player{ws: socket, events: make(chan object, 128)}
	person.session = campaign.Session{Participant: town.Participant{DB: app.db, Owner: owner, Notify: person.notify}, Town: &app.square}
	go person.writeEvents()
	defer close(person.events)
	defer app.square.Leave(&person.session.Participant)
	person.notify(object{"kind": "ready"})
	for {
		typ, raw, err := socket.ReadMessage()
		if err != nil {
			return
		}
		var command object
		if typ != websocket.TextMessage || json.Unmarshal(raw, &command) != nil || !protocol.ValidID(protocol.Str(command, "requestId")) {
			closeWith(1008, "invalid-command")
			return
		}
		current, err := identity.Account(request)
		if err != nil {
			closeWith(1011, "platform-unavailable")
			return
		}
		if current != owner {
			closeWith(1008, "account-session-ended")
			return
		}
		ctx, cancel := context.WithTimeout(request.Context(), 8*time.Second)
		result, err := person.session.Handle(ctx, command)
		cancel()
		if err != nil {
			log.Printf("campaign %s: %v", protocol.Str(command, "kind"), err)
			result = protocol.Failure("UNAVAILABLE")
		}
		result["requestId"] = command["requestId"]
		person.notify(result)
	}
}
