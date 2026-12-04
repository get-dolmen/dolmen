package agent

import (
	"encoding/json"
	"strings"
	"testing"
)

func plainQuote(word string) string {
	if strings.ContainsAny(word, " \"(),") {
		return "'" + word + "'"
	}
	return word
}

var server = Server{URL: "http://127.0.0.1:8770/mcp", Token: "secret"}

func TestClaudeIsWiredToTheMCPServer(t *testing.T) {
	plan, err := Build(Claude, "", server, Context{Connection: "shop", Driver: "postgres", Database: "sales"}, "/work/.dolmen-mcp.json", plainQuote)
	if err != nil {
		t.Fatal(err)
	}
	for _, want := range []string{"claude --mcp-config /work/.dolmen-mcp.json", "mcp__dolmen__read_query", "--append-system-prompt"} {
		if !strings.Contains(plan.CommandLine, want) {
			t.Errorf("command line %q lacks %q", plan.CommandLine, want)
		}
	}
	if strings.Contains(plan.CommandLine, "write_query") {
		t.Error("writes must not be pre-approved")
	}
	if strings.Contains(plan.CommandLine, "secret") {
		t.Error("the token must not appear on the command line")
	}
	var configuration struct {
		MCPServers map[string]struct {
			URL     string            `json:"url"`
			Headers map[string]string `json:"headers"`
		} `json:"mcpServers"`
	}
	if err := json.Unmarshal([]byte(plan.Files[MCPConfigFile]), &configuration); err != nil {
		t.Fatal(err)
	}
	if got := configuration.MCPServers["dolmen"].Headers["Authorization"]; got != "Bearer secret" {
		t.Errorf("authorization = %q", got)
	}
}

func TestCodexReadsTheTokenFromTheEnvironment(t *testing.T) {
	plan, err := Build(Codex, "", server, Context{}, "/work/.dolmen-mcp.json", plainQuote)
	if err != nil {
		t.Fatal(err)
	}
	if !strings.Contains(plan.CommandLine, `mcp_servers.dolmen.bearer_token_env_var="DOLMEN_MCP_TOKEN"`) {
		t.Errorf("command line = %q", plan.CommandLine)
	}
	if !contains(plan.Environment, "DOLMEN_MCP_TOKEN=secret") {
		t.Errorf("environment = %v", plan.Environment)
	}
}

func TestCustomCommandRunsAsTyped(t *testing.T) {
	plan, err := Build(Custom, "  opencode --model x ", server, Context{}, "/work/c.json", plainQuote)
	if err != nil {
		t.Fatal(err)
	}
	if plan.CommandLine != "opencode --model x" {
		t.Errorf("command line = %q", plan.CommandLine)
	}
	if !contains(plan.Environment, "DOLMEN_MCP_CONFIG=/work/c.json") {
		t.Errorf("environment = %v", plan.Environment)
	}
	if _, err := Build(Custom, " ", server, Context{}, "", plainQuote); err == nil {
		t.Error("an empty custom command should be refused")
	}
}

func TestWithoutTheServerTheAgentIsToldWhy(t *testing.T) {
	plan, err := Build(Claude, "", Server{}, Context{}, "/work/c.json", plainQuote)
	if err != nil {
		t.Fatal(err)
	}
	if strings.Contains(plan.CommandLine, "--mcp-config") || len(plan.Environment) > 0 {
		t.Errorf("no MCP wiring expected, got %q %v", plan.CommandLine, plan.Environment)
	}
	if _, written := plan.Files[MCPConfigFile]; written {
		t.Error("no MCP configuration expected")
	}
	if !strings.Contains(plan.Files[BriefingFile], "turned off") {
		t.Errorf("briefing = %q", plan.Files[BriefingFile])
	}
}

func TestBriefingDescribesTheContext(t *testing.T) {
	briefing := Briefing(server, Context{Connection: "shop", Driver: "mysql", Database: "sales", Schema: "", ReadOnly: true})
	for _, want := range []string{`connection "shop" (mysql), database "sales"`, "read-only", "Writes are turned off"} {
		if !strings.Contains(briefing, want) {
			t.Errorf("briefing lacks %q:\n%s", want, briefing)
		}
	}
}

func contains(values []string, want string) bool {
	for _, value := range values {
		if value == want {
			return true
		}
	}
	return false
}
