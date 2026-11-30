package gallery

import (
	"strings"

	"dotmatrix/picture"
)

// Painting is one picture in the gallery: a public-domain scan on Wikimedia
// Commons (all but one from the Google Art Project), and the part of it the
// panel shows.
type Painting struct {
	File     string          // file name on Wikimedia Commons
	Title    string          // e.g. "The Starry Night"
	Artist   string          // e.g. "Vincent van Gogh"
	Year     string          // e.g. "1889" or "c. 1831"
	Movement string          // e.g. "Impressionism", "Post-Impressionism"
	Caption  string          // shown on the panel; only the small font's characters
	Crop     picture.Options // chosen by eye from LED previews; Gamma and Saturation default to 0.8 and 1.2
}

// Find returns the painting with this title (any case).
func Find(title string) (Painting, bool) {
	for _, p := range Paintings {
		if fold(p.Title) == fold(strings.TrimSpace(title)) {
			return p, true
		}
	}
	return Painting{}, false
}

// Movements.
const (
	impressionism     = "Impressionism"
	postImpressionism = "Post-Impressionism"
	ukiyoe            = "Ukiyo-e"
	romanticism       = "Romanticism"
	renaissance       = "Northern Renaissance"
	hudsonRiver       = "Hudson River School"
)

// Paintings is the gallery, in the order it's shown when not shuffled:
// landscapes, mostly Impressionist. Each crop was picked from LED previews
// so the picture reads at 64×32. (Starry Night over the Rhône, Charing Cross
// Bridge, Gare Saint-Lazare, Sisley's Fog and others were tried and left
// out: too dark or too faint at this size.)
var Paintings = []Painting{
	// Vincent van Gogh
	{
		File: "Van Gogh - Starry Night - Google Art Project.jpg", Title: "The Starry Night",
		Artist: "Vincent van Gogh", Year: "1889", Movement: postImpressionism,
		Caption: "THE STARRY NIGHT - VAN GOGH 1889", Crop: picture.Options{Top: 0.184, Width: 1},
	},
	{
		File: "Vincent van Gogh - Wheat Field with Cypresses - Google Art Project.jpg", Title: "Wheat Field with Cypresses",
		Artist: "Vincent van Gogh", Year: "1889", Movement: postImpressionism,
		Caption: "WHEAT FIELD WITH CYPRESSES - VAN GOGH 1889", Crop: picture.Options{Top: 0.182, Width: 1},
	},
	{
		File: "Vincent van Gogh - Wheatfield under thunderclouds - Google Art Project.jpg", Title: "Wheatfield under Thunderclouds",
		Artist: "Vincent van Gogh", Year: "1890", Movement: postImpressionism,
		Caption: "WHEATFIELD UNDER THUNDERCLOUDS - VAN GOGH 1890", Crop: picture.Options{Left: 0.0086, Width: 0.983},
	},
	{
		File: "Vincent van Gogh - Olive Trees - Google Art Project (Minneapolis Institute of Arts).jpg", Title: "Olive Trees",
		Artist: "Vincent van Gogh", Year: "1889", Movement: postImpressionism,
		Caption: "OLIVE TREES - VAN GOGH 1889", Crop: picture.Options{Width: 1},
	},
	{
		File: "Vincent van Gogh - Green Field - Google Art Project.jpg", Title: "Green Field",
		Artist: "Vincent van Gogh", Year: "1889", Movement: postImpressionism,
		Caption: "GREEN FIELD - VAN GOGH 1889", Crop: picture.Options{Width: 1},
	},
	{
		File: "Vincent van Gogh - Wheat Fields with Reaper, Auvers - Google Art Project.jpg", Title: "Wheat Stacks with Reaper",
		Artist: "Vincent van Gogh", Year: "1888", Movement: postImpressionism,
		Caption: "WHEAT STACKS WITH REAPER - VAN GOGH 1888", Crop: picture.Options{Top: 0.186, Width: 1},
	},
	// Claude Monet
	{
		File: "Claude Monet - Haystacks, end of Summer - Google Art Project.jpg", Title: "Haystacks, End of Summer",
		Artist: "Claude Monet", Year: "1891", Movement: impressionism,
		Caption: "HAYSTACKS - MONET 1891", Crop: picture.Options{Top: 0.075, Width: 1},
	},
	{
		File: "Claude Monet - Water Lilies - Google Art Project.jpg", Title: "Water Lilies",
		Artist: "Claude Monet", Year: "1922", Movement: impressionism,
		Caption: "WATER LILIES - MONET 1922", Crop: picture.Options{Top: 0.467, Width: 1},
	},
	{
		File: "Monet, Claude - The Church of San Giorgio Maggiore, Venice - Google Art Project.jpg", Title: "The Church of San Giorgio Maggiore, Venice",
		Artist: "Claude Monet", Year: "1908", Movement: impressionism,
		Caption: "SAN GIORGIO MAGGIORE VENICE - MONET 1908", Crop: picture.Options{Top: 0.144, Width: 1},
	},
	{
		File: "Claude Monet - Houses of Parliament, Sunlight Effect (Le Parlement, effet de soleil) - Google Art Project.jpg", Title: "Houses of Parliament, Sunlight Effect",
		Artist: "Claude Monet", Year: "1903", Movement: impressionism,
		Caption: "HOUSES OF PARLIAMENT - MONET 1903", Crop: picture.Options{Top: 0.217, Width: 1},
	},
	{
		File: "Claude Monet - Poplars on the Epte - Google Art Project.jpg", Title: "Poplars on the Epte",
		Artist: "Claude Monet", Year: "1891", Movement: impressionism,
		Caption: "POPLARS ON THE EPTE - MONET 1891", Crop: picture.Options{Width: 1},
	},
	{
		File: "Claude Monet - Waterloo Bridge - Google Art Project.jpg", Title: "Waterloo Bridge",
		Artist: "Claude Monet", Year: "1903", Movement: impressionism,
		Caption: "WATERLOO BRIDGE - MONET 1903", Crop: picture.Options{Top: 0.116, Width: 1},
	},
	{
		File: "Claude Monet - Regattas at Argenteuil - Google Art Project.jpg", Title: "Regattas at Argenteuil",
		Artist: "Claude Monet", Year: "1872", Movement: impressionism,
		Caption: "REGATTAS AT ARGENTEUIL - MONET 1872", Crop: picture.Options{Width: 1},
	},
	{
		File: "Claude Monet - The Magpie - Google Art Project.jpg", Title: "The Magpie",
		Artist: "Claude Monet", Year: "1869", Movement: impressionism,
		Caption: "THE MAGPIE - MONET 1869", Crop: picture.Options{Top: 0.131, Width: 1},
	},
	{
		File: "Claude Monet - Woman with a Parasol - Madame Monet and Her Son - Google Art Project.jpg", Title: "Woman with a Parasol",
		Artist: "Claude Monet", Year: "1875", Movement: impressionism,
		Caption: "WOMAN WITH A PARASOL - MONET 1875", Crop: picture.Options{Width: 1},
	},
	{
		File: "Claude Monet - The Beach at Sainte-Adresse - Google Art Project.jpg", Title: "The Beach at Sainte-Adresse",
		Artist: "Claude Monet", Year: "1867", Movement: impressionism,
		Caption: "THE BEACH AT SAINTE-ADRESSE - MONET 1867", Crop: picture.Options{Top: 0.322, Width: 1},
	},
	// Édouard Manet
	{
		File: "Edouard Manet - On the Beach - Google Art Project.jpg", Title: "On the Beach",
		Artist: "Édouard Manet", Year: "1873", Movement: impressionism,
		Caption: "ON THE BEACH - MANET 1873", Crop: picture.Options{Width: 1},
	},
	// Camille Pissarro
	{
		File: "Camille Pissarro - Boulevard Montmartre, Spring - Google Art Project.jpg", Title: "Boulevard Montmartre, Spring",
		Artist: "Camille Pissarro", Year: "1897", Movement: impressionism,
		Caption: "BOULEVARD MONTMARTRE SPRING - PISSARRO 1897", Crop: picture.Options{Top: 0.187, Width: 1},
	},
	{
		File: "Camille Pissarro - The Marne at Chennevières - Google Art Project.jpg", Title: "The Marne at Chennevières",
		Artist: "Camille Pissarro", Year: "1865", Movement: impressionism,
		Caption: "THE MARNE AT CHENNEVIERES - PISSARRO 1865", Crop: picture.Options{Top: 0.099, Width: 1, Gamma: 0.7},
	},
	// Alfred Sisley and Gustave Caillebotte
	{
		File: "Alfred Sisley - Snow at Louveciennes - Google Art Project.jpg", Title: "Snow at Louveciennes",
		Artist: "Alfred Sisley", Year: "1874", Movement: impressionism,
		Caption: "SNOW AT LOUVECIENNES - SISLEY 1874", Crop: picture.Options{Top: 0.297, Width: 1},
	},
	{
		File: "Gustave Caillebotte - Paris Street; Rainy Day - Google Art Project.jpg", Title: "Paris Street; Rainy Day",
		Artist: "Gustave Caillebotte", Year: "1877", Movement: impressionism,
		Caption: "PARIS STREET RAINY DAY - CAILLEBOTTE 1877", Crop: picture.Options{Top: 0.17, Width: 1},
	},
	// Georges Seurat and Paul Cézanne
	{
		File: "Georges Seurat - A Sunday on La Grande Jatte -- 1884 - Google Art Project.jpg", Title: "A Sunday on La Grande Jatte",
		Artist: "Georges Seurat", Year: "1884", Movement: postImpressionism,
		Caption: "LA GRANDE JATTE - SEURAT 1884", Crop: picture.Options{Width: 1, Gamma: 0.7},
	},
	{
		File: "Georges-Pierre Seurat - The Channel at Gravelines, Evening - Google Art Project.jpg", Title: "The Channel at Gravelines, Evening",
		Artist: "Georges Seurat", Year: "1890", Movement: postImpressionism,
		Caption: "THE CHANNEL AT GRAVELINES - SEURAT 1890", Crop: picture.Options{Top: 0.215, Left: 0.04, Width: 0.92},
	},
	{
		File: "Paul Cézanne - Mont Sainte-Victoire - Google Art Project.jpg", Title: "Mont Sainte-Victoire",
		Artist: "Paul Cézanne", Year: "c. 1904", Movement: postImpressionism,
		Caption: "MONT SAINTE-VICTOIRE - CEZANNE 1904", Crop: picture.Options{Width: 1, Gamma: 0.7},
	},
	// Famous landscapes from other movements
	{
		File:  "Katsushika Hokusai - Thirty-Six Views of Mount Fuji- The Great Wave Off the Coast of Kanagawa - Google Art Project.jpg",
		Title: "The Great Wave off Kanagawa", Artist: "Katsushika Hokusai", Year: "c. 1831", Movement: ukiyoe,
		Caption: "THE GREAT WAVE - HOKUSAI 1831", Crop: picture.Options{Top: 0.136, Width: 1},
	},
	{
		File: "Katsushika Hokusai - Fine Wind, Clear Morning (Gaifū kaisei) - Google Art Project.jpg", Title: "Fine Wind, Clear Morning (Red Fuji)",
		Artist: "Katsushika Hokusai", Year: "c. 1831", Movement: ukiyoe,
		Caption: "RED FUJI - HOKUSAI 1831", Crop: picture.Options{Top: 0.13, Width: 1},
	},
	{
		File: "Ippolito Caffi, L'eclissi di sole a Venezia dell'8 luglio 1842.jpg", Title: "Eclipse of the Sun in Venice",
		Artist: "Ippolito Caffi", Year: "1842", Movement: romanticism,
		Caption: "ECLIPSE OF THE SUN IN VENICE - CAFFI 1842", Crop: picture.Options{Top: 0.051, Width: 1},
	},
	{
		File: "Joseph Mallord William Turner - The Sun of Venice Going to Sea - Google Art Project.jpg", Title: "The Sun of Venice Going to Sea",
		Artist: "J. M. W. Turner", Year: "1843", Movement: romanticism,
		Caption: "THE SUN OF VENICE GOING TO SEA - TURNER 1843", Crop: picture.Options{Top: 0.126, Width: 1},
	},
	{
		File: "J. M. W. Turner - The Red Rigi - Google Art Project.jpg", Title: "The Red Rigi",
		Artist: "J. M. W. Turner", Year: "1842", Movement: romanticism,
		Caption: "THE RED RIGI - TURNER 1842", Crop: picture.Options{Top: 0.125, Width: 1},
	},
	{
		// A night scene: lifted hard so the aurora shows on the LEDs.
		File: "Frederic Edwin Church - Aurora Borealis - Google Art Project.jpg", Title: "Aurora Borealis",
		Artist: "Frederic Edwin Church", Year: "1865", Movement: hudsonRiver,
		Caption: "AURORA BOREALIS - CHURCH 1865", Crop: picture.Options{Top: 0.1, Width: 1, Gamma: 0.5, Saturation: 1.5},
	},
	{
		File: "Pieter Bruegel the Elder - Hunters in the Snow (Winter) - Google Art Project.jpg", Title: "The Hunters in the Snow",
		Artist: "Pieter Bruegel the Elder", Year: "1565", Movement: renaissance,
		Caption: "HUNTERS IN THE SNOW - BRUEGEL 1565", Crop: picture.Options{Top: 0.149, Width: 1},
	},
}
