package main

import (
	"context"
	"encoding/json"
	"errors"
	"fmt"
	"image/png"
	"io"
	"net/http"
	"strconv"
	"time"

	"dotmatrix/gallery"
	"dotmatrix/matrix"
)

// paintingNow is a painting in the gallery.
type paintingNow struct {
	Title    string `json:"title"`
	Artist   string `json:"artist"`
	Year     string `json:"year"`
	Movement string `json:"movement"`
	File     string `json:"file"` // on Wikimedia Commons
}

func paintingNowOf(p gallery.Painting) *paintingNow {
	return &paintingNow{p.Title, p.Artist, p.Year, p.Movement, p.File}
}

// handleGallery serves the art gallery: the slideshow, the list of
// paintings, each painting's picture, and showing one still.
func handleGallery(mux *http.ServeMux, player *matrix.Player, persist func()) {
	mux.HandleFunc("POST /api/gallery", func(w http.ResponseWriter, r *http.Request) {
		req := galleryRequest{Shuffle: true, Label: true}
		if err := json.NewDecoder(http.MaxBytesReader(w, r.Body, maxBody)).Decode(&req); err != nil && err != io.EOF {
			http.Error(w, "invalid JSON: "+err.Error(), http.StatusBadRequest)
			return
		}
		s, err := req.scene()
		if err != nil {
			code := http.StatusBadGateway // couldn't download a painting
			if errors.Is(err, gallery.ErrBadOptions) {
				code = http.StatusBadRequest
			}
			http.Error(w, err.Error(), code)
			return
		}
		player.Show(s)
		persist()
		writeState(w, player)
	})
	mux.HandleFunc("GET /api/gallery", func(w http.ResponseWriter, r *http.Request) {
		list := make([]*paintingNow, len(gallery.Paintings))
		for i, p := range gallery.Paintings {
			list[i] = paintingNowOf(p)
		}
		w.Header().Set("Content-Type", "application/json")
		json.NewEncoder(w).Encode(list)
	})
	mux.HandleFunc("GET /api/gallery/{n}/picture.png", func(w http.ResponseWriter, r *http.Request) {
		n, err := strconv.Atoi(r.PathValue("n"))
		if err != nil || n < 0 || n >= len(gallery.Paintings) {
			http.NotFound(w, r)
			return
		}
		c, err := gallerySource.Canvas(r.Context(), gallery.Paintings[n])
		if err != nil {
			http.Error(w, err.Error(), http.StatusBadGateway)
			return
		}
		w.Header().Set("Content-Type", "image/png")
		w.Header().Set("Cache-Control", "max-age=86400")
		png.Encode(w, c)
	})
	mux.HandleFunc("POST /api/gallery/show", func(w http.ResponseWriter, r *http.Request) {
		var req struct {
			Painting string `json:"painting"`
		}
		if err := json.NewDecoder(http.MaxBytesReader(w, r.Body, maxBody)).Decode(&req); err != nil {
			http.Error(w, `expected {"painting":"<title>"}`, http.StatusBadRequest)
			return
		}
		p, ok := gallery.Find(req.Painting)
		if !ok {
			http.Error(w, fmt.Sprintf("no painting called %q", req.Painting), http.StatusBadRequest)
			return
		}
		ctx, cancel := context.WithTimeout(r.Context(), time.Minute)
		defer cancel()
		c, err := gallerySource.Canvas(ctx, p)
		if err != nil {
			http.Error(w, err.Error(), http.StatusBadGateway)
			return
		}
		player.ShowImage(c)
		persist()
		writeState(w, player)
	})
}
