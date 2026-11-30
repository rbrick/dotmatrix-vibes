# Pico + Seengreat adapter + 64x32 HUB75 panel

Text on a Waveshare-style 64x32 (1/16 scan) HUB75 panel, driven by an original Raspberry Pi Pico (RP2040) on a Seengreat RGB Matrix Adapter Board V3.9.

- `matrix_fw.c`: firmware that turns the Pico into a USB-serial framebuffer (4096 colours), controlled from Go.
- `go/`: Go library (`go/matrix`), HTTP server (`go/cmd/matrixd`), prayer times (`go/prayer`, `go/prayerclock`), Connect 4 (`go/connect4`), planets (`go/planets`), Pokémon (`go/pokemon`).
- `hub75_test.c`: standalone bit-banged test that shows HELLO! / PICO / V3.9 without a host.
- `main.c` (PIO driver) and `diagnostic.c` are earlier attempts that never worked on this hardware.

## Hardware checklist (each of these cost a debugging session)

- **Pico orientation:** the Pico's micro-USB goes at the same end as the adapter's USB-C port (there is a USB symbol on the adapter's Pico outline). Fitted backwards, the Pico boots and blinks normally but the adapter's 5 V lands on GP14, which damaged an adapter's buffers.
- **Ribbon into the panel's INPUT connector.** The output connector shows nothing.
- **Power the adapter** through its USB-C or DC jack (5 V, several amps) and run its PWR OUT to the panel's VCC/GND. The Pico's USB alone does not power the adapter's level shifters.
- **Pico 2 W is not supported** by the adapter (per Seengreat). Original Pico, Pico W and Pico 2 are.

## Pin map (Seengreat V3.9)

| HUB75 | Pico | HUB75 | Pico |
|---|---|---|---|
| R1, G1, B1 | GP2, GP3, GP4 | A, B, C, D, E | GP8, GP9, GP10, GP11, GP12 |
| R2, G2, B2 | GP5, GP6, GP7 | CLK, LAT, OE | GP13, GP14, GP15 |

V3.8 and earlier boards use a different map; set `PINOUT` to 1 in `hub75_test.c` for those.

## Build and flash

```bash
export PICO_SDK_PATH=/tmp/pico-sdk
export PICO_TOOLCHAIN_PATH=/tmp/pico-tools/arm-gnu-toolchain-14.2.rel1-x86_64-arm-none-eabi
cmake -S . -B build-rp2040 -G Ninja -DPICO_BOARD=pico
cmake --build build-rp2040 --target matrix_fw   # or hub75_test
```

Hold BOOTSEL while plugging in the Pico, then copy `build-rp2040/matrix_fw.uf2` to the `RPI-RP2` drive. The panel shows a dim yellow border until a host sends a frame.

## Controlling it from Go

Your user needs access to the Pico's serial port. Once:

```bash
echo 'SUBSYSTEM=="tty", ATTRS{idVendor}=="2e8a", MODE="0666"' | sudo tee /etc/udev/rules.d/99-pico.rules
sudo udevadm control --reload && sudo udevadm trigger
```

### HTTP server

```bash
cd go && go run ./cmd/matrixd            # http://127.0.0.1:8080 has a control page
go run ./cmd/matrixd -addr :8080         # reachable from other machines on the network (no auth!)
```

The control page is `go/cmd/matrixd/web`, embedded in `matrixd`. It's built with [Preact](https://preactjs.com) and [htm](https://github.com/developit/htm): React-style components and hooks, with templates as tagged strings instead of JSX. That way there's no build step, and the page is plain ES modules the Pi serves as files. `web/vendor/preact-htm.js` is a pinned copy of htm's 13 KB Preact build, so the page works without the internet. In `web/js`:

- `app.js` is the page: the status line, the live preview and the tabs, each a list of sections.
- `lib/ui.js` has the components: `Card`, `Field`, `NumberField`, `SelectField`, `Check`, `Button`, `Row`, `PictureItem` and others.
- `lib/store.js` holds each display's settings, in the shape its API takes. `useSettings(mode)` binds a section to them, `specFor(mode)` is what to send (shared by the section and the rotation), and `loadSpec(state)` fills them from what the panel shows.
- `sections/*.js` has a section per display, mostly a `Card` of fields bound to its settings.
- `canvas/` has the live preview and the paint and picture tools, which draw on canvases and are wrapped by their sections.

Page files are served with `Cache-Control: no-cache`, so a reload always picks up an update.

```bash
curl -d 'Hello world' -H 'Content-Type: text/plain' localhost:8080/api/text
curl -d '{"text":"HI\nTHERE","color":"#ff8000","scroll":"never"}' localhost:8080/api/text
curl -d 'I :heart: GO 🔥' -H 'Content-Type: text/plain' localhost:8080/api/text
curl localhost:8080/api/emoji            # list built-in emoji and their :shortcodes:
curl -d '{"brightness":60}' localhost:8080/api/brightness
curl --data-binary @picture.png localhost:8080/api/image
curl -X POST localhost:8080/api/clear
curl localhost:8080/api/state
```

**Live preview.** The top of the control page shows what the panel is showing, drawn as round, glowing LEDs and updated up to 20 times a second. It shows what the LEDs really do: the panel's 16 levels per colour and the driver's brightness curve, so colours too dim for the panel look dim (or off) in the preview too. It works with no panel connected, so you can try scenes on a laptop. Frames come over the page's live connection (below), sent only when the picture changes. Other clients can use `GET /api/frame/stream` (server-sent events: `brightness,base64` of 64×32 RGB bytes at the panel's 16 levels).

