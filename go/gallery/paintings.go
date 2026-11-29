package gallery

import "dotmatrix/picture"

// Painting is one picture in the gallery: a Google Art Project scan on
// Wikimedia Commons (all public domain), and the part of it the panel shows.
type Painting struct {
	File    string          // file name on Wikimedia Commons
	Title   string          // e.g. "The Starry Night"
	Artist  string          // e.g. "Vincent van Gogh"
	Year    string          // e.g. "1889" or "c. 1660"
	Caption string          // shown on the panel; only the small font's characters
	Crop    picture.Options // chosen by eye from LED previews; Gamma and Saturation default to 0.8 and 1.2
}

// Paintings is the gallery, in the order it's shown when not shuffled.
// Each crop was picked from LED previews so the picture reads at 64×32.
// (The Night Watch, The Dutch Proverbs and others were tried and left out:
// too dark or too busy at this size.)
var Paintings = []Painting{
	{
		File: "Van Gogh - Starry Night - Google Art Project.jpg", Title: "The Starry Night",
		Artist: "Vincent van Gogh", Year: "1889", Caption: "THE STARRY NIGHT - VAN GOGH 1889",
		Crop: picture.Options{Top: 0.184, Width: 1},
	},
	{
		File:  "Katsushika Hokusai - Thirty-Six Views of Mount Fuji- The Great Wave Off the Coast of Kanagawa - Google Art Project.jpg",
		Title: "The Great Wave off Kanagawa", Artist: "Katsushika Hokusai", Year: "c. 1831",
		Caption: "THE GREAT WAVE - HOKUSAI 1831", Crop: picture.Options{Top: 0.136, Width: 1},
	},
	{
		File: "Claude Monet - Haystacks, end of Summer - Google Art Project.jpg", Title: "Haystacks, End of Summer",
		Artist: "Claude Monet", Year: "1891", Caption: "HAYSTACKS - MONET 1891",
		Crop: picture.Options{Top: 0.075, Width: 1},
	},
	{
		File: "Johannes Vermeer - Het melkmeisje - Google Art Project.jpg", Title: "The Milkmaid",
		Artist: "Johannes Vermeer", Year: "c. 1660", Caption: "THE MILKMAID - VERMEER 1660",
		Crop: picture.Options{Top: 0.2, Left: 0.12, Width: 0.75},
	},
	{
		File: "Pieter Bruegel the Elder - Hunters in the Snow (Winter) - Google Art Project.jpg", Title: "The Hunters in the Snow",
		Artist: "Pieter Bruegel the Elder", Year: "1565", Caption: "HUNTERS IN THE SNOW - BRUEGEL 1565",
		Crop: picture.Options{Top: 0.149, Width: 1},
	},
	{
		File: "Vincent van Gogh - Almond blossom - Google Art Project.jpg", Title: "Almond Blossom",
		Artist: "Vincent van Gogh", Year: "1890", Caption: "ALMOND BLOSSOM - VAN GOGH 1890",
		Crop: picture.Options{Top: 0.183, Width: 1},
	},
	{
		File: "Sandro Botticelli - La nascita di Venere - Google Art Project - edited.jpg", Title: "The Birth of Venus",
		Artist: "Sandro Botticelli", Year: "c. 1485", Caption: "THE BIRTH OF VENUS - BOTTICELLI 1485",
		Crop: picture.Options{Top: 0.102, Width: 1},
	},
	{
		File: "Vincent Willem van Gogh, Dutch - Sunflowers - Google Art Project.jpg", Title: "Sunflowers",
		Artist: "Vincent van Gogh", Year: "1889", Caption: "SUNFLOWERS - VAN GOGH 1889",
		Crop: picture.Options{Top: 0.06, Width: 1},
	},
	{
		File: "Pieter Bruegel the Elder - The Tower of Babel (Vienna) - Google Art Project - edited.jpg", Title: "The Tower of Babel",
		Artist: "Pieter Bruegel the Elder", Year: "1563", Caption: "THE TOWER OF BABEL - BRUEGEL 1563",
		Crop: picture.Options{Top: 0, Width: 1},
	},
	{
		File: "Claude Monet - Water Lilies - Google Art Project.jpg", Title: "Water Lilies",
		Artist: "Claude Monet", Year: "1922", Caption: "WATER LILIES - MONET 1922",
		Crop: picture.Options{Top: 0.467, Width: 1},
	},
	{
		File: "Hans Holbein the Younger - The Ambassadors - Google Art Project.jpg", Title: "The Ambassadors",
		Artist: "Hans Holbein the Younger", Year: "1533", Caption: "THE AMBASSADORS - HOLBEIN 1533",
		Crop: picture.Options{Top: 0, Width: 1, Gamma: 0.65},
	},
	{
		File: "Vincent van Gogh - De slaapkamer - Google Art Project.jpg", Title: "The Bedroom",
		Artist: "Vincent van Gogh", Year: "1888", Caption: "THE BEDROOM - VAN GOGH 1888",
		Crop: picture.Options{Top: 0, Width: 1},
	},
	{
		File: "Georges Seurat - A Sunday on La Grande Jatte -- 1884 - Google Art Project.jpg", Title: "A Sunday on La Grande Jatte",
		Artist: "Georges Seurat", Year: "1884", Caption: "LA GRANDE JATTE - SEURAT 1884",
		Crop: picture.Options{Top: 0, Width: 1, Gamma: 0.7},
	},
}
