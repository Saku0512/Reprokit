package runtime

import (
	"bytes"
	"context"
	"encoding/json"
	"errors"
	"fmt"
	"io"
	"net"
	"net/http"
	"os"
	"path/filepath"
	"regexp"
	"strings"
	"time"

	"github.com/jphacks/sd_2601/internal/security"
)

// 組み込み演習は公開記録を配るだけの静的サーバー。実行用Registryの解決経路と分離する。
const practiceID = "builtin/web-records"
const practiceSource = "builtin:reprokit/web-records"
const practiceCompose = "services:\n  records:\n    image: httpd@sha256:b331fa0fc25d9362650f51e6476c6438c3d6964692341e29c1fb5e519c1ad376\n    ports:\n      - \"127.0.0.1:%d:80\"\n"

var practiceLimits = security.Guardrails{MaxRuntimeSeconds: 3600, CPUCores: 1, MemoryMiB: 128, PIDs: 256, DiskMiB: 256, Egress: "none"}
var recordName = regexp.MustCompile(`^[0-9]-[0-9]-[0-9]$`)

// web/practice.mjs の practiceRecords が生成する教材別JSON全体を固定する。
var recordDigests = map[string]string{
	"browser/struts-rollout":       "8e1dae695bc4498f4a7702796d45f2234ad811f411e1d00d3bd70f5f4a9396e6",
	"browser/log4j-packaging":      "2c5ede2d2a8882d4cc8969a8414a1138b0fadbbc20cffef0e41f673f3ea53e9e",
	"browser/moveit-recovery":      "47c1958dcd5b613bf2845d234e3a6afeb4d924de71e0d00df5af8bc0d4b7b3fc",
	"browser/http2-termination":    "62851ec7fce80fcc3002df6e505ad95321fc7ed686adefa1e171222affc9482a",
	"browser/nextjs-authorization": "450d929fac3aeeedc25b0a3c0ee7864eef4c6e7291f98448dd8d109ed4771831",
}

type practiceRecords struct {
	LabID   string                     `json:"labId"`
	Records map[string]json.RawMessage `json:"records"`
}

func validPractice(lab PreparedLab) bool {
	a := lab.Artifact
	var data practiceRecords
	var port int
	if json.Unmarshal(a.Manifest, &data) != nil || recordDigests[data.LabID] != digest(a.Manifest) ||
		a.ManifestPath != data.LabID+".json" || a.SourceURL != practiceSource || a.SourceSubdirectory != "web" ||
		a.RuntimeFile != "compose.yaml" || a.Platform != "linux/amd64" || !shaPattern.MatchString(lab.SourceRevision) ||
		a.RegistryRevision != lab.SourceRevision || lab.Guardrails != practiceLimits {
		return false
	}
	_, err := fmt.Sscanf(string(lab.Compose), practiceCompose, &port)
	return err == nil && port >= 1024 && port <= 65535 && string(lab.Compose) == fmt.Sprintf(practiceCompose, port)
}

func validStoredPractice(s Session) bool {
	if !idPattern.MatchString(s.ID) || s.Project != "reprokit_"+strings.ReplaceAll(s.ID[:13], "-", "") || len(s.Endpoints) != 1 {
		return false
	}
	endpoint := s.Endpoints[0]
	return endpoint.Address == "127.0.0.1" && endpoint.Service == "records" && string(s.SourceCompose) == fmt.Sprintf(practiceCompose, endpoint.Port) &&
		validPractice(PreparedLab{LabID: s.LabID, SourceRevision: s.SourceRevision, Compose: s.SourceCompose, Guardrails: s.Guardrails,
			Artifact: Artifact{RegistryRevision: s.RegistryRevision, ManifestPath: s.ManifestPath, Manifest: s.Manifest, SourceURL: s.SourceURL, SourceSubdirectory: s.SourceSubdirectory, RuntimeFile: s.RuntimeFile, Platform: s.Platform}})
}

// PreparePractice はポートも含めてRunnerが構成を確定し、コンテナの起動は行わない。
func (m *Manager) PreparePractice(ctx context.Context, revision, labID string, records []byte) (Session, error) {
	if _, ok := m.store.(practiceStore); !ok || recordDigests[labID] != digest(records) {
		return Session{}, errors.New("unknown practice records")
	}
	listener, err := net.Listen("tcp4", "127.0.0.1:0")
	if err != nil {
		return Session{}, err
	}
	port := listener.Addr().(*net.TCPAddr).Port
	if err := listener.Close(); err != nil {
		return Session{}, err
	}
	return m.prepare(ctx, PreparedLab{
		LabID: practiceID, SourceRevision: revision, Guardrails: practiceLimits, Compose: []byte(fmt.Sprintf(practiceCompose, port)),
		Artifact: Artifact{RegistryRevision: revision, ManifestPath: labID + ".json", Manifest: records, SourceURL: practiceSource, SourceSubdirectory: "web", RuntimeFile: "compose.yaml", Platform: "linux/amd64"},
	})
}

