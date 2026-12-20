package security

import (
	"os"
	"path/filepath"
	"regexp"
	"strings"
	"testing"
)

// 起動対象のComposeにも共通の安全検査を適用する。
func TestApprovedWebLabsUseRunnerGuardrails(t *testing.T) {
	root := filepath.Join("..", "..", "..", "labs", "approved")
	entries, err := os.ReadDir(root)
	if err != nil {
		t.Fatal(err)
	}
	if len(entries) != 5 {
		t.Fatalf("approved Lab count = %d", len(entries))
	}
	limits := Guardrails{MaxRuntimeSeconds: 1800, CPUCores: 1, MemoryMiB: 2048, PIDs: 256, DiskMiB: 2048, Egress: "none"}
	hostPortPattern := regexp.MustCompile(`127\.0\.0\.1:([0-9]+):`)
	ports := map[string]bool{"18080": true, "18081": true}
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
			match := hostPortPattern.FindSubmatch(contents)
			if len(match) != 2 || ports[string(match[1])] {
				t.Fatal("published port is missing or conflicts with another Lab")
			}
			ports[string(match[1])] = true
		})
	}
}
