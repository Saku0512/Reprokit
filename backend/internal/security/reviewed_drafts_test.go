package security

import (
	"os"
	"path/filepath"
	"strings"
	"testing"
)

// 草稿のComposeも、採用前に共通の安全検査を通す。
func TestWebLabDraftsUseRunnerGuardrails(t *testing.T) {
	root := filepath.Join("..", "..", "..", "labs", "drafts")
	entries, err := os.ReadDir(root)
	if err != nil {
		t.Fatal(err)
	}
	if len(entries) != 5 {
		t.Fatalf("draft count = %d", len(entries))
	}
	limits := Guardrails{MaxRuntimeSeconds: 1800, CPUCores: 1, MemoryMiB: 512, PIDs: 128, DiskMiB: 1024, Egress: "none"}
	for _, entry := range entries {
		t.Run(entry.Name(), func(t *testing.T) {
			contents, err := os.ReadFile(filepath.Join(root, entry.Name(), "docker-compose.yml"))
			if err != nil {
				t.Fatal(err)
			}
			inspection, err := InspectComposeWithGuardrails(contents, limits)
			if err != nil {
				t.Fatal(err)
			}
			if !strings.Contains(string(inspection.Normalized), "reprokit_isolated") || !strings.Contains(string(inspection.Normalized), "127.0.0.1:") {
				t.Fatal("isolation or loopback binding missing")
			}
		})
	}
}
