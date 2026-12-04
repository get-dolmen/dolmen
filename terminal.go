package main

import (
	"os"

	"dolmen/internal/terminal"
)

// TerminalRequest opens a terminal at the size of its view.
type TerminalRequest struct {
	ID      string `json:"id"`
	Columns int    `json:"columns"`
	Rows    int    `json:"rows"`
}

// OpenTerminal starts the user's login shell in a new terminal, in the home
// directory. Its output arrives as terminal:output events.
func (a *App) OpenTerminal(request TerminalRequest) error {
	if err := a.ready(); err != nil {
		return err
	}
	shell, arguments := terminal.DefaultShell()
	return a.terminals.Open(terminal.Spec{
		ID:        request.ID,
		Program:   shell,
		Arguments: arguments,
		Directory: homeDirectory(),
		Columns:   request.Columns,
		Rows:      request.Rows,
	})
}

// WriteTerminal sends keyboard input to a terminal.
func (a *App) WriteTerminal(id, data string) error {
	if err := a.ready(); err != nil {
		return err
	}
	return a.terminals.Write(id, data)
}

// ResizeTerminal follows the size of a terminal's view, in character cells.
func (a *App) ResizeTerminal(id string, columns, rows int) error {
	if err := a.ready(); err != nil {
		return err
	}
	return a.terminals.Resize(id, columns, rows)
}

// CloseTerminal stops the process of a terminal.
func (a *App) CloseTerminal(id string) {
	if a.terminals != nil {
		a.terminals.Close(id)
	}
}

func homeDirectory() string {
	if home, err := os.UserHomeDir(); err == nil {
		return home
	}
	return ""
}
