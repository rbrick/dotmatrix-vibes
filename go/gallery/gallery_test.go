package gallery

import (
	"context"
	"errors"
	"image"
	"image/color"
	"image/png"
	"net/http"
	"net/http/httptest"
	"strings"
	"sync/atomic"
	"testing"
	"time"

	"dotmatrix/matrix"
	"dotmatrix/picture"
)

// server serves a solid 200×100 picture for each file name it knows: the
// colour is the file name's first letter's entry in colours.
func server(t *testing.T, requests *atomic.Int32) *httptest.Server {
	colours := map[byte]color.RGBA{'r': {255, 0, 0, 255}, 'g': {0, 255, 0, 255}, 'b': {0, 0, 255, 255}}
	srv := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		requests.Add(1)
		if r.URL.Query().Get("width") == "" || r.Header.Get("User-Agent") == "" {
			http.Error(w, "want width and a User-Agent", http.StatusBadRequest)
			return
		}
		name := strings.TrimPrefix(r.URL.Path, "/")
		col, ok := colours[name[0]]
		if !ok {
			http.NotFound(w, r)
			return
		}
		img := image.NewRGBA(image.Rect(0, 0, 200, 100))
		for i := 0; i < len(img.Pix); i += 4 {
			img.Pix[i], img.Pix[i+1], img.Pix[i+2], img.Pix[i+3] = col.R, col.G, col.B, 255
		}
		png.Encode(w, img)
	}))
	t.Cleanup(srv.Close)
	return srv
}

func painting(file string) Painting {
	return Painting{File: file, Title: file, Caption: "A VERY LONG CAPTION THAT HAS TO SCROLL", Crop: picture.Options{Width: 1, Gamma: 1, Saturation: 1}}
}

func TestCanvasDownloadsOnceThenCaches(t *testing.T) {
	var n atomic.Int32
	src := &Source{BaseURL: server(t, &n).URL, CacheDir: t.TempDir()}
	for range 2 {
		c, err := src.Canvas(context.Background(), painting("red painting.jpg"))
		if err != nil {
			t.Fatal(err)
		}
		if got := c.Pix[16][32]; got.R < 200 || got.G != 0 || got.B != 0 {
			t.Fatalf("pixel = %v, want red", got)
		}
	}
	if n.Load() != 1 {
		t.Errorf("%d downloads, want 1", n.Load())
	}
}

// waitForNext renders until the scene has the next painting ready.
func waitForNext(t *testing.T, s *Scene, c *matrix.Canvas, at time.Duration) {
	t.Helper()
	deadline := time.Now().Add(5 * time.Second)
	for {
		s.Render(c, at)
		s.mu.Lock()
		ready := s.next != nil
		s.mu.Unlock()
		if ready {
			return
		}
		if time.Now().After(deadline) {
			t.Fatal("next painting never loaded")
		}
		time.Sleep(10 * time.Millisecond)
	}
}

func TestSceneMovesOnAndSkipsBrokenPaintings(t *testing.T) {
	var n atomic.Int32
	src := &Source{BaseURL: server(t, &n).URL}
	paintings := []Painting{painting("red.jpg"), painting("xmissing.jpg"), painting("green.jpg")}
	s, err := newScene(context.Background(), src, paintings, Options{Paint: 2, Dwell: 10 * time.Second, Label: true})
	if err != nil {
		t.Fatal(err)
	}
	if s.Current().File != "red.jpg" {
		t.Fatalf("first painting %s", s.Current().File)
	}
	c := matrix.NewCanvas()
	waitForNext(t, s, c, time.Second)
	// Finished painting: red.
	s.Render(c, 3*time.Second)
	if got := c.Pix[5][32]; got.R < 200 || got.G > 50 {
		t.Errorf("painted pixel = %v, want red", got)
	}
	// The caption is on the bottom rows a while after painting finishes.
	s.Render(c, 5*time.Second)
	lit := false
	for x := range matrix.Width {
		if c.Pix[matrix.Height-4][x].G > 150 { // the caption is pale; the painting is pure red
			lit = true
		}
	}
	if !lit {
		t.Error("no caption along the bottom")
	}
	// After the dwell, the missing painting is skipped for green.
	s.Render(c, 10*time.Second)
	if s.Current().File != "green.jpg" {
		t.Errorf("after the dwell showing %s, want green.jpg", s.Current().File)
	}
}