**Live updates and shared painting.** Each open control page keeps one WebSocket to `matrixd`, `GET /api/live` (described in `go/cmd/matrixd/live.go`). Over it, the server pushes the panel's state whenever it changes, the preview's frames, and the Connect 4 game after every move (yours, the computer's, or one made on a controller or another page). Nothing on the page polls the server except the Controllers tab, and only while it's open. Painting on the Paint tab also goes through it, so phones and computers painting at once share one picture. Each page sends only the pixels it changes, and the server applies them to its copy of the painting and passes them to the other pages. Two people can paint together without overwriting each other. Undo and redo put back only your own strokes. The painting is saved a second after painting stops. If the panel was showing something else, the first stroke starts from what it showed. `GET /api/frame/stream` still serves frames as server-sent events for other clients.

**Paint.** Open the control page's **Paint** tab and the preview becomes a canvas: draw on it with the mouse or a finger and each change goes straight to the panel. The first stroke starts from whatever the panel is showing, so you can paint over text or a scene. Tools: brush (round or square tip, 1–7 px), spray can, rainbow brush, eraser, fill (fills the area of one colour, as the panel shows it), colour picker and emoji stamp. Drag any built-in emoji onto the picture (7–28 px), or tap one and click to stamp it. There's undo/redo (Ctrl+Z / Ctrl+Shift+Z), a mirror mode for symmetric pictures, and keyboard shortcuts B, S, R, E, F, I, T for the tools. Paintings are sent as images (`POST /api/image`), so they're saved like any other picture; keep one with **Save what's showing**.

**AI agents can draw too.** `matrixd` is an MCP server at `/mcp`, so Claude Code, Claude Desktop or any other MCP client can look at the panel and paint on it. This repository's `.mcp.json` connects Claude Code to `http://dotmatrix.local:8080/mcp` (approve it when Claude Code asks); elsewhere, add it with:

```bash
claude mcp add --transport http dotmatrix http://dotmatrix.local:8080/mcp
```

Tools: `view_panel` returns a picture of what the panel shows (each LED an 8×8 block, grid lines every 8 LEDs); `draw` runs a list of operations (`pixel`, `line`, `rect`, `circle`, `fill`, `text`, `sprite`, `clear`) on what the panel shows, or on black with `"base":"blank"`, then shows the result and returns a picture of it; `read_pixels` returns a region's exact colours as palette rows, the same format `sprite` takes. Like Paint, drawing replaces the panel's content with a still picture that's saved like any other. There's no authentication, the same as the rest of the API, so only expose `matrixd` on a network you trust.

**Paintings and photos.** `go/cmd/paintpanel` turns a picture into a panel picture: it crops it to the panel's 2:1 shape (or, with `-fit`, shows the whole picture and continues its edges to fill the sides), averages the pixels behind each LED, and lifts dark tones that the LEDs would show as black. `-preview` saves what the LEDs will show, so try crops with `-n` (don't send) first. `-top`/`-left` are where the crop starts as fractions of the picture's height/width, and `-w` is its width as a fraction of the picture's width. `-in` also takes an http(s) URL, such as a Wikimedia Commons `Special:FilePath/…?width=1200` link. The conversion is `go/picture`, shared with the art gallery.

```bash
cd go
go run ./cmd/paintpanel -in pearl.jpg -top 0.19 -n -preview p.png      # check the crop
go run ./cmd/paintpanel -in pearl.jpg -top 0.19 -save "Girl with a Pearl Earring"
```

