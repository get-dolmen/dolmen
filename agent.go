package main

import (
	"context"
	"fmt"
	"os"
	"os/exec"
	"path/filepath"
	"runtime"
	"strings"
	"time"

	"dolmen/internal/agent"
	"dolmen/internal/terminal"
)

const agentDetectionTimeout = 5 * time.Second

// AgentRequest starts a coding agent in a new terminal.
type AgentRequest struct {
	ID      string        `json:"id"`
	Agent   agent.Kind    `json:"agent"`
	Command string        `json:"command"`
	Columns int           `json:"columns"`
	Rows    int           `json:"rows"`
	Context agent.Context `json:"context"`
}

// LaunchAgent starts an agent in a terminal, in Dolmen's agent workspace,
// wired to the MCP server when it is listening and briefed on the context.
func (a *App) LaunchAgent(request AgentRequest) error {
	if err := a.ready(); err != nil {
		return err
	}
	workspace := filepath.Join(a.configDir, "agent")
	if err := os.MkdirAll(workspace, 0o700); err != nil {
		return err
	}
	server := agent.Server{}
	if status := a.mcp.Status(); status.Running {
		server = agent.Server{URL: status.URL, Token: status.Token, Write: status.Write}
	}
	configPath := filepath.Join(workspace, agent.MCPConfigFile)
	plan, err := agent.Build(request.Agent, request.Command, server, request.Context, configPath, terminal.Quote)
	if err != nil {
		return err
	}
	if _, written := plan.Files[agent.MCPConfigFile]; !written {
		// The server is off: drop a token an earlier launch left.
		_ = os.Remove(configPath)
	}
	for name, content := range plan.Files {
		// The MCP configuration holds the access token: owner only.
		if err := os.WriteFile(filepath.Join(workspace, name), []byte(content), 0o600); err != nil {
			return fmt.Errorf("preparing the agent workspace: %w", err)
		}
	}
	program, arguments := terminal.ShellCommand(plan.CommandLine)
	return a.terminals.Open(terminal.Spec{
		ID:          request.ID,
		Program:     program,
		Arguments:   arguments,
		Directory:   workspace,
		Environment: plan.Environment,
		Columns:     request.Columns,
		Rows:        request.Rows,
	})
}

// DetectAgents returns the agents installed on this computer, looked up
// through the login shell so the user's PATH applies.
func (a *App) DetectAgents() []agent.Kind {
	names := []agent.Kind{agent.Claude, agent.Codex}
	found := []agent.Kind{}
	if runtime.GOOS == "windows" {
		for _, name := range names {
			if _, err := exec.LookPath(string(name)); err == nil {
				found = append(found, name)
			}
		}
		return found
	}
	ctx, cancel := context.WithTimeout(context.Background(), agentDetectionTimeout)
	defer cancel()
	shell, arguments := terminal.DefaultShell()
	script := "for name in claude codex; do command -v \"$name\" >/dev/null 2>&1 && echo \"$name\"; done"
	output, err := exec.CommandContext(ctx, shell, append(arguments, "-c", script)...).Output()
	if err != nil && len(output) == 0 {
		return found
	}
	for _, line := range strings.Fields(string(output)) {
		for _, name := range names {
			if line == string(name) {
				found = append(found, name)
			}
		}
	}
	return found
}
