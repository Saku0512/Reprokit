package runtime

import (
	"context"
	"encoding/json"
	"net"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"
)

// テスト用の短い記録を一時的に固定する。Dockerへは渡さない。
func TestPracticeIsolatedStoreRechecksPinnedRecords(t *testing.T) {
	ctx := context.Background()
	provider := &fakeProvider{}
	manager, err := NewPracticeManager(t.TempDir(), provider)
	if err != nil {
		t.Fatal(err)
	}
	const labID = "browser/fixture"
	revision := strings.Repeat("a", 40)
	records := []byte(`{"labId":"browser/fixture","version":"1.0.0","records":{"0-0-0":[]}}`)
	recordDigests[labID] = digest(records)
	t.Cleanup(func() { delete(recordDigests, labID) })
	for _, other := range []string{"browser/unknown", "browser/struts-rollout"} {
		if _, err := manager.PreparePractice(ctx, revision, other, records); err == nil {
			t.Fatal("unexpected record accepted")
		}
	}
	if _, err := manager.PreparePractice(ctx, revision, labID, append(records, ' ')); err == nil {
		t.Fatal("changed records accepted")
	}
	session, err := manager.PreparePractice(ctx, revision, labID, records)
	if err != nil {
		t.Fatal(err)
	}
	if session.State != Prepared || len(session.Endpoints) != 1 || session.Endpoints[0].Address != "127.0.0.1" {
		t.Fatal("invalid preparation")
	}
	if _, err := manager.store.Load(ctx, session.ID); err != nil {
		t.Fatal(err)
	}
	for _, mutate := range []func(*Session){
		func(s *Session) { s.Manifest[0] = '!' },
		func(s *Session) { s.SourceCompose[0] = '!' },
		func(s *Session) { s.Compose[0] = '!' },
		func(s *Session) { s.Lockfile[0] = '!' },
		func(s *Session) { s.Endpoints[0].Port++ },
		func(s *Session) { s.Guardrails.PIDs++ },
		func(s *Session) { s.Project = "reprokit_000000000000" },
	} {
		altered := copySession(session)
		mutate(&altered)
		if err := manager.store.Save(ctx, altered); err != nil {
			t.Fatal(err)
		}
		if _, err := manager.Start(ctx, session.ID); err == nil {
			t.Fatal("changed practice started")
		}
		if _, err := manager.Delete(ctx, session.ID, true); err == nil {
			t.Fatal("changed practice used in cleanup")
		}
	}
	if provider.starts != 0 {
		t.Fatal("provider was started")
	}
}

func TestRecordRequiresExactResponse(t *testing.T) {
	const key = "0-0-0"
	data := practiceRecords{Records: map[string]json.RawMessage{key: json.RawMessage("[]")}}
	for _, response := range []string{"[]", "[] ", "{}", "redirect"} {
		server := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
			if r.URL.Path != "/0-0-0.json" {
				t.Error("unexpected request")
			}
			if response == "redirect" {
				http.Redirect(w, r, "/other", 302)
				return
			}
			_, _ = w.Write([]byte(response))
		}))
		s := Session{Endpoints: []Endpoint{{Port: server.Listener.Addr().(*net.TCPAddr).Port}}}
		_, err := fetchRecord(context.Background(), s, key, data)
		if (err == nil) != (response == "[]") {
			t.Errorf("response %q err=%v", response, err)
		}
		if _, err := fetchRecord(context.Background(), s, "1-1-1", data); err == nil {
			t.Fatal("unknown setting accepted")
		}
		server.Close()
	}
}
