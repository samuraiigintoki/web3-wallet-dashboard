package deploy

import (
	"encoding/json"
	"os"
	"path/filepath"
	"testing"
)

// Railway reads railway.json from the repository root. The API service must
// build the repository Dockerfile, which migrates before it serves, and must
// only promote a deploy once /health/ready proves the database answers.
func TestRailwayConfigBuildsTheDockerfileAndChecksReadiness(t *testing.T) {
	root := repositoryRoot(t)
	raw, err := os.ReadFile(filepath.Join(root, "railway.json"))
	if err != nil {
		t.Fatalf("read railway.json: %v", err)
	}

	var config struct {
		Build struct {
			Builder        string `json:"builder"`
			DockerfilePath string `json:"dockerfilePath"`
		} `json:"build"`
		Deploy struct {
			HealthcheckPath    string `json:"healthcheckPath"`
			HealthcheckTimeout int    `json:"healthcheckTimeout"`
			RestartPolicyType  string `json:"restartPolicyType"`
		} `json:"deploy"`
	}
	if err := json.Unmarshal(raw, &config); err != nil {
		t.Fatalf("parse railway.json: %v", err)
	}

	if config.Build.Builder != "DOCKERFILE" {
		t.Errorf("build.builder = %q, want DOCKERFILE", config.Build.Builder)
	}
	if config.Build.DockerfilePath != "Dockerfile" {
		t.Errorf("build.dockerfilePath = %q, want Dockerfile", config.Build.DockerfilePath)
	}
	if _, err := os.Stat(filepath.Join(root, config.Build.DockerfilePath)); err != nil {
		t.Errorf("railway.json names a Dockerfile that does not exist: %v", err)
	}
	if config.Deploy.HealthcheckPath != "/health/ready" {
		t.Errorf("deploy.healthcheckPath = %q, want /health/ready", config.Deploy.HealthcheckPath)
	}
	if config.Deploy.HealthcheckTimeout != 300 {
		t.Errorf("deploy.healthcheckTimeout = %d, want 300", config.Deploy.HealthcheckTimeout)
	}
	if config.Deploy.RestartPolicyType != "ON_FAILURE" {
		t.Errorf("deploy.restartPolicyType = %q, want ON_FAILURE", config.Deploy.RestartPolicyType)
	}
}
