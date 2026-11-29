package main

import (
	"context"
	"encoding/json"
	"io"
	"net/http"
	"os"
	"os/exec"
	"strings"
	"time"
)

// Software updates on a Pi set up with pi/matrixd-update.sh:
//
//	GET  /api/update   {"installed":"<commit>","latest":"<commit>","updating":false}
//	                   the commit installed, the latest release build, and
//	                   whether the updater is running now
//	POST /api/update   runs the updater now instead of at its next check; it
//	                   restarts matrixd if there is a new build
const (
	latestVersionURL = "https://github.com/rbrick/dotmatrix-vibes/releases/download/pi-latest/version.txt"
	updaterUnit      = "matrixd-update.service"
)

// installedCommitFile is written by the updater; a variable so tests can
// replace it.
var installedCommitFile = "/var/lib/matrixd-update/installed-commit"

type updateStatus struct {
	Available bool   `json:"available"` // this machine has the updater
	Installed string `json:"installed,omitempty"`
	Latest    string `json:"latest,omitempty"`
	Updating  bool   `json:"updating"`
	Error     string `json:"error,omitempty"` // checking for the latest build failed
}

// systemctl runs systemctl; a variable so tests can replace it.
var systemctl = func(ctx context.Context, args ...string) (string, error) {
	out, err := exec.CommandContext(ctx, "systemctl", args...).Output()
	return strings.TrimSpace(string(out)), err
}

// latestCommit is the commit of the newest release build; a variable so
// tests can replace it.
var latestCommit = func(ctx context.Context) (string, error) {
	req, err := http.NewRequestWithContext(ctx, "GET", latestVersionURL, nil)
	if err != nil {
		return "", err
	}
	resp, err := http.DefaultClient.Do(req)
	if err != nil {
		return "", err
	}
	defer resp.Body.Close()
	if resp.StatusCode != http.StatusOK {
		return "", &httpStatusError{resp.Status}
	}
	b, err := io.ReadAll(io.LimitReader(resp.Body, 1024))
	if err != nil {
		return "", err
	}
	commit, _, _ := strings.Cut(strings.TrimSpace(string(b)), " ")
	return commit, nil
}

type httpStatusError struct{ status string }

func (e *httpStatusError) Error() string { return "checking for updates: " + e.status }

func handleUpdate(mux *http.ServeMux) {
	mux.HandleFunc("GET /api/update", func(w http.ResponseWriter, r *http.Request) {
		ctx, cancel := context.WithTimeout(r.Context(), 10*time.Second)
		defer cancel()
		var s updateStatus
		if b, err := os.ReadFile(installedCommitFile); err == nil {
			s.Available = true
			s.Installed = strings.TrimSpace(string(b))
		}
		if state, _ := systemctl(ctx, "is-active", updaterUnit); state == "activating" {
			s.Available, s.Updating = true, true
		}
		if s.Available {
			if latest, err := latestCommit(ctx); err != nil {
				s.Error = err.Error()
			} else {
				s.Latest = latest
			}
		}
		w.Header().Set("Content-Type", "application/json")
		json.NewEncoder(w).Encode(s)
	})
	mux.HandleFunc("POST /api/update", func(w http.ResponseWriter, r *http.Request) {
		if _, err := os.Stat(installedCommitFile); err != nil {
			http.Error(w, "this machine doesn't have the auto-updater (see the README's Automatic updates from GitHub)", http.StatusNotImplemented)
			return
		}
		// --no-block: the updater restarts matrixd, so don't wait for it.
		ctx, cancel := context.WithTimeout(r.Context(), 10*time.Second)
		defer cancel()
		if out, err := systemctl(ctx, "start", "--no-block", updaterUnit); err != nil {
			http.Error(w, strings.TrimSpace("starting the updater: "+err.Error()+" "+out), http.StatusInternalServerError)
			return
		}
		w.Header().Set("Content-Type", "application/json")
		json.NewEncoder(w).Encode(updateStatus{Available: true, Updating: true})
	})
}
