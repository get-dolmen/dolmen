// Package terminal runs shells and command-line programs in pseudo-terminals
// and streams their output to the frontend.
package terminal

import (
	"encoding/base64"
	"errors"
	"fmt"
	"io"
	"os"
	"os/exec"
	"sync"
	"sync/atomic"
	"time"

	"github.com/aymanbagabas/go-pty"
)

// Event names sent to the frontend.
const (
	OutputEvent = "terminal:output"
	ExitedEvent = "terminal:exited"
)

const (
	// drainQuiet is how long the output must pause, once the process exited,
	// before the terminal is closed; drainLimit bounds that wait.
	drainQuiet     = 100 * time.Millisecond
	drainLimit     = time.Second
	drainPoll      = 20 * time.Millisecond
	readBufferSize = 32 * 1024
	defaultColumns = 80
	defaultRows    = 24
)

// Spec describes a process to start in a pseudo-terminal.
type Spec struct {
	ID        string
	Program   string
	Arguments []string
	Directory string
	// Environment is added to the environment of this process.
	Environment []string
	Columns     int
	Rows        int
}

// Output is a chunk of what a terminal printed, base64-encoded so any byte
// survives the trip to the frontend.
type Output struct {
	ID   string `json:"id"`
	Data string `json:"data"`
}

// Exited reports that the process of a terminal ended.
type Exited struct {
	ID       string `json:"id"`
	ExitCode int    `json:"exitCode"`
}

// Emitter sends an event to the frontend.
type Emitter func(name string, data any)

// Manager owns the running terminals.
type Manager struct {
	emit Emitter

	mu        sync.Mutex
	terminals map[string]*session
}

type session struct {
	terminal pty.Pty
	command  *pty.Cmd
	closing  sync.Once
	// lastOutput is when output last arrived, in Unix nanoseconds.
	lastOutput atomic.Int64
	// readDone closes once the output is fully read.
	readDone chan struct{}
}

// NewManager returns a manager that reports output and exits through emit.
func NewManager(emit Emitter) *Manager {
	return &Manager{emit: emit, terminals: map[string]*session{}}
}

// Open starts a process in a new pseudo-terminal. An ID already in use is
// refused, so a view that reattaches never starts a second process.
func (m *Manager) Open(spec Spec) error {
	if spec.ID == "" || spec.Program == "" {
		return errors.New("a terminal needs an ID and a program")
	}
	m.mu.Lock()
	defer m.mu.Unlock()
	if _, exists := m.terminals[spec.ID]; exists {
		return fmt.Errorf("terminal %s is already open", spec.ID)
	}
	terminal, err := pty.New()
	if err != nil {
		return fmt.Errorf("creating a pseudo-terminal: %w", err)
	}
	if err := terminal.Resize(sizeOr(spec.Columns, defaultColumns), sizeOr(spec.Rows, defaultRows)); err != nil {
		_ = terminal.Close()
		return fmt.Errorf("sizing the pseudo-terminal: %w", err)
	}
	command := terminal.Command(spec.Program, spec.Arguments...)
	command.Dir = spec.Directory
	command.Env = append(baseEnvironment(), spec.Environment...)
	if err := command.Start(); err != nil {
		_ = terminal.Close()
		return fmt.Errorf("starting %s: %w", spec.Program, err)
	}
	running := &session{terminal: terminal, command: command, readDone: make(chan struct{})}
	m.terminals[spec.ID] = running
	go m.pump(spec.ID, running)
	go m.await(spec.ID, running)
	return nil
}

// pump forwards the output until the terminal closes.
func (m *Manager) pump(id string, running *session) {
	defer close(running.readDone)
	buffer := make([]byte, readBufferSize)
	for {
		count, err := running.terminal.Read(buffer)
		if count > 0 {
			running.lastOutput.Store(time.Now().UnixNano())
			m.emit(OutputEvent, Output{ID: id, Data: base64.StdEncoding.EncodeToString(buffer[:count])})
		}
		if err != nil {
			return
		}
	}
}

// await ends the terminal when its process exits, then reports the exit.
// The pseudo-terminal's other end stays open in this process, so on Linux
// reading would never end by itself: the terminal is closed once the last
// output has been read.
func (m *Manager) await(id string, running *session) {
	exitCode := exitCodeOf(running.command.Wait())
	exitedAt := time.Now()
	for deadline := exitedAt.Add(drainLimit); time.Now().Before(deadline); time.Sleep(drainPoll) {
		quietSince := time.Unix(0, running.lastOutput.Load())
		if quietSince.Before(exitedAt) {
			quietSince = exitedAt
		}
		if time.Since(quietSince) >= drainQuiet {
			break
		}
	}
	running.close()
	<-running.readDone
	m.mu.Lock()
	if m.terminals[id] == running {
		delete(m.terminals, id)
	}
	m.mu.Unlock()
	m.emit(ExitedEvent, Exited{ID: id, ExitCode: exitCode})
}

// Write sends keyboard input to a terminal.
func (m *Manager) Write(id, data string) error {
	running, err := m.get(id)
	if err != nil {
		return err
	}
	_, err = running.terminal.Write([]byte(data))
	return err
}

// Resize changes the size of a terminal, in character cells.
func (m *Manager) Resize(id string, columns, rows int) error {
	if columns <= 0 || rows <= 0 {
		return nil
	}
	running, err := m.get(id)
	if err != nil {
		return err
	}
	return running.terminal.Resize(columns, rows)
}

// Close stops the process of a terminal; its exit is still reported.
func (m *Manager) Close(id string) {
	m.mu.Lock()
	running := m.terminals[id]
	m.mu.Unlock()
	if running != nil {
		running.kill()
	}
}

// CloseAll stops every terminal, when the application quits.
func (m *Manager) CloseAll() {
	m.mu.Lock()
	running := make([]*session, 0, len(m.terminals))
	for _, terminal := range m.terminals {
		running = append(running, terminal)
	}
	m.mu.Unlock()
	for _, terminal := range running {
		terminal.kill()
	}
}

func (m *Manager) get(id string) (*session, error) {
	m.mu.Lock()
	defer m.mu.Unlock()
	running, ok := m.terminals[id]
	if !ok {
		return nil, fmt.Errorf("terminal %s is not running", id)
	}
	return running, nil
}

func (s *session) kill() {
	if s.command.Process != nil {
		_ = s.command.Process.Kill()
	}
	s.close()
}

func (s *session) close() {
	s.closing.Do(func() { _ = s.terminal.Close() })
}

// baseEnvironment is this process's environment, set up for a colour terminal.
func baseEnvironment() []string {
	return append(os.Environ(),
		"TERM=xterm-256color",
		"COLORTERM=truecolor",
		"TERM_PROGRAM=dolmen",
	)
}

func sizeOr(value, fallback int) int {
	if value > 0 {
		return value
	}
	return fallback
}

func exitCodeOf(err error) int {
	if err == nil {
		return 0
	}
	var exitError *exec.ExitError
	if errors.As(err, &exitError) {
		return exitError.ExitCode()
	}
	if errors.Is(err, io.EOF) {
		return 0
	}
	return -1
}