// ホストのマウントは使わない。ハッシュ照合済みの公開JSONだけを専用ディレクトリへコピーする。
func (provider *DockerComposeProvider) publishPractice(ctx context.Context, s Session, records practiceRecords) error {
	dir, err := os.MkdirTemp("", "reprokit-records-*")
	if err != nil {
		return err
	}
	defer os.RemoveAll(dir)
	for key, value := range records.Records {
		if !recordName.MatchString(key) {
			return errors.New("invalid record key")
		}
		if err := os.WriteFile(filepath.Join(dir, key+".json"), value, 0644); err != nil {
			return err
		}
	}
	_, err = provider.withCompose(ctx, s.Project, s.Compose, "cp", dir+"/.", "records:/usr/local/apache2/htdocs/")
	return err
}

func (m *Manager) publishRecords(ctx context.Context, s Session) error {
	provider, ok := m.provider.(interface {
		publishPractice(context.Context, Session, practiceRecords) error
	})
	var data practiceRecords
	if !ok || json.Unmarshal(s.Manifest, &data) != nil {
		return errors.New("practice publishing unavailable")
	}
	if err := provider.publishPractice(ctx, s, data); err != nil {
		return err
	}
	ready, cancel := context.WithTimeout(ctx, 8*time.Second)
	defer cancel()
	for {
		if _, err := fetchRecord(ready, s, "0-0-0", data); err == nil {
			return nil
		}
		select {
		case <-ready.Done():
			return errors.New("practice server not ready")
		case <-time.After(150 * time.Millisecond):
		}
	}
}

// 接続先は検証済みComposeのloopbackに限定し、プロキシやリダイレクトを使わない。
var recordClient = &http.Client{Timeout: 2 * time.Second, Transport: &http.Transport{DisableKeepAlives: true},
	CheckRedirect: func(*http.Request, []*http.Request) error { return http.ErrUseLastResponse }}

func fetchRecord(ctx context.Context, s Session, key string, data practiceRecords) (json.RawMessage, error) {
	expected, ok := data.Records[key]
	if !ok || !recordName.MatchString(key) {
		return nil, errors.New("unknown selection")
	}
	url := fmt.Sprintf("http://127.0.0.1:%d/%s.json", s.Endpoints[0].Port, key)
	req, err := http.NewRequestWithContext(ctx, http.MethodGet, url, nil)
	if err != nil {
		return nil, err
	}
	res, err := recordClient.Do(req)
	if err != nil {
		return nil, err
	}
	defer res.Body.Close()
	actual, err := io.ReadAll(io.LimitReader(res.Body, int64(len(expected)+1)))
	if err != nil || res.StatusCode != http.StatusOK || !bytes.Equal(actual, expected) {
		return nil, errors.New("practice record mismatch")
	}
	return actual, nil
}

// ReadPractice はコンテナの実状態と選択された記録を毎回確認する。
func (m *Manager) ReadPractice(ctx context.Context, id, labID, key string) (Session, json.RawMessage, error) {
	var result json.RawMessage
	s, err := m.change(ctx, id, func(s *Session) error {
		var data practiceRecords
		if s.LabID != practiceID || json.Unmarshal(s.Manifest, &data) != nil || data.LabID != labID {
			return ErrNotFound
		}
		if _, ok := m.store.(practiceStore); !ok {
			return ErrInvalidState
		}
		if s.State == Failed {
			return ErrInvalidState
		}
		if s.State != Running {
			return nil
		}
		resources, err := m.provider.Inspect(ctx, s.Project, s.Compose)
		if err != nil {
			return err
		}
		s.Resources = resources
		if len(resources.Containers) != 2 || resources.Containers[0].State != "running" || resources.Containers[1].State != "running" {
			return ErrInvalidState
		}
		result, err = fetchRecord(ctx, *s, key, data)
		if err != nil {
			return ErrInvalidState
		}
		return nil
	})
	return s, result, err
}

// 演習専用ストアは停止・削除・回収時にも保存済みの構成を検証する。
type practiceStore struct{ *FileStore }

func (p practiceStore) Load(ctx context.Context, id string) (Session, error) {
	s, err := p.FileStore.Load(ctx, id)
	if err != nil {
		return Session{}, err
	}
	if s.LabID != practiceID {
		return Session{}, ErrNotFound
	}
	if _, err = verifyArtifact(s); err != nil {
		return Session{}, err
	}
	return s, nil
}

func (p practiceStore) Save(ctx context.Context, s Session) error {
	if s.State == Deleted && idPattern.MatchString(s.ID) {
		return os.Remove(p.path(s.ID))
	}
	return p.FileStore.Save(ctx, s)
}

func NewPracticeManager(dir string, provider Provider) (*Manager, error) {
	store, err := NewFileStore(dir)
	if err != nil {
		return nil, err
	}
	return NewManager(practiceStore{store}, provider)
}

// CleanupPractices は専用ディレクトリ内の停止済みコンテナとプロキシのボリュームも回収する。
func (m *Manager) CleanupPractices(ctx context.Context) error {
	store, ok := m.store.(practiceStore)
	if !ok {
		return ErrInvalidState
	}
	sessions, err := store.List(ctx)
	if err != nil {
		return err
	}
	var failures []error
	for _, s := range sessions {
		if _, err := m.Delete(ctx, s.ID, true); err != nil && !errors.Is(err, ErrNotFound) {
			failures = append(failures, err)
		}
	}
	return errors.Join(failures...)
}