Dark paintings often want `-gamma` below the default 0.8 and busy ones more `-sat`. Crops that worked: Mona Lisa `-top 0.095 -gamma 0.72 -sat 1.25`, The Starry Night `-gamma 0.72 -sat 1.4`, The Kiss `-w 0.62 -left 0.2 -sat 1.5`, Girl with a Pearl Earring `-top 0.19`.

**Watch it being painted.** `POST /api/paint` shows a picture being painted, the way a painter works: a toned ground washed across the canvas, a loose block-in of the big colour masses with a large brush (darks before lights), smaller brushes refining what's still off, then single-pixel touches that end exactly on the picture. Strokes follow the forms (across the brightness gradient), after Hertzmann's painterly rendering. The control page's **🖌 Watch it painted** (under Saved scenes) repaints whatever is showing; save it as a scene to replay it. To paint your own picture, use **Paint a picture** on the control page's Paint tab: choose or drop an image, frame it on the 64×32 preview (fill the panel and drag to choose the crop, or show the whole picture; zoom, brighten and colour as with `paintpanel`), then **🖌 Paint it** or **Show now**. `paintpanel -animate 40` paints a picture over 40 seconds, and the MCP `draw` tool takes `"animate": 40`. The code is `go/paintanim`.

```bash
curl -d '{"seconds":40}' localhost:8080/api/paint                       # repaint what's showing
curl -d '{"seconds":40,"loop":true,"image":"'$(base64 < pic.png)'"}' localhost:8080/api/paint
```

`loop` paints again with new strokes after showing the finished picture for 20 seconds. A painting is saved like any other display, and showing it again (or restarting matrixd) paints it from the start.

`/api/text` fields: `text` (up to 4 lines, `\n`-separated), `color`/`background` (`#rrggbb` or a name like `red`), `align` (`left`/`center`/`right`), `scroll` (`auto` scrolls only the lines too wide for the panel, `always` scrolls every line, `never`), `speed` (px/s). Each line scrolls on its own, looping at its own length, so a short heading stays put above a long scrolling message.

Emoji: text can contain emoji characters (❤️ 🔥 ⭐ 😎 👾 😂 💩 🪐 🔭 …) or `:shortcodes:` (`:heart:`, `:fire:`, `:invader:`, `:joy:`/`:lol:`, `:poop:`, `:planet:`, `:telescope:` …). They're 7×7 colour sprites defined in `go/matrix/emoji.go`; add your own there. Unsupported emoji show as `?`. Curly quotes, dashes and `…` (which phones type automatically) are drawn as their plain ASCII forms, so `don’t` shows as `don't`.

Inline colours: a colour name or hex code between colons changes the colour of the text after it, so `:pink:Hello :#00ff80:world` is pink then green. Names are those `color` accepts (`red`, `green`, `blue`, `yellow`, `cyan`, `magenta`, `orange`, `purple`, `pink`, `white`, `black`); hex needs the `#` (`:#f80:` works too), so words like `:add:` stay text. `:default:` goes back to the text's `color`. A colour lasts until the end of its line, so `:yellow:Jummah\nMubarak` colours only the first line. Emoji and sprites keep their own colours.

```bash
curl -d ':pink:I :red::heart::default: :cyan:GO' -H 'Content-Type: text/plain' localhost:8080/api/text
```

**State is saved.** After every change, `matrixd` writes what the panel shows (text, prayer clock, planet, rotation, game or image) and the brightness to `~/.config/matrixd/state.json`, and restores it on the next start. Passing `-text`, `-prayer` or `-rotate` overrides the saved state for that start; `-state other.json` uses a different file and `-state ''` turns saving off.

### Saved scenes

Save whatever the panel is showing (text with its colours and scrolling, a planet, a rotation, an image…) under a name, and show it again later from the control page's **Saved scenes** section. Scenes are kept in the state file, so they survive restarts. Showing a scene leaves the brightness as it is. Saving under an existing name replaces that scene. Connect 4 games can't be saved as scenes.

```bash
curl -d '{"name":"Welcome"}' localhost:8080/api/scenes        # save what's showing now
curl localhost:8080/api/scenes                                 # list them
curl -X POST localhost:8080/api/scenes/Welcome/show            # show one again
curl -X DELETE localhost:8080/api/scenes/Welcome
```

### Prayer times

