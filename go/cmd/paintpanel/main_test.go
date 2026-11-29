package main

import (
	"testing"

	"dotmatrix/matrix"
)

func TestPreviewSize(t *testing.T) {
	if b := ledPreview(matrix.NewCanvas()).Bounds(); b.Dx() != 512 || b.Dy() != 256 {
		t.Errorf("preview is %v", b)
	}
}
