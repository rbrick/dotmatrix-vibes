// Command paintpanel puts a picture (a painting, a photo) on the panel. It
// crops the picture to the panel's 2:1 shape, or fits the whole picture and
// continues its edges to fill the sides, averages the pixels behind each LED,
// lifts dark tones the LEDs would show as black, and sends the result to
// matrixd. -preview saves what the LEDs will show, to check a crop first.
//
//	paintpanel -in mona.jpg -top 0.095 -preview p.png -n   # just preview
//	paintpanel -in mona.jpg -top 0.095 -save "Mona Lisa"     # show and save as a scene
//	paintpanel -in 'https://commons.wikimedia.org/wiki/Special:FilePath/Mona_Lisa.jpg?width=1200' -fit
//	paintpanel -in wave.jpg -top 0.08 -animate 40               # watch it being painted
//
// -top and -left are where the crop starts, as fractions of the picture's
// height and width, and -w is the crop's width as a fraction of the
// picture's width (its height follows from the panel's 2:1 shape).
package main

import (
	"bytes"
	"encoding/json"
	"flag"
	"fmt"
	"image"
	"image/color"
	_ "image/gif"
	_ "image/jpeg"
	"image/png"
	"io"
	"log"
	"net/http"
	"os"
	"strings"
	"time"

	"dotmatrix/matrix"
	"dotmatrix/picture"
)

func main() {
	in := flag.String("in", "", "picture to show: a file, or an http(s) URL")
	var o picture.Options
	flag.Float64Var(&o.Top, "top", 0, "crop top, as a fraction of the picture's height")
	flag.Float64Var(&o.Left, "left", 0, "crop left, as a fraction of the picture's width")
	flag.Float64Var(&o.Width, "w", 1, "crop width, as a fraction of the picture's width")
	flag.BoolVar(&o.Fit, "fit", false, "show the whole picture, centred, continuing its edges to fill the panel")
	flag.Float64Var(&o.Gamma, "gamma", 0.8, "brightness curve; below 1 lifts dark tones")
	flag.Float64Var(&o.Saturation, "sat", 1.2, "saturation; above 1 strengthens colours")
	preview := flag.String("preview", "", "save what the LEDs will show to this PNG")
	dryRun := flag.Bool("n", false, "don't send to the panel")
	server := flag.String("server", "http://dotmatrix.local:8080", "matrixd address")
	save := flag.String("save", "", "also save the picture as a scene with this name")
	animate := flag.Float64("animate", 0, "show the picture being painted over this many seconds (1-600)")
	flag.Parse()
	if *in == "" {
		flag.Usage()
		os.Exit(2)
	}

	src, err := load(*in)
	if err != nil {
		log.Fatal(err)
	}
	c, err := picture.Convert(src, o)
	if err != nil {
		log.Fatal(err)
	}
	if *preview != "" {
		if err := writePNG(*preview, ledPreview(c)); err != nil {
			log.Fatal(err)
		}
	}
	if *dryRun {
		return
	}
	var buf bytes.Buffer
	if err := png.Encode(&buf, c); err != nil {
		log.Fatal(err)
	}
	if *animate > 0 {
		// matrixd paints it on the panel: ground, block-in, then detail.
		body, _ := json.Marshal(map[string]any{"seconds": *animate, "image": buf.Bytes()})
		err = post(*server+"/api/paint", "application/json", bytes.NewReader(body))
	} else {
		err = post(*server+"/api/image", "image/png", &buf)
	}
	if err != nil {
		log.Fatal(err)
	}
	if *save != "" {
		body, _ := json.Marshal(map[string]string{"name": *save})
		if err := post(*server+"/api/scenes", "application/json", bytes.NewReader(body)); err != nil {
			log.Fatal(err)
		}
	}
}

// load reads a picture from a file or an http(s) URL.
func load(in string) (image.Image, error) {
	var r io.Reader
	if strings.HasPrefix(in, "http://") || strings.HasPrefix(in, "https://") {
		req, err := http.NewRequest("GET", in, nil)
		if err != nil {
			return nil, err
		}
		req.Header.Set("User-Agent", "dotmatrix-paintpanel/1.0") // Wikimedia asks for one
		resp, err := (&http.Client{Timeout: time.Minute}).Do(req)
		if err != nil {
			return nil, err
		}
		defer resp.Body.Close()
		if resp.StatusCode != http.StatusOK {
			return nil, fmt.Errorf("fetching %s: %s", in, resp.Status)
		}
		r = resp.Body
	} else {
		f, err := os.Open(in)
		if err != nil {
			return nil, err
		}
		defer f.Close()
		r = f
	}
	img, _, err := image.Decode(r)
	if err != nil {
		return nil, fmt.Errorf("decoding %s: %w", in, err)
	}
	return img, nil
}

// ledPreview draws the panel as its LEDs will look (16 levels a channel
// after the driver's gamma curve), each LED a 7×7 block with a dark gap.
func ledPreview(c *matrix.Canvas) image.Image {
	const scale = 8
	img := image.NewRGBA(image.Rect(0, 0, matrix.Width*scale, matrix.Height*scale))
	for y := 0; y < matrix.Height*scale; y++ {
		for x := 0; x < matrix.Width*scale; x++ {
			col := color.RGBA{0, 0, 0, 255}
			if x%scale != scale-1 && y%scale != scale-1 {
				q := matrix.Quantize(c.Pix[y/scale][x/scale])
				col = color.RGBA{uint8(q>>8&15) * 17, uint8(q>>4&15) * 17, uint8(q&15) * 17, 255}
			}
			img.Set(x, y, col)
		}
	}
	return img
}

func writePNG(path string, img image.Image) error {
	f, err := os.Create(path)
	if err != nil {
		return err
	}
	if err := png.Encode(f, img); err != nil {
		f.Close()
		return err
	}
	return f.Close()
}

func post(url, contentType string, body io.Reader) error {
	resp, err := (&http.Client{Timeout: 30 * time.Second}).Post(url, contentType, body)
	if err != nil {
		return err
	}
	defer resp.Body.Close()
	if resp.StatusCode != http.StatusOK {
		msg, _ := io.ReadAll(io.LimitReader(resp.Body, 500))
		return fmt.Errorf("%s: %s %s", url, resp.Status, strings.TrimSpace(string(msg)))
	}
	return nil
}
