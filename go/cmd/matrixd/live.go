package main

import (
	"bytes"
	"context"
	"encoding/json"
	"image/color"
	"net/http"
	"sync"
	"time"

	"github.com/coder/websocket"

	"dotmatrix/connect4"
	"dotmatrix/matrix"
)

// GET /api/live is a WebSocket that keeps a control page in sync with the
// panel and with the other pages open on it.
//
// Server to page:
//
//	text   {"t":"state","state":{...}}  the panel's state (as GET /api/state), when it changes
//	text   {"t":"connect4","game":{...}} the Connect 4 game (as GET /api/connect4), or null, when it changes
//	binary 1, brightness, 64×32 RGB     what the panel shows (16 levels a channel), when it changes
//	binary 2, pixel records             paint strokes from another page
//	binary 3, 64×32 RGB                 the whole painting at full colour: start from this
//
// Page to server:
//
//	binary 2, pixel records             paint: set these pixels on the shared painting
//	text   {"t":"canvas"}               send me the painting (binary 3)
//
// A pixel record is 5 bytes: the pixel's index (y×64+x) as a little-endian
// uint16, then R, G, B. Every page paints on one picture kept here, so pages
// painting at once add to each other's strokes instead of replacing them.
const (
	liveFrame  = 1
	livePaint  = 2
	liveCanvas = 3
	pixelSize  = 5
	numPixels  = matrix.Width * matrix.Height
)

type liveMsg struct {
	typ  websocket.MessageType
	data []byte
}

type liveClient struct{ out chan liveMsg }

// liveHub sends every page the panel's frames and state, and keeps the
// shared painting.
type liveHub struct {
	player  *matrix.Player
	persist func()

	mu      sync.Mutex
	clients map[*liveClient]bool
	frame   []byte // the last frame message sent
	state   []byte // the last state message sent
	game    []byte // the last Connect 4 message sent

	paintMu  sync.Mutex
	painting *matrix.Canvas // the shared painting, at full colour
	shown    matrix.Scene   // the Still last shown for it, to tell whether the panel still shows it
	saveSoon *time.Timer
}

func newLiveHub(player *matrix.Player, persist func()) *liveHub {
	h := &liveHub{player: player, persist: persist, clients: map[*liveClient]bool{}}
	go h.run()
	return h
}

// run sends new frames (up to 20 a second) and state changes to every page.
func (h *liveHub) run() {
	tick := time.NewTicker(time.Second / 20)
	defer tick.Stop()
	var seq uint64
	for n := 0; ; n++ {
		<-tick.C
		h.mu.Lock()
		idle := len(h.clients) == 0
		h.mu.Unlock()
		if idle {
			continue
		}
		if frame, s := h.player.Frame(); s != seq {
			seq = s
			if msg := frameMsg(&frame, h.player.State().Brightness); !bytes.Equal(msg, h.frame) {
				h.frame = msg
				h.broadcast(liveMsg{websocket.MessageBinary, msg}, nil)
			}
		}
		if msg := h.gameMsg(); !bytes.Equal(msg, h.game) {
			h.game = msg
			h.broadcast(liveMsg{websocket.MessageText, msg}, nil)
		}
		if n%4 == 0 { // the state 5 times a second
			if msg, err := json.Marshal(map[string]any{"t": "state", "state": stateOf(h.player)}); err == nil && !bytes.Equal(msg, h.state) {
				h.state = msg
				h.broadcast(liveMsg{websocket.MessageText, msg}, nil)
			}
		}
	}
}

// gameMsg is the Connect 4 game the panel shows, or null.
func (h *liveHub) gameMsg() []byte {
	var game any
	if g, ok := h.player.State().Scene.(*connect4.Game); ok {
		game = g.State()
	}
	msg, _ := json.Marshal(map[string]any{"t": "connect4", "game": game})
	return msg
}

// frameMsg is what the panel shows: 16 levels a channel, as it's sent to the LEDs.
func frameMsg(c *matrix.Canvas, brightness uint8) []byte {
	msg := make([]byte, 2, 2+numPixels*3)
	msg[0], msg[1] = liveFrame, brightness
	for y := range c.Pix {
		for _, p := range c.Pix[y] {
			q := matrix.Quantize(p)
			msg = append(msg, byte(q>>8&15)*17, byte(q>>4&15)*17, byte(q&15)*17)
		}
	}
	return msg
}

// broadcast queues msg for every page but skip. A page that can't keep up is
// dropped; it reconnects and starts again from the current painting.
func (h *liveHub) broadcast(msg liveMsg, skip *liveClient) {
	h.mu.Lock()
	defer h.mu.Unlock()
	for c := range h.clients {
		if c == skip {
			continue
		}
		select {
		case c.out <- msg:
		default:
			delete(h.clients, c)
			close(c.out)
		}
	}
}

