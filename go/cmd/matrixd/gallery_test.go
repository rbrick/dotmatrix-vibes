package main

import (
	"image"
	"image/color"
	"image/png"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"

	"dotmatrix/gallery"
	"dotmatrix/matrix"
)

// fakeCommons serves a solid orange picture for every painting.
func fakeCommons(t *testing.T) {
	t.Helper()
	srv := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		img := image.NewRGBA(image.Rect(0, 0, 400, 300))
		for i := 0; i < len(img.Pix); i += 4 {
			img.Pix[i], img.Pix[i+1], img.Pix[i+2], img.Pix[i+3] = 240, 120, 20, 255
		}
		png.Encode(w, img)
	}))
	t.Cleanup(srv.Close)
	old := gallerySource
	gallerySource = &gallery.Source{BaseURL: srv.URL}
	t.Cleanup(func() { gallerySource = old })
}

func TestGalleryPictureAndShow(t *testing.T) {
	fakeCommons(t)
	p := newPlayer(t)
	saves := 0
	mux := http.NewServeMux()
	handleGallery(mux, p, func() { saves++ })

	rec := httptest.NewRecorder()
	mux.ServeHTTP(rec, httptest.NewRequest("GET", "/api/gallery/0/picture.png", nil))
	if rec.Code != http.StatusOK || rec.Header().Get("Content-Type") != "image/png" {
		t.Fatalf("picture: %d %s", rec.Code, rec.Body)
	}
	img, err := png.Decode(rec.Body)
	if err != nil || img.Bounds().Dx() != matrix.Width || img.Bounds().Dy() != matrix.Height {
		t.Fatalf("picture is %v, %v", img.Bounds(), err)
	}
	rec = httptest.NewRecorder()
	mux.ServeHTTP(rec, httptest.NewRequest("GET", "/api/gallery/999/picture.png", nil))
	if rec.Code != http.StatusNotFound {
		t.Errorf("painting 999: %d", rec.Code)
	}

	rec = httptest.NewRecorder()
	title := strings.ToUpper(gallery.Paintings[0].Title)
	mux.ServeHTTP(rec, httptest.NewRequest("POST", "/api/gallery/show", strings.NewReader(`{"painting":"`+title+`"}`)))
	if rec.Code != http.StatusOK || !strings.Contains(rec.Body.String(), `"mode":"image"`) {
		t.Fatalf("show: %d %s", rec.Code, rec.Body)
	}
	if saves != 1 {
		t.Errorf("saved %d times, want 1", saves)
	}
	frame, _ := p.Frame()
	if c := frame.Pix[16][32]; c.R < 200 || c.B > 80 {
		t.Errorf("panel shows %v, want the orange picture", color.RGBA(c))
	}

	rec = httptest.NewRecorder()
	mux.ServeHTTP(rec, httptest.NewRequest("POST", "/api/gallery/show", strings.NewReader(`{"painting":"Mona Lisa"}`)))
	if rec.Code != http.StatusBadRequest {
		t.Errorf("unknown painting: %d", rec.Code)
	}
}