Shows the current time with a time-of-day emoji (🌙 night, 🌅 Fajr to sunrise, ☀ day, 🌤 after Asr, 🌇 after Maghrib), then the next prayer, its time and a countdown. The calculation is `go/prayer` (imported from [this gist](https://gist.github.com/rbrick/e971ac3fbe69240da74aeb6cd3e68681)); the display is `go/prayerclock`.

```bash
./bin/matrixd -prayer -lat 41.8781 -long -87.6298 -method ISNA -timezone America/Chicago
curl -d '{"lat":41.8781,"long":-87.6298,"method":"ISNA","clock24":false,"timezone":"America/Chicago"}' localhost:8080/api/prayer
```

Methods: `ISNA`, `MWL`, `EGAS`, `Karachi`, `UAE`, `Kuwait`. `timezone` accepts an IANA name such as `America/Chicago` or `Asia/Dubai`; omit it to use the server's native timezone. The control page groups controls into tabs. Set latitude/longitude once in the **Location** section of the Weather tab (or choose **Use my location**); weather and prayer times share those coordinates, which are saved in this browser.

### Weather scene

A full-panel animated landscape: Open-Meteo supplies only current weather; the prayer clock's solar calculations determine local sunrise, sunset, and the Sun's real-time height and east-to-west progress from your coordinates. Daylight and warm twilight change gradually; a swirling Milky Way, golden star halos and a chunky eight-step moon phase travel through the night, with moving layered clouds, rain and lightning for current conditions. Wavy cobalt, turquoise and ochre sky strokes, textured hills and a dark foreground cypress take inspiration from Van Gogh's *The Starry Night*.

```bash
curl -d '{"lat":41.8781,"long":-87.6298,"refresh":600}' localhost:8080/api/weather
```

The control page uses the shared location from the Weather tab. Its debug controls preview sunrise and sunset (each loops through 2½ hours of twilight in 2½ minutes), night (dusk through sunrise in 2½ minutes, with the moon setting as the sun rises), rain or thunderstorms. Time and weather previews can be combined. The optional `"preview":"sunset"` and `"weatherPreview":"storm"` fields also work with `/api/weather`; set them to `""` to return to live conditions. Weather is refreshed every 10 minutes by default (minimum one minute); the last conditions remain visible during a temporary API failure, while solar timing continues locally.

### Planets

Rotating, sunlit 3D planets over a twinkling star field: the Sun, Mercury, Venus, Earth (with drifting clouds), the Moon, Mars, Jupiter (Great Red Spot), Saturn (rings in front of and behind the planet), Uranus (on its side), Neptune and Pluto (with its heart). Pick one, or `tour` to cycle through them all.

```bash
curl -d '{"body":"saturn"}' localhost:8080/api/planet
curl -d '{"body":"tour","dwell":15,"speed":1.5,"label":true}' localhost:8080/api/planet
```

### Solar system

Every planet (plus Pluto) where it really is around the Sun right now, looking down on the solar system from 29° above its plane. Positions come from JPL's orbital elements for the planets (Standish, valid 1800–2050) and Kepler's equation, in `go/orrery`; the tests check them against published oppositions and conjunctions. **Directions are exact, distances are not:** at true scale the inner four planets would sit inside the Sun's pixels, so each orbit gets its own ring and distances in between are interpolated (eccentric orbits like Mercury's and Pluto's keep their shape, and Pluto's tilt shows). Orbits are faint dots in each planet's colour; Jupiter and Saturn are bigger, and Saturn has its rings.

```bash
curl -X POST localhost:8080/api/solarsystem                       # live, naming each planet in turn
curl -d '{"speed":30,"label":false}' localhost:8080/api/solarsystem   # time-lapse: 30 days per second, with the date
```

### Minecraft server

Pings a Minecraft Java Edition server (the same Server List Ping the multiplayer screen uses) and shows its address along the top (scrolling if it's long), a grass block or the server's own icon, the latency, and how many players are online. It pings again every 5 seconds while on screen (`"refresh"` sets the interval, minimum 2), and shows OFFLINE in red if the server can't be reached. Addresses work like in the game: `host`, `host:port`, or a name with a `_minecraft._tcp` SRV record. The code is `go/minecraft`, based on [this gist](https://gist.github.com/rbrick/f390b19d0287a4ae01d56b6ce57aa764).

```bash
curl -d '{"address":"mc.hypixel.net"}' localhost:8080/api/minecraft
curl -d '{"address":"play.cubecraft.net","icon":"server","refresh":2}' localhost:8080/api/minecraft
```

The reply's `minecraftStatus` has the result: players, max, latency, version and MOTD (also shown on the control page).

### Starfront roofs

Shows whether the Starfront observatory's roll-off roofs are open, from its Alpaca API (`https://alpaca-api.tx.starfront.space/api/v1/roof/state`), checked every 15 seconds while on screen (`"refresh"`, minimum 5). The headline is a consensus: OPEN or CLOSED when most buildings agree, and MIXED in amber on a tie. That way one roof misreporting can't flip it: if building 1 says open and the rest say closed, the panel reads CLOSED, "1 OF 14 OPEN". A telescope sits beside the headline, and a row of squares along the bottom shows every building (green open, red closed). A building whose last reading is over 30 minutes old is grey and doesn't vote. Set `"building"` to show that building's own state instead, with its square underlined. If the API can't be reached, the panel keeps the last reading and says NO CONNECTION. The code is `go/starfront`.

```bash
curl -d '{}' localhost:8080/api/starfront
curl -d '{"building":5,"refresh":30}' localhost:8080/api/starfront
curl localhost:8080/api/starfront/roofs   # every building's latest reading
```

The reply's `starfrontStatus.roofs` has each building's reading (also summarised on the control page).

### Neo Tokyo

**$BYTES price**: the price of Neo Tokyo's $BYTES token from `https://api.bytes.onl/v1/api/price`, checked every 30 seconds while on screen (`"refresh"`, minimum 10). The price is in big type, and turns green or red when it moves up or down. Under it are the price in ETH and the market cap. If the API can't be reached, the last price stays up with NO CONNECTION underneath.

```bash
curl -d '{}' localhost:8080/api/bytes
curl -d '{"refresh":60}' localhost:8080/api/bytes
```

**Citizens**: a Neo Tokyo Citizen rendered by `https://citgen.rcw.io/s{season}/{w}x{h}/{id}`. matrixd downloads it at 64×64 (cached in `~/.cache/matrixd/citizens`) and shows it on the left with CITIZEN #2648 SEASON 1 beside it. By default (`"zoom": true`) it shows the face at full detail; `"zoom": false` shrinks the whole picture instead, and `"label": false` centres the picture with no text. Leave out `"id"` for a different random Citizen every `"dwell"` seconds (default 20), from `"season"` 1 or 2, or either when the season is left out. IDs have gaps, so a random pick tries again when an ID doesn't exist. A new Citizen takes the server about 3 seconds to render.

```bash
curl -d '{"season":1,"id":2648}' localhost:8080/api/citizen
curl -d '{"season":2,"zoom":false}' localhost:8080/api/citizen   # random Season 2 Citizens
curl -d '{}' localhost:8080/api/citizen                          # random from either season
```

The code is `go/neotokyo`.

### Moon phase

Today's Moon, lit as it really is, with the phase name, how much is lit, and the date of the next full or new moon. The Sun's position comes from the prayer-time code (`go/prayer`); the Moon's from the main terms of the lunar series in Meeus' *Astronomical Algorithms*, good to a few minutes for the moment of each phase. The calculation and scene are `go/moonphase`; the Moon is drawn with the planets' Moon texture.

```bash
curl -X POST localhost:8080/api/moon
curl -d '{"south":true}' localhost:8080/api/moon     # southern hemisphere: waxing Moon lit on the left
```

### Aquarium

A live reef tank. Two clownfish dart around their swaying anemone, two blue tangs (royal blue, black markings, yellow tails) cruise the length of the tank, and a red betta drifts along trailing its long fins. Fish wag their tails faster as they speed up, turn to face where they're going, and move aside for each other (the slower fish gives way). Sunlight slants through the water and ripples at the surface, bubbles rise, and seaweed waves over sand and rocks. The code is `go/aquarium`.

```bash
curl -X POST localhost:8080/api/aquarium
```

### Art gallery

A slideshow of 31 famous landscapes, mostly Impressionist, from the [Google Art Project](https://commons.wikimedia.org/wiki/Category:Google_Art_Project): the public-domain, gallery-quality scans Google released on Wikimedia Commons. It includes Van Gogh, Monet, Manet, Pissarro, Sisley, Caillebotte, Seurat and Cézanne, plus other famous landscapes: Hokusai's *Great Wave* and *Red Fuji*, Turner, Frederic Edwin Church's *Aurora Borealis*, Bruegel's *Hunters in the Snow*, and Ippolito Caffi's *Eclipse of the Sun in Venice*, the one painting not from the Google Art Project. Each painting is painted on the panel brushstroke by brushstroke (like **Watch it painted**), held, and then the next one is painted. With `"label"`, its title, artist and year scroll along the bottom once it's finished. Each painting has a crop picked by eye from LED previews, so it reads at 64×32. Paintings that were too dark or too faint at this size, like *Starry Night over the Rhône*, were left out. Each one is downloaded from Commons the first time it's shown, then cached at panel size in `~/.cache/matrixd/gallery`. If a painting can't be downloaded, the gallery skips it.

```bash
curl -d '{}' localhost:8080/api/gallery                                        # shuffled, 30 s painting, 90 s each
curl -d '{"filter":"monet"}' localhost:8080/api/gallery                         # only Monet
curl -d '{"filter":"impressionism"}' localhost:8080/api/gallery                 # Impressionism and Post-Impressionism
curl -d '{"paintings":["The Starry Night","Aurora Borealis"]}' localhost:8080/api/gallery   # just these
curl -d '{"paint":60,"dwell":300,"shuffle":false,"label":false}' localhost:8080/api/gallery
curl localhost:8080/api/gallery                                                 # the paintings
curl -d '{"painting":"The Red Rigi"}' localhost:8080/api/gallery/show           # one painting, still, now
curl -o rigi.png localhost:8080/api/gallery/30/picture.png                      # a painting as the panel shows it
```

`paintings` picks paintings by title (any case); leave it out for all of them. `filter` keeps the paintings whose artist or movement contains it, ignoring case and accents, and applies to a `paintings` list too. The movements are Impressionism, Post-Impressionism, Ukiyo-e, Romanticism, Hudson River School and Northern Renaissance. `paint` is the seconds spent painting each picture (1–600), and `dwell` is the seconds per painting, painting included (at least `paint` + 5). The reply's `paintingShown` names the painting on the panel. On the control page it's **Art gallery**, on the Paint tab. Under **Paintings**, each painting is listed with its picture as the panel shows it (grouped by artist, with All and None). Tick the ones the slideshow should include, or use the **Choose** menu to tick a movement or an artist. Each painting's **Show** button puts it on the panel straight away, held still (no brushstrokes), and it's kept like an uploaded picture. If every painting is ticked, the page sends no list, so paintings added later are included too. In a rotation, give it a turn of `dwell` seconds to show one painting per turn. The controller's Displays menu has **ART GALLERY**. The list of paintings and their crops is `go/gallery/paintings.go`.

### Northern lights

The aurora over a dark, starry sky, above a range of dark mountains (their skyline catching its light, a little snow on the summits), a black pine treeline, and a lake that mirrors it all with gentle ripples and drifting light streaks. Three folded curtains ripple and drift: a high, mostly red crown, a bright green main curtain and a lower blue fold. Each is coloured by height, like a real aurora: a violet fringe on the lower edge, the green band, and red higher up. Bright waves sweep along the curtains while rays shimmer and stars twinkle. The code is `go/aurora`.

```bash
curl -X POST localhost:8080/api/aurora
curl -d '{"speed":0.5}' localhost:8080/api/aurora     # slower, calmer
```

### Fractals

Colourful animated fractals. **Mandelbrot** dives from the whole set into one of eight spots on its edge (Seahorse Valley, Elephant Valley, the triple spirals and more), 20,000× deep, and back out again in 30 seconds, then picks the next with a new palette. **Julia** sweeps its constant around the edge of the Mandelbrot set's main cardioid, so the set melts between spirals, rabbits, dendrites and starbursts while slowly turning. **Both** (the default) takes turns. **Burning Ship** (`"set":"burning_ship"`) is the Mandelbrot formula with the absolute values of z's parts taken before squaring, which turns the set into a ship with flames along its hull. It dives into the little ship on its antenna, the armada beside it and the tendrils off its bow. Its dives only go 60× deep, because most of its edge turns to glittering noise on a 64×32 panel well before that. Colours come from smooth escape counts run through cycling cosine palettes; pixels along sharp edges are supersampled to stop them glittering. The code is `go/fractal`.

```bash
curl -X POST localhost:8080/api/fractal                              # both, taking turns
curl -d '{"set":"julia","speed":2}' localhost:8080/api/fractal       # just Julia sets, twice as fast
curl -d '{"set":"burning_ship"}' localhost:8080/api/fractal           # Burning Ship dives
```

### Rotation

Takes turns between views, fading from one to the next. Each view picks up where it left off, so a planet `tour` shows the next planet on each turn.

```bash
# prayer times for 3 minutes, then a planet for 20 s, then the moon for 20 s
./bin/matrixd -rotate -lat 41.8781 -long -87.6298

curl -d '{"items":[
  {"mode":"prayer","prayer":{"lat":41.8781,"long":-87.6298,"method":"ISNA"},"seconds":180},
  {"mode":"planet","planet":{"body":"tour","dwell":20},"seconds":20},
  {"mode":"moon","moon":{},"seconds":20},
  {"mode":"pokemon","pokemon":{"pokemon":"random","dwell":20},"seconds":20},
  {"mode":"text","text":{"text":"HI :heart:"},"seconds":10}
]}' localhost:8080/api/rotation
```

Each item is a `mode` (`prayer`, `planet`, `moon`, `solarsystem`, `minecraft`, `starfront`, `bytes`, `citizen`, `fractal`, `aurora`, `aquarium`, `gallery`, `pokemon` or `text`), that mode's settings (the same as its own endpoint), and `seconds`. On the control page, tick the views in the Rotation section; each uses the settings in its own section.

### Pokémon

Box sprites (the icons from the PC storage boxes) for all 905 Pokémon from [PokéSprite](https://github.com/msikma/pokesprite), with the name and Pokédex number, a little hop like in the games, and shiny variants. Sprites are downloaded on first use and cached in `~/.cache/matrixd/pokesprite`; ones too big for the panel are scaled down, the rest are shown pixel-for-pixel.

```bash
curl -d '{"pokemon":"pikachu"}' localhost:8080/api/pokemon
curl -d '{"pokemon":"130","shiny":true}' localhost:8080/api/pokemon
curl -d '{"pokemon":"random","dwell":15}' localhost:8080/api/pokemon     # a new one every 15s
```

Sprites also work as still images inside any text, by shortcode: `:pikachu:`, `:mr-mime:`, `:shiny-gyarados:`. The line grows to the sprite's height with the text centred beside it, so `curl -d 'I :heart: :pikachu:' -H 'Content-Type: text/plain' localhost:8080/api/text` shows a heart and Pikachu side by side. Numbers aren't shortcodes (so `12:30:45` stays a time) and built-in emoji win any name clash.

Poké Balls work the same way: `:pokeball:`, `:greatball:`, `:ultraball:`, `:masterball:`, `:hisuian-pokeball:` and the rest of PokéSprite's 38 balls (the shortcode is the ball's name ending in `ball`, so `:moonball:` is the Moon Ball while `:moon:` stays the moon emoji). The control page has a row of ball buttons under the emoji; `GET /api/pokemon/balls` lists them.

Pokémon sprites are © Nintendo / Game Freak / Creatures; PokéSprite's data and code are MIT licensed.

### Connect 4

Play on the panel from the control page (click a column, or ← → and Enter/Space/↓), against the computer (easy/normal/hard) or two players taking turns. The board is on the right; the left shows whose turn it is and the score. Games are saved, so a restart picks up mid-game.

#### Bluetooth and USB controllers

`matrixd` automatically discovers Linux game controllers, including Nintendo Switch Pro/Joy-Con and Xbox controllers, when they connect or reconnect. Press **Start/Menu/+** or **Home/Guide** to return to the last controller menu (press it again from a menu for the root menu), then choose with the D-pad and any face button. The Games submenu includes **Connect 4** and **Block Drop** (a falling-block puzzle: Left/Right move, Down drops, Up/A/B/X/Y rotates). Its **Displays** submenu lets you configure and switch directly between Planets, Solar System, Moon Phase, Fractals, Northern Lights, Aquarium, Pokémon, Starfront, $BYTES, Citizens, the welcome display, or any scene saved from the website. Each display opens a controller-friendly options menu (for example planet, time-lapse speed, hemisphere, fractal set, shiny Pokémon, building, refresh rate, or season). Weather and Prayer Clock appear only after a location has been configured in one of those displays, and offer preview/method choices. Menus remember their previous selection, long items scroll automatically, and the controller's B button goes back (with the correct Nintendo/Xbox button layout). You can also resume the previous display or turn the panel off. USB controllers work immediately.

Pair a Bluetooth controller once on the Pi (put the controller in pairing mode first):

```bash
sudo apt install bluez
sudo systemctl enable --now bluetooth
bluetoothctl
# At the bluetoothctl prompt:
power on
agent on
default-agent
scan on
# After your controller appears, replace XX:... with its address:
pair XX:XX:XX:XX:XX:XX
trust XX:XX:XX:XX:XX:XX
connect XX:XX:XX:XX:XX:XX
quit
```

A trusted controller reconnects automatically afterward. Hold the small Sync button on a Switch controller or the Pair button on an Xbox controller to enter pairing mode. Controller support is enabled by default; start `matrixd` with `-gamepad=false` to disable it.

```bash
curl -d '{"vsComputer":true,"difficulty":"hard"}' localhost:8080/api/connect4/new
curl -d '{"column":3}' localhost:8080/api/connect4/move
curl localhost:8080/api/connect4
```

### Library

```go
import "dotmatrix/matrix"

// High level: keeps content up, scrolls, reconnects after unplugging.
p := matrix.NewPlayer("") // "" finds the Pico automatically
p.ShowText(matrix.Text{Text: "Hello from Go", Color: color.RGBA{0, 200, 255, 255}})

// Low level: draw anything (Canvas is a draw.Image) and push it.
d, err := matrix.Open("")
c := matrix.NewCanvas()
c.DrawText(2, 2, "HI", color.White)
d.Show(c)
```

Only one program can hold the serial port at a time, so stop `matrixd` before using the library directly.

### Driving the panel directly from a Raspberry Pi

The Seengreat adapter's Raspberry Pi header uses the standard `rpi-rgb-led-matrix` pinout. On 64-bit Raspberry Pi OS/Debian, install the GPIO driver and this repository's small bridge:

```bash
sudo apt install git build-essential
sudo git clone --depth 1 https://github.com/hzeller/rpi-rgb-led-matrix /opt/rpi-rgb-led-matrix
make -C pi
sudo make -C pi install
cd go && go build -o matrixd ./cmd/matrixd
sudo ./matrixd -port pi -addr :8080
```

`matrix-pi` defaults to one 64x32 FM6126A panel, the `regular` GPIO mapping and GPIO slowdown 2 for a Pi 3B+. Options accepted by `rpi-rgb-led-matrix` can be passed to the bridge directly for hardware diagnosis. The HTTP API is unchanged, so web, desktop and mobile clients do not need hardware-specific code.

Do not run other software that uses these GPIO pins at the same time. For reliable refresh, disable onboard audio and keep the Pi out of heavy thermal throttling as recommended by `rpi-rgb-led-matrix`.

#### Automatic updates from GitHub

`pi/matrixd-update.sh` keeps the Pi on the latest `main` without compiling anything on it. On every push to `main`, the `Pi release` GitHub Action (`.github/workflows/pi-release.yml`) builds `matrixd` and `matrix-pi` for 64-bit Raspberry Pi OS (on an arm64 runner in a Debian trixie container, `-mcpu=cortex-a53`) and publishes them as the [`pi-latest` release](https://github.com/rbrick/dotmatrix-vibes/releases/tag/pi-latest): `matrixd-pi-arm64.tar.gz` (both binaries, the systemd units and the updater) and `version.txt` (the commit and the tarball's SHA-256).

Every 15 minutes (and 2 minutes after boot) the updater downloads `version.txt`. When the commit differs from `/var/lib/matrixd-update/installed-commit`, it downloads the tarball, checks its hash, installs the binaries, restarts `matrixd`, and puts the previous binaries back if the new build doesn't come up. After a successful update it also installs any changed `matrixd.service`, updater script or timer from the tarball. The Pi needs only `curl`: no Go, compiler or `rpi-rgb-led-matrix` checkout.

To update without waiting for the next check, press **Update now** on the control page's Update tab, which also shows the version installed and the latest build. Or `POST /api/update` (`GET /api/update` for the versions), or run `sudo systemctl start matrixd-update` on the Pi. A new build takes a few minutes to appear after a push to `main`. Until then, it reports up to date.

```bash
sudo install -m 0755 pi/matrixd-update.sh /usr/local/bin/matrixd-update
sudo install -m 0644 pi/matrixd-update.service pi/matrixd-update.timer /etc/systemd/system/
sudo systemctl daemon-reload && sudo systemctl enable --now matrixd-update.timer
journalctl -u matrixd-update            # what it did
sudo systemctl start matrixd-update     # check for an update now
```

Don't install a `matrix-pi` cross-built on an Apple Silicon Mac: one crashed with "Illegal instruction" on a Pi 3B+. Use the release build (compiled for the Pi 3B+'s Cortex-A53) or build it on the Pi.


### Wire protocol

Single-byte commands over the USB serial port: `F` + 4096 bytes (64×32 little-endian `0x0RGB` pixels) shows a frame, `B` + 1 byte sets brightness, both answer `K\n`; `P` answers `PICO-MATRIX 1 64 32\n`.

(The SDK and toolchain currently live in `/tmp` and will vanish on reboot; move them somewhere permanent if you keep working on this.)

