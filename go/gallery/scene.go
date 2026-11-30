package gallery

import (
	"context"
	"errors"
	"fmt"
	"image/color"
	"math/rand/v2"
	"strings"
	"sync"
	"time"

	"dotmatrix/matrix"
	"dotmatrix/paintanim"
)

// Options configures a Scene.
type Options struct {
	Paint   float64       // seconds spent painting each picture, 1-600; default 30
	Dwell   time.Duration // time per painting, painting included; default 90s, at least Paint+5s
	Shuffle bool          // a random order (each painting once per round) instead of the list's
	Label   bool          // after painting, scroll the title, artist and year along the bottom
	Filter  string        // only paintings whose artist or movement contains this (any case); "" is all
	// Paintings, if not empty, are the titles of the paintings to show
	// (any case); the filter applies to them too.
	Paintings []string
}

// Matches reports whether a painting is one a filter picks: its artist or
// movement contains the filter, ignoring case and accents. So "monet" is
// Monet's, "impressionism" is Impressionist and Post-Impressionist, and ""
// is every painting.
func (p Painting) Matches(filter string) bool {
	f := fold(strings.TrimSpace(filter))
	return f == "" || strings.Contains(fold(p.Artist), f) || strings.Contains(fold(p.Movement), f)
}

// fold lowercases s and drops the accents used in the artists' names.
func fold(s string) string {
	return strings.NewReplacer("é", "e", "É", "e", "è", "e", "ü", "u").Replace(strings.ToLower(s))
}

// ErrBadOptions means the options were out of range.
var ErrBadOptions = errors.New("gallery: bad options")

// Scene shows the paintings one after another.
type Scene struct {
	Options
	src       *Source
	paintings []Painting

	mu       sync.Mutex
	order    []int // indexes into paintings for this round
	pos      int   // position in order of the painting shown
	cur      shown
	next     *loaded
	fetching bool
	failed   time.Time // when a prefetch last failed; retried a minute later
}

type loaded struct {
	index  int
	canvas *matrix.Canvas
}

type shown struct {
	index int
	anim  *paintanim.Scene
	since time.Duration // elapsed when it started
}

// captionHold is how long the caption stays once it has scrolled through.
const captionHold = 3 * time.Second

// captionSpeed is how fast the caption scrolls, in pixels a second.
const captionSpeed = 20.0

// New checks the options and loads the first painting, so a network
// problem is reported straight away. If a painting can't be loaded, the
// next one is tried.
func New(ctx context.Context, src *Source, opts Options) (*Scene, error) {
	return newScene(ctx, src, Paintings, opts)
}

func newScene(ctx context.Context, src *Source, paintings []Painting, opts Options) (*Scene, error) {
	if len(paintings) == 0 {
		return nil, errors.New("gallery: no paintings")
	}
	if opts.Paint == 0 {
		opts.Paint = 30
	}
	if opts.Paint < 1 || opts.Paint > 600 {
		return nil, fmt.Errorf("%w: painting time must be between 1 and 600 seconds", ErrBadOptions)
	}
	if opts.Dwell == 0 {
		opts.Dwell = 90 * time.Second
	}
	if min := time.Duration(opts.Paint*float64(time.Second)) + 5*time.Second; opts.Dwell < min {
		return nil, fmt.Errorf("%w: dwell must be at least %g seconds (painting time + 5)", ErrBadOptions, min.Seconds())
	}
	picked := map[string]bool{}
	for _, title := range opts.Paintings {
		key := fold(strings.TrimSpace(title))
		found := false
		for _, p := range paintings {
			found = found || fold(p.Title) == key
		}
		if !found {
			return nil, fmt.Errorf("%w: no painting called %q", ErrBadOptions, title)
		}
		picked[key] = true
	}
	var chosen []Painting
	for _, p := range paintings {
		if p.Matches(opts.Filter) && (len(picked) == 0 || picked[fold(p.Title)]) {
			chosen = append(chosen, p)
		}
	}
	if len(chosen) == 0 {
		return nil, fmt.Errorf("%w: none of the chosen paintings' artists or movements match %q", ErrBadOptions, opts.Filter)
	}
	s := &Scene{Options: opts, src: src, paintings: chosen}
	s.newRound(-1)
	first, err := s.load(ctx, 0)
	if err != nil {
		return nil, err
	}
	s.show(first, 0)
	return s, nil
}

