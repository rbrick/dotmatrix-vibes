// Package picture turns a picture (a painting, a photo) into what the panel
// shows: cropped to the panel's 2:1 shape, or fitted whole with its edges
// continued to fill the sides, each LED the average of the part of the
// picture behind it, with dark tones lifted so the LEDs don't show them as
// black.
package picture

import (
	"errors"
	"fmt"
	"image"
	"image/color"
	"math"

	"dotmatrix/matrix"
)

// Options says which part of the picture to show and how to adjust it.
type Options struct {
	Top, Left, Width float64 // crop, as fractions of the picture's height, width and width
	Fit              bool    // the whole picture instead of a crop
	Gamma            float64 // < 1 lifts dark tones
	Saturation       float64 // > 1 strengthens colours
}

// Convert turns a picture into what the panel shows: each LED is the average
// colour of the part of the picture behind it, adjusted by Gamma and
// Saturation.
func Convert(src image.Image, o Options) (*matrix.Canvas, error) {
	b := src.Bounds()
	if b.Empty() {
		return nil, errors.New("empty picture")
	}
	W, H := float64(b.Dx()), float64(b.Dy())
	// The picture area behind the panel's outW×outH LEDs, placed at offX, offY.
	x0, y0, cw, ch := float64(b.Min.X), float64(b.Min.Y), W, H
	outW, outH, offX, offY := matrix.Width, matrix.Height, 0, 0
	if o.Fit {
		scale := math.Min(float64(matrix.Width)/W, float64(matrix.Height)/H)
		outW, outH = max(1, int(math.Round(W*scale))), max(1, int(math.Round(H*scale)))
		offX, offY = (matrix.Width-outW)/2, (matrix.Height-outH)/2
	} else {
		cw = W * o.Width
		ch = cw * matrix.Height / matrix.Width
		x0 += W * o.Left
		y0 += H * o.Top
		if o.Width <= 0 || o.Left < 0 || o.Top < 0 || x0+cw > float64(b.Max.X)+0.5 || y0+ch > float64(b.Max.Y)+0.5 {
			return nil, fmt.Errorf("crop is not inside the picture: with width %g the crop is %.3f of the height tall, so top can be at most %.3f and left at most %.3f",
				o.Width, ch/H, 1-ch/H, 1-o.Width)
		}
	}

	c := matrix.NewCanvas()
	for oy := 0; oy < matrix.Height; oy++ {
		py := min(max(oy-offY, 0), outH-1) // beyond the picture, repeat its edge
		sy0 := int(y0 + ch*float64(py)/float64(outH))
		sy1 := max(sy0+1, int(y0+ch*float64(py+1)/float64(outH)))
		for ox := 0; ox < matrix.Width; ox++ {
			px := min(max(ox-offX, 0), outW-1)
			sx0 := int(x0 + cw*float64(px)/float64(outW))
			sx1 := max(sx0+1, int(x0+cw*float64(px+1)/float64(outW)))
			var r, g, bl, n float64
			for y := sy0; y < min(sy1, b.Max.Y); y++ {
				for x := sx0; x < min(sx1, b.Max.X); x++ {
					cr, cg, cb, _ := src.At(x, y).RGBA()
					r += float64(cr >> 8)
					g += float64(cg >> 8)
					bl += float64(cb >> 8)
					n++
				}
			}
			if n > 0 {
				r, g, bl = r/n, g/n, bl/n
			}
			c.Pix[oy][ox] = Adjust(r, g, bl, o)
		}
	}
	return c, nil
}

// Adjust lifts dark tones by o.Gamma and scales saturation by o.Saturation.
func Adjust(r, g, b float64, o Options) color.RGBA {
	l := 0.299*r + 0.587*g + 0.114*b
	f := func(v float64) uint8 {
		v = l + (v-l)*o.Saturation
		v = math.Max(0, math.Min(255, v))
		return uint8(math.Round(255 * math.Pow(v/255, o.Gamma)))
	}
	return color.RGBA{f(r), f(g), f(b), 255}
}