// paint sets pixels on the shared painting and shows it. If the panel shows
// something else, the painting starts from what it shows, and every page is
// sent the new painting; otherwise the other pages get just these pixels.
func (h *liveHub) paint(from *liveClient, recs []byte) {
	h.paintMu.Lock()
	restart := h.painting == nil || h.player.State().Scene != h.shown
	if restart {
		frame, _ := h.player.Frame()
		h.painting = &frame
	}
	for i := 0; i+pixelSize <= len(recs); i += pixelSize {
		n := int(recs[i]) | int(recs[i+1])<<8
		if n < numPixels {
			h.painting.Pix[n/matrix.Width][n%matrix.Width] = rgba(recs[i+2], recs[i+3], recs[i+4])
		}
	}
	shown := *h.painting // the panel gets its own copy
	h.shown = matrix.Still{Canvas: &shown}
	h.player.Show(h.shown)
	var all []byte
	if restart {
		all = canvasMsg(h.painting)
	}
	h.paintMu.Unlock()

	if restart {
		h.broadcast(liveMsg{websocket.MessageBinary, all}, nil)
	} else {
		h.broadcast(liveMsg{websocket.MessageBinary, append([]byte{livePaint}, recs...)}, from)
	}
	h.saveLater()
}

// saveLater saves the state a second after painting stops, not on every stroke.
func (h *liveHub) saveLater() {
	h.paintMu.Lock()
	defer h.paintMu.Unlock()
	if h.saveSoon == nil {
		h.saveSoon = time.AfterFunc(time.Second, h.persist)
	} else {
		h.saveSoon.Reset(time.Second)
	}
}

// canvasMsg is the whole painting at full colour.
func canvasMsg(c *matrix.Canvas) []byte {
	msg := make([]byte, 1, 1+numPixels*3)
	msg[0] = liveCanvas
	for y := range c.Pix {
		for _, p := range c.Pix[y] {
			msg = append(msg, p.R, p.G, p.B)
		}
	}
	return msg
}

// current is what to start painting from: the painting if the panel still
// shows it, otherwise what the panel shows.
func (h *liveHub) current() []byte {
	h.paintMu.Lock()
	defer h.paintMu.Unlock()
	if h.painting != nil && h.player.State().Scene == h.shown {
		return canvasMsg(h.painting)
	}
	frame, _ := h.player.Frame()
	return canvasMsg(&frame)
}

func (h *liveHub) serve(w http.ResponseWriter, r *http.Request) {
	conn, err := websocket.Accept(w, r, nil)
	if err != nil {
		return // Accept has replied
	}
	defer conn.CloseNow()
	ctx, cancel := context.WithCancel(r.Context())
	defer cancel()

	c := &liveClient{out: make(chan liveMsg, 64)}
	h.mu.Lock()
	h.clients[c] = true
	frame, state, game := h.frame, h.state, h.game
	h.mu.Unlock()
	defer func() {
		h.mu.Lock()
		if h.clients[c] {
			delete(h.clients, c)
			close(c.out)
		}
		h.mu.Unlock()
	}()
	// Start the page off with the latest state and frame.
	if state == nil {
		state, _ = json.Marshal(map[string]any{"t": "state", "state": stateOf(h.player)})
	}
	c.out <- liveMsg{websocket.MessageText, state}
	if game == nil {
		game = h.gameMsg()
	}
	c.out <- liveMsg{websocket.MessageText, game}
	if frame != nil {
		c.out <- liveMsg{websocket.MessageBinary, frame}
	}

	go func() { // writer
		defer cancel()
		for msg := range c.out {
			wctx, done := context.WithTimeout(ctx, 10*time.Second)
			err := conn.Write(wctx, msg.typ, msg.data)
			done()
			if err != nil {
				return
			}
		}
	}()
	for { // reader
		typ, data, err := conn.Read(ctx)
		if err != nil {
			return
		}
		switch {
		case typ == websocket.MessageBinary && len(data) > 0 && data[0] == livePaint:
			h.paint(c, data[1:])
		case typ == websocket.MessageText:
			var req struct{ T string }
			if json.Unmarshal(data, &req) == nil && req.T == "canvas" {
				h.send(c, liveMsg{websocket.MessageBinary, h.current()})
			}
		}
	}
}

// send queues msg for one page, if it's still connected.
func (h *liveHub) send(c *liveClient, msg liveMsg) {
	h.mu.Lock()
	defer h.mu.Unlock()
	if h.clients[c] {
		select {
		case c.out <- msg:
		default:
		}
	}
}

func rgba(r, g, b byte) color.RGBA { return color.RGBA{r, g, b, 255} }