// newRound picks the order of the next round, not starting with last.
func (s *Scene) newRound(last int) {
	s.order = make([]int, len(s.paintings))
	for i := range s.order {
		s.order[i] = i
	}
	if s.Shuffle {
		rand.Shuffle(len(s.order), func(i, j int) { s.order[i], s.order[j] = s.order[j], s.order[i] })
		if len(s.order) > 1 && s.order[0] == last {
			s.order[0], s.order[1] = s.order[1], s.order[0]
		}
	}
	s.pos = 0
}

// load downloads the painting at position pos of the order, or the first
// after it that loads; it returns its position.
func (s *Scene) load(ctx context.Context, pos int) (loaded, error) {
	s.mu.Lock()
	order := append([]int(nil), s.order...)
	s.mu.Unlock()
	var errs []error
	for i := range order {
		index := order[(pos+i)%len(order)]
		c, err := s.src.Canvas(ctx, s.paintings[index])
		if err == nil {
			return loaded{index, c}, nil
		}
		errs = append(errs, err)
		if ctx.Err() != nil {
			break
		}
	}
	return loaded{}, fmt.Errorf("gallery: %w", errors.Join(errs...))
}

// show starts painting l; s.mu is held (or s is new).
func (s *Scene) show(l loaded, elapsed time.Duration) {
	for i, index := range s.order {
		if index == l.index {
			s.pos = i
		}
	}
	s.cur = shown{index: l.index, since: elapsed, anim: paintanim.New(l.canvas, paintanim.Options{Seconds: s.Paint})}
}

// prefetch loads the next painting in the background; s.mu is held.
func (s *Scene) prefetch() {
	s.fetching = true
	pos := s.pos + 1
	if pos >= len(s.order) {
		s.newRound(s.cur.index)
		pos = 0
	}
	go func() {
		ctx, cancel := context.WithTimeout(context.Background(), 5*time.Minute)
		defer cancel()
		next, err := s.load(ctx, pos)
		s.mu.Lock()
		defer s.mu.Unlock()
		s.fetching = false
		if err != nil {
			s.failed = time.Now()
			return
		}
		s.next = &next
	}()
}

// Current returns the painting on the panel.
func (s *Scene) Current() Painting {
	s.mu.Lock()
	defer s.mu.Unlock()
	return s.paintings[s.cur.index]
}

// Render implements matrix.Scene.
func (s *Scene) Render(c *matrix.Canvas, elapsed time.Duration) time.Duration {
	s.mu.Lock()
	if elapsed-s.cur.since >= s.Dwell && s.next != nil {
		s.show(*s.next, elapsed)
		s.next = nil
	}
	if s.next == nil && !s.fetching && time.Since(s.failed) > time.Minute {
		s.prefetch()
	}
	cur := s.cur
	s.mu.Unlock()

	t := elapsed - cur.since
	wait := cur.anim.Render(c, t)
	if wait < 0 {
		wait = time.Hour
	}
	// Wake up when the dwell ends, to move on (or retry a failed download).
	if left := s.Dwell - t; left > 0 {
		wait = min(wait, left)
	} else {
		wait = min(wait, time.Second)
	}
	if s.Label {
		wait = min(wait, s.drawCaption(c, s.paintings[cur.index].Caption, t))
	}
	return wait
}

// drawCaption scrolls the caption along the bottom once the painting is
// finished, then holds its end for a moment and removes it. It returns how
// long until the caption next changes.
func (s *Scene) drawCaption(c *matrix.Canvas, caption string, t time.Duration) time.Duration {
	start := time.Duration(s.Paint*float64(time.Second)) + 2*time.Second
	if t < start {
		return start - t
	}
	const band = matrix.SmallTextHeight + 2
	width := matrix.SmallTextWidth(caption)
	travel := max(0, width-(matrix.Width-2)) // pixels to scroll so the end shows
	scroll := time.Duration(float64(travel) / captionSpeed * float64(time.Second))
	end := 1*time.Second + scroll + captionHold // a second before scrolling starts
	if t-start >= end {
		return time.Hour
	}
	shift := 0
	if d := t - start - time.Second; d > 0 {
		shift = min(travel, int(d.Seconds()*captionSpeed))
	}
	y0 := matrix.Height - band
	for y := y0; y < matrix.Height; y++ {
		for x := range matrix.Width {
			c.Pix[y][x] = color.RGBA{0, 0, 0, 255}
		}
	}
	c.DrawSmallText(1-shift, y0+1, caption, color.RGBA{230, 220, 190, 255})
	if shift < travel {
		return time.Second / time.Duration(captionSpeed)
	}
	return start + end - t
}
