// Package gallery is a slideshow of famous paintings from the Google Art
// Project, the public-domain scans Google released on Wikimedia Commons.
// Each painting is painted onto the panel brushstroke by brushstroke, held
// for a while, then the next one is painted.
package gallery

import (
	"bytes"
	"context"
	"crypto/sha256"
	"encoding/hex"
	"fmt"
	"image"
	_ "image/jpeg"
	"image/png"
	"io"
	"net/http"
	"net/url"
	"os"
	"path/filepath"
	"strings"
	"sync"
	"time"

	"dotmatrix/matrix"
	"dotmatrix/picture"
)

// DefaultBaseURL serves a Commons file, scaled, at {base}/{name}?width=N.
const DefaultBaseURL = "https://commons.wikimedia.org/wiki/Special:FilePath"

// downloadWidth is plenty for averaging into 64 LEDs and keeps downloads
// to a few hundred KB.
const downloadWidth = 1280

// Source downloads paintings and caches what the panel shows of them.
type Source struct {
	BaseURL  string // default DefaultBaseURL
	CacheDir string // "" disables caching
	Client   *http.Client

	downloading sync.Mutex // one download at a time, to go easy on Commons
}

// DefaultSource downloads from Wikimedia Commons and caches the 64×32
// results under the user cache directory, so each painting is downloaded
// once.
func DefaultSource() *Source {
	s := &Source{BaseURL: DefaultBaseURL}
	if dir, err := os.UserCacheDir(); err == nil {
		s.CacheDir = filepath.Join(dir, "matrixd", "gallery")
	}
	return s
}

// Canvas returns the painting as the panel shows it.
func (s *Source) Canvas(ctx context.Context, p Painting) (*matrix.Canvas, error) {
	crop := p.Crop
	if crop.Gamma == 0 {
		crop.Gamma = 0.8
	}
	if crop.Saturation == 0 {
		crop.Saturation = 1.2
	}
	cacheFile := ""
	if s.CacheDir != "" {
		// Keyed by the file and the crop, so changing a crop redraws it.
		sum := sha256.Sum256(fmt.Appendf(nil, "%s|%+v", p.File, crop))
		cacheFile = filepath.Join(s.CacheDir, hex.EncodeToString(sum[:8])+".png")
		if data, err := os.ReadFile(cacheFile); err == nil {
			if img, err := png.Decode(bytes.NewReader(data)); err == nil {
				c := matrix.NewCanvas()
				c.DrawImage(img)
				return c, nil
			}
		}
	}
	s.downloading.Lock()
	img, err := s.download(ctx, p.File)
	s.downloading.Unlock()
	if err != nil {
		return nil, fmt.Errorf("%s: %w", p.Title, err)
	}
	c, err := picture.Convert(img, crop)
	if err != nil {
		return nil, fmt.Errorf("%s: %w", p.Title, err)
	}
	if cacheFile != "" && os.MkdirAll(s.CacheDir, 0o755) == nil {
		var buf bytes.Buffer
		png.Encode(&buf, c) // cannot fail writing to a buffer
		tmp := cacheFile + ".tmp"
		if os.WriteFile(tmp, buf.Bytes(), 0o644) == nil {
			os.Rename(tmp, cacheFile) // a failed cache write only costs a re-download
		}
	}
	return c, nil
}

func (s *Source) download(ctx context.Context, file string) (image.Image, error) {
	base := s.BaseURL
	if base == "" {
		base = DefaultBaseURL
	}
	u := fmt.Sprintf("%s/%s?width=%d", base, url.PathEscape(strings.ReplaceAll(file, " ", "_")), downloadWidth)
	req, err := http.NewRequestWithContext(ctx, "GET", u, nil)
	if err != nil {
		return nil, err
	}
	// Wikimedia asks clients to identify themselves.
	req.Header.Set("User-Agent", "dotmatrix-matrixd/1.0 (LED panel gallery)")
	client := s.Client
	if client == nil {
		client = &http.Client{Timeout: 2 * time.Minute}
	}
	resp, err := client.Do(req)
	if err != nil {
		return nil, err
	}
	defer resp.Body.Close()
	if resp.StatusCode != http.StatusOK {
		return nil, fmt.Errorf("downloading: %s", resp.Status)
	}
	img, _, err := image.Decode(io.LimitReader(resp.Body, 32<<20))
	if err != nil {
		return nil, fmt.Errorf("decoding: %w", err)
	}
	return img, nil
}
