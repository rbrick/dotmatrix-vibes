package main

import (
	"context"
	"encoding/json"
	"net/http"
	"net/http/httptest"
	"os"
	"path/filepath"
	"strings"
	"testing"
)

func fakeUpdater(t *testing.T, installed string) (calls *[]string) {
	t.Helper()
	oldFile, oldCtl, oldLatest := installedCommitFile, systemctl, latestCommit
	t.Cleanup(func() { installedCommitFile, systemctl, latestCommit = oldFile, oldCtl, oldLatest })
	installedCommitFile = filepath.Join(t.TempDir(), "installed-commit")
	if installed != "" {
		os.WriteFile(installedCommitFile, []byte(installed+"\n"), 0o644)
	}
	calls = new([]string)
	systemctl = func(_ context.Context, args ...string) (string, error) {
		*calls = append(*calls, strings.Join(args, " "))
		return "inactive", nil
	}
	latestCommit = func(context.Context) (string, error) { return "bbbb", nil }
	return calls
}

func TestUpdateStatusAndStart(t *testing.T) {
	calls := fakeUpdater(t, "aaaa")
	mux := http.NewServeMux()
	handleUpdate(mux)

	rec := httptest.NewRecorder()
	mux.ServeHTTP(rec, httptest.NewRequest("GET", "/api/update", nil))
	var s updateStatus
	json.NewDecoder(rec.Body).Decode(&s)
	if !s.Available || s.Installed != "aaaa" || s.Latest != "bbbb" || s.Updating {
		t.Errorf("status = %+v", s)
	}

	rec = httptest.NewRecorder()
	mux.ServeHTTP(rec, httptest.NewRequest("POST", "/api/update", nil))
	if rec.Code != http.StatusOK {
		t.Fatalf("POST: %d %s", rec.Code, rec.Body)
	}
	if last := (*calls)[len(*calls)-1]; last != "start --no-block matrixd-update.service" {
		t.Errorf("ran systemctl %q", last)
	}
}

func TestUpdateWithoutUpdater(t *testing.T) {
	fakeUpdater(t, "")
	mux := http.NewServeMux()
	handleUpdate(mux)
	rec := httptest.NewRecorder()
	mux.ServeHTTP(rec, httptest.NewRequest("POST", "/api/update", nil))
	if rec.Code != http.StatusNotImplemented {
		t.Errorf("POST without the updater: %d", rec.Code)
	}
	rec = httptest.NewRecorder()
	mux.ServeHTTP(rec, httptest.NewRequest("GET", "/api/update", nil))
	var s updateStatus
	json.NewDecoder(rec.Body).Decode(&s)
	if s.Available {
		t.Errorf("status = %+v", s)
	}
}
