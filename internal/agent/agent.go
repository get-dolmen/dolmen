// Package agent prepares coding agents (Claude Code, Codex or any command
// line) to run in a Dolmen terminal, wired to Dolmen's MCP server and briefed
// on the connection the user is working with.
package agent

import (
	"encoding/json"
	"errors"
	"fmt"
	"strings"
)

// Kind names an agent Dolmen knows how to wire.
type Kind string

const (
	Claude Kind = "claude"
	Codex  Kind = "codex"
	Custom Kind = "custom"
)

// ServerName is the name the agents know Dolmen's MCP server by.
const ServerName = "dolmen"

// Environment variables every agent receives, so a custom command can wire
// the MCP server itself.
const (
	URLVariable    = "DOLMEN_MCP_URL"
	TokenVariable  = "DOLMEN_MCP_TOKEN"
	ConfigVariable = "DOLMEN_MCP_CONFIG"
)

// Files written in the agent workspace.
const (
	BriefingFile  = "AGENTS.md"
	ClaudeFile    = "CLAUDE.md"
	MCPConfigFile = ".dolmen-mcp.json"
)

// readTools are the MCP tools that cannot change anything, which Claude Code
// may call without asking each time. Writes still ask.
var readTools = []string{
	"list_connections", "list_databases", "list_schemas", "list_tables",
	"describe_table", "get_table_ddl", "read_query",
}

// Server is how to reach Dolmen's MCP server; an empty URL means it is off.
type Server struct {
	URL   string
	Token string
	Write bool
}

// Context is what the user is looking at when the agent starts.
type Context struct {
	Connection string `json:"connection"`
	Driver     string `json:"driver"`
	Database   string `json:"database"`
	Schema     string `json:"schema"`
	ReadOnly   bool   `json:"readOnly"`
}

// Plan is everything needed to start an agent: the command line for the
// login shell, extra environment, and the files of its workspace.
type Plan struct {
	CommandLine string
	Environment []string
	// Files maps a name in the workspace to its content.
	Files map[string]string
}

// Quoter quotes a word for the shell that runs the command line.
type Quoter func(string) string

// Build prepares an agent. configPath is where the MCP configuration file
// will be written, for agents that read it from a path.
func Build(kind Kind, customCommand string, server Server, context Context, configPath string, quote Quoter) (Plan, error) {
	plan := Plan{Files: map[string]string{
		BriefingFile: Briefing(server, context),
		ClaudeFile:   "@" + BriefingFile + "\n",
	}}
	if server.URL != "" {
		configuration, err := mcpConfiguration(server)
		if err != nil {
			return Plan{}, err
		}
		plan.Files[MCPConfigFile] = configuration
		plan.Environment = []string{
			URLVariable + "=" + server.URL,
			TokenVariable + "=" + server.Token,
			ConfigVariable + "=" + configPath,
		}
	}

	switch kind {
	case Claude:
		words := []string{"claude"}
		if server.URL != "" {
			allowed := make([]string, 0, len(readTools))
			for _, tool := range readTools {
				allowed = append(allowed, "mcp__"+ServerName+"__"+tool)
			}
			words = append(words, "--mcp-config", configPath, "--allowedTools", strings.Join(allowed, ","))
		}
		words = append(words, "--append-system-prompt", contextLine(server, context))
		plan.CommandLine = join(words, quote)
	case Codex:
		words := []string{"codex"}
		if server.URL != "" {
			words = append(words,
				"-c", fmt.Sprintf("mcp_servers.%s.url=%q", ServerName, server.URL),
				"-c", fmt.Sprintf("mcp_servers.%s.bearer_token_env_var=%q", ServerName, TokenVariable),
			)
		}
		plan.CommandLine = join(words, quote)
	case Custom:
		command := strings.TrimSpace(customCommand)
		if command == "" {
			return Plan{}, errors.New("set the command of the custom agent in Settings → Agent")
		}
		plan.CommandLine = command
	default:
		return Plan{}, fmt.Errorf("unknown agent %q", kind)
	}
	return plan, nil
}

// Briefing is the AGENTS.md of the workspace: what Dolmen offers the agent,
// how to behave with a database, and the current context.
func Briefing(server Server, context Context) string {
	var text strings.Builder
	text.WriteString("# Dolmen\n\n")
	text.WriteString("You are running in a terminal inside Dolmen, a desktop SQL client. ")
	if server.URL == "" {
		text.WriteString("Dolmen's MCP server is turned off, so you cannot reach the user's databases: " +
			"if the task needs them, ask the user to turn it on in Dolmen (Settings → MCP server) and restart you.\n\n")
	} else {
		text.WriteString("The `" + ServerName + "` MCP server gives you the database connections saved in Dolmen:\n\n")
		text.WriteString("- `list_connections`, `list_databases`, `list_schemas`, `list_tables`: find your way around.\n")
		text.WriteString("- `describe_table`, `get_table_ddl`: columns, keys and definitions.\n")
		text.WriteString("- `read_query`: run read-only SQL.\n")
		if server.Write {
			text.WriteString("- `write_query`: run SQL that changes data or schema.\n")
		} else {
			text.WriteString("- Writes are turned off in Dolmen: you can only read.\n")
		}
		text.WriteString("\n")
	}
	text.WriteString("## Working with databases\n\n")
	text.WriteString("- Look at the schema before writing SQL, and use the dialect of the connection.\n")
	text.WriteString("- Keep result sets small: add a LIMIT (or FETCH FIRST) while exploring.\n")
	text.WriteString("- Before any statement that changes data or schema, show it and ask the user.\n")
	text.WriteString("- When the user wants SQL to run themselves, give it in a ```sql block: Dolmen's editor is one click away.\n\n")
	text.WriteString("## Current context\n\n")
	text.WriteString(contextLine(server, context) + "\n")
	return text.String()
}

// contextLine describes the connection in use in one sentence.
func contextLine(server Server, context Context) string {
	if context.Connection == "" {
		return "The user has no connection selected in Dolmen right now."
	}
	sentence := fmt.Sprintf("The user is working on the Dolmen connection %q", context.Connection)
	if context.Driver != "" {
		sentence += " (" + context.Driver + ")"
	}
	if context.Database != "" {
		sentence += fmt.Sprintf(", database %q", context.Database)
	}
	if context.Schema != "" {
		sentence += fmt.Sprintf(", schema %q", context.Schema)
	}
	sentence += "."
	if context.ReadOnly {
		sentence += " This connection is read-only."
	}
	if server.URL != "" {
		sentence += " Reach it through the " + ServerName + " MCP server."
	}
	return sentence
}

func mcpConfiguration(server Server) (string, error) {
	configuration := map[string]any{
		"mcpServers": map[string]any{
			ServerName: map[string]any{
				"type":    "http",
				"url":     server.URL,
				"headers": map[string]string{"Authorization": "Bearer " + server.Token},
			},
		},
	}
	encoded, err := json.MarshalIndent(configuration, "", "  ")
	if err != nil {
		return "", err
	}
	return string(encoded) + "\n", nil
}

func join(words []string, quote Quoter) string {
	quoted := make([]string, len(words))
	for index, word := range words {
		quoted[index] = quote(word)
	}
	return strings.Join(quoted, " ")
}
