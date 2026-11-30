package main

import (
	"bytes"
	"context"
	"encoding/json"
	"image/color"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"
	"time"

	"github.com/coder/websocket"

	"dotmatrix/connect4"
)

// readUntil reads messages until one passes ok, or fails the test.
func readUntil(t *testing.T, c *websocket.Conn, ok func(websocket.MessageType, []byte) bool) []byte {
	t.Helper()
	ctx, cancel := context.WithTimeout(context.Background(), 5*time.Second)
	defer cancel()
	for {
		typ, data, err := c.Read(ctx)
		if err != nil {
			t.Fatalf("reading: %v", err)
		}
		if ok(typ, data) {
			return data
		}
	}
}

func isType(b byte) func(websocket.MessageType, []byte) bool {
	return func(typ websocket.MessageType, d []byte) bool {
		return typ == websocket.MessageBinary && len(d) > 0 && d[0] == b
	}
}

// pixel is one paint record: pixel n set to r, g, b.
func pixel(n int, r, g, b byte) []byte { return []byte{byte(n), byte(n >> 8), r, g, b} }

func TestLivePaintingIsShared(t *testing.T) {
	p := newPlayer(t)
	saved := make(chan bool, 10)
	hub := newLiveHub(p, func() { saved <- true })
	srv := httptest.NewServer(http.HandlerFunc(hub.serve))
	t.Cleanup(srv.Close)
	url := "ws" + strings.TrimPrefix(srv.URL, "http")
	dial := func() *websocket.Conn {
		c, _, err := websocket.Dial(context.Background(), url, nil)
		if err != nil {
			t.Fatal(err)
		}
		t.Cleanup(func() { c.CloseNow() })
		return c
	}
	a, b := dial(), dial()

	// Each page is sent the panel's state first.
	for _, c := range []*websocket.Conn{a, b} {
		st := readUntil(t, c, func(typ websocket.MessageType, _ []byte) bool { return typ == websocket.MessageText })
		var m struct{ T string }
		if json.Unmarshal(st, &m); m.T != "state" {
			t.Fatalf("first message %s", st)
		}
	}

	// The first stroke starts a painting from what the panel shows: every
	// page gets the whole painting.
	ctx := context.Background()
	a.Write(ctx, websocket.MessageBinary, append([]byte{livePaint}, pixel(5, 255, 0, 0)...))
	for _, c := range []*websocket.Conn{a, b} {
		all := readUntil(t, c, isType(liveCanvas))
		if got := all[1+5*3 : 1+5*3+3]; !bytes.Equal(got, []byte{255, 0, 0}) {
			t.Fatalf("painting pixel 5 = %v, want red", got)
		}
	}
	// Then another page's stroke adds to it, and only the other pages are told.
	b.Write(ctx, websocket.MessageBinary, append([]byte{livePaint}, pixel(70, 0, 0, 255)...))
	delta := readUntil(t, a, isType(livePaint))
	if !bytes.Equal(delta[1:], pixel(70, 0, 0, 255)) {
		t.Fatalf("a got %v", delta)
	}
	// The panel shows both strokes.
	deadline := time.Now().Add(2 * time.Second)
	for {
		frame, _ := p.Frame()
		red, blue := frame.Pix[0][5], frame.Pix[1][6]
		if red == (color.RGBA{255, 0, 0, 255}) && blue == (color.RGBA{0, 0, 255, 255}) {
			break
		}
		if time.Now().After(deadline) {
			t.Fatalf("panel shows %v and %v", red, blue)
		}
		time.Sleep(20 * time.Millisecond)
	}
	// A page asking for the painting gets it, with both strokes.
	a.Write(ctx, websocket.MessageText, []byte(`{"t":"canvas"}`))
	all := readUntil(t, a, isType(liveCanvas))
	if !bytes.Equal(all[1+70*3:1+70*3+3], []byte{0, 0, 255}) || !bytes.Equal(all[1+5*3:1+5*3+3], []byte{255, 0, 0}) {
		t.Error("painting is missing a stroke")
	}
	// It's saved once painting stops, not on every stroke.
	select {
	case <-saved:
	case <-time.After(3 * time.Second):
		t.Error("painting not saved")
	}
	if len(saved) != 0 {
		t.Errorf("saved %d more times", len(saved))
	}
}

func TestLiveConnect4IsPushed(t *testing.T) {
	p := newPlayer(t)
	hub := newLiveHub(p, func() {})
	srv := httptest.NewServer(http.HandlerFunc(hub.serve))
	t.Cleanup(srv.Close)
	c, _, err := websocket.Dial(context.Background(), "ws"+strings.TrimPrefix(srv.URL, "http"), nil)
	if err != nil {
		t.Fatal(err)
	}
	t.Cleanup(func() { c.CloseNow() })
	game := func() map[string]any {
		var m struct {
			T    string
			Game map[string]any
		}
		readUntil(t, c, func(typ websocket.MessageType, d []byte) bool {
			return typ == websocket.MessageText && json.Unmarshal(d, &m) == nil && m.T == "connect4"
		})
		return m.Game
	}
	// No game yet: the page is told so straight away.
	if g := game(); g != nil {
		t.Fatalf("game before one started: %v", g)
	}
	// A game starts, then a move: each is pushed without asking.
	g := connect4.New(connect4.Options{})
	p.Show(g)
	if got := game(); got == nil || got["turn"] != "red" {
		t.Fatalf("new game: %v", got)
	}
	if err := g.Drop(3); err != nil {
		t.Fatal(err)
	}
	if got := game(); got["turn"] != "yellow" {
		t.Fatalf("after red's move: %v", got)
	}
}