func TestShuffleShowsEachOncePerRound(t *testing.T) {
	var n atomic.Int32
	src := &Source{BaseURL: server(t, &n).URL}
	paintings := []Painting{painting("r1.jpg"), painting("g2.jpg"), painting("b3.jpg")}
	s, err := newScene(context.Background(), src, paintings, Options{Paint: 1, Dwell: 6 * time.Second, Shuffle: true})
	if err != nil {
		t.Fatal(err)
	}
	c := matrix.NewCanvas()
	seen := map[string]bool{s.Current().File: true}
	for i := 1; i < 3; i++ {
		at := time.Duration(i) * 6 * time.Second
		waitForNext(t, s, c, at-time.Second)
		s.Render(c, at)
		seen[s.Current().File] = true
	}
	if len(seen) != 3 {
		t.Errorf("one round showed %v", seen)
	}
}

func TestOptionsChecked(t *testing.T) {
	var n atomic.Int32
	src := &Source{BaseURL: server(t, &n).URL}
	if _, err := newScene(context.Background(), src, []Painting{painting("r.jpg")}, Options{Paint: 30, Dwell: 20 * time.Second}); err == nil {
		t.Error("a dwell shorter than the painting time should fail")
	}
	if _, err := newScene(context.Background(), src, []Painting{painting("x.jpg")}, Options{}); err == nil {
		t.Error("no painting that loads should fail")
	}
}

func TestFilter(t *testing.T) {
	count := func(f string) (n int) {
		for _, p := range Paintings {
			if p.Matches(f) {
				n++
			}
		}
		return n
	}
	all := len(Paintings)
	if count("") != all || count("  ") != all {
		t.Error("an empty filter should match everything")
	}
	monet, impressionism := count("MONET"), count("impressionism")
	if monet == 0 || impressionism <= monet || impressionism >= all {
		t.Errorf("monet %d, impressionism %d of %d", monet, impressionism, all)
	}
	if count("manet") != 1 || count("cezanne") != 1 || count("van gogh") < 5 {
		t.Errorf("manet %d, cezanne %d, van gogh %d", count("manet"), count("cezanne"), count("van gogh"))
	}
	var n atomic.Int32
	src := &Source{BaseURL: server(t, &n).URL}
	if _, err := newScene(context.Background(), src, []Painting{painting("r.jpg")}, Options{Filter: "picasso"}); !errors.Is(err, ErrBadOptions) {
		t.Errorf("a filter matching nothing: %v", err)
	}
}

func TestChoosePaintings(t *testing.T) {
	var n atomic.Int32
	src := &Source{BaseURL: server(t, &n).URL}
	paintings := []Painting{painting("r.jpg"), painting("g.jpg"), painting("b.jpg")}
	s, err := newScene(context.Background(), src, paintings, Options{Paintings: []string{"G.JPG", " b.jpg"}})
	if err != nil {
		t.Fatal(err)
	}
	if len(s.paintings) != 2 || s.paintings[0].File != "g.jpg" || s.paintings[1].File != "b.jpg" {
		t.Errorf("chose %v", s.paintings)
	}
	if _, err := newScene(context.Background(), src, paintings, Options{Paintings: []string{"Mona Lisa"}}); !errors.Is(err, ErrBadOptions) {
		t.Errorf("an unknown title: %v", err)
	}
}

func TestCaptionsUseTheSmallFont(t *testing.T) {
	for _, p := range Paintings {
		for _, r := range p.Caption {
			if !strings.ContainsRune("ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789 -.:", r) {
				t.Errorf("%s: caption has %q, which the small font can't draw", p.Title, r)
			}
		}
		if p.Crop.Width <= 0 {
			t.Errorf("%s: no crop width", p.Title)
		}
	}
}

func TestNeverBlankOncePainted(t *testing.T) {
	var n atomic.Int32
	src := &Source{BaseURL: server(t, &n).URL}
	s, err := newScene(context.Background(), src, []Painting{painting("red.jpg"), painting("green.jpg")}, Options{Paint: 3, Dwell: 12 * time.Second, Label: true})
	if err != nil {
		t.Fatal(err)
	}
	c := matrix.NewCanvas()
	waitForNext(t, s, c, time.Second)
	for at := 3 * time.Second; at < 12*time.Second; at += 100 * time.Millisecond {
		c.Clear()
		s.Render(c, at)
		if c.Pix[5][32] == (color.RGBA{}) || c.Pix[5][32] == (color.RGBA{0, 0, 0, 255}) {
			t.Fatalf("blank at %v", at)
		}
	}
}
