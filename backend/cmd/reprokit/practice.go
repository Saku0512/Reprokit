package main

import (
	"context"
	"crypto/subtle"
	"encoding/json"
	"errors"
	"io"
	"net/http"
	"time"

	"github.com/jphacks/sd_2601/internal/runtime"
)

// Webの親プロセスだけが専用パイプで受け取るトークンを使う。公開APIの中継対象にはしない。
type practiceService struct {
	manager         *runtime.Manager
	revision, token string
}

type practiceRequest struct {
	ID        string `json:"id"`
	LabID     string `json:"labId"`
	Records   string `json:"records"`
	Selection string `json:"selection"`
}

func (p *practiceService) route(next http.Handler) http.Handler {
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		if r.URL.Path != "/_practice" {
			next.ServeHTTP(w, r)
			return
		}
		if r.Method != "POST" || r.URL.RawQuery != "" || r.Header.Get("Content-Type") != "application/json" ||
			r.Header.Get("Origin") != "http://"+r.Host || subtle.ConstantTimeCompare([]byte(r.Header.Get("X-Reprokit-Practice-Key")), []byte(p.token)) != 1 {
			w.WriteHeader(http.StatusForbidden)
			return
		}
		var req struct {
			practiceRequest
			Action string `json:"action"`
		}
		decoder := json.NewDecoder(http.MaxBytesReader(w, r.Body, 24<<10))
		decoder.DisallowUnknownFields()
		if decoder.Decode(&req) != nil || decoder.Decode(new(any)) != io.EOF || req.LabID == "" ||
			(req.ID == "" && req.Action != "start") || (req.ID != "" && req.Records != "") {
			w.WriteHeader(400)
			return
		}
		ctx, cancel := context.WithTimeout(r.Context(), 80*time.Second)
		defer cancel()
		var session runtime.Session
		var checks json.RawMessage
		var err error
		switch req.Action {
		case "start":
			if req.ID == "" {
				prepared, prepErr := p.manager.PreparePractice(ctx, p.revision, req.LabID, []byte(req.Records))
				if prepErr != nil {
					w.WriteHeader(http.StatusUnprocessableEntity)
					return
				}
				req.ID = prepared.ID
			}
			session, err = p.manager.Start(ctx, req.ID)
			if err != nil && req.Records != "" {
				p.discard(req.ID)
			}
		case "stop":
			session, err = p.manager.Stop(ctx, req.ID)
		case "destroy":
			session, err = p.manager.Delete(ctx, req.ID, true)
		case "read":
			session, checks, err = p.manager.ReadPractice(ctx, req.ID, req.LabID, req.Selection)
			if errors.Is(err, runtime.ErrInvalidState) {
				session, err = p.manager.Stop(ctx, req.ID)
			}
		default:
			w.WriteHeader(400)
			return
		}
		if err != nil {
			w.WriteHeader(http.StatusBadGateway)
			return
		}
		var port int
		if session.State == runtime.Running && len(session.Endpoints) == 1 {
			port = session.Endpoints[0].Port
		}
		w.Header().Set("Content-Type", "application/json")
		_ = json.NewEncoder(w).Encode(map[string]any{"id": session.ID, "state": session.State, "checks": checks, "port": port})
	})
}

func (p *practiceService) discard(id string) {
	ctx, cancel := context.WithTimeout(context.Background(), 15*time.Second)
	defer cancel()
	_, _ = p.manager.Delete(ctx, id, true)
}
