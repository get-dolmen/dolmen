//go:build !windows

package terminal

import (
	"encoding/base64"
	"strings"
	"sync"
	"testing"
	"time"
)

type recorder struct {
	mu     sync.Mutex
	output strings.Builder
	exited chan Exited
}

func (r *recorder) emit(name string, data any) {
	switch name {
	case OutputEvent:
		decoded, _ := base64.StdEncoding.DecodeString(data.(Output).Data)
		r.mu.Lock()
		r.output.Write(decoded)
		r.mu.Unlock()
	case ExitedEvent:
		r.exited <- data.(Exited)
	}
}

func TestOpenStreamsOutputAndExitCode(t *testing.T) {
	events := &recorder{exited: make(chan Exited, 1)}
	manager := NewManager(events.emit)
	if err := manager.Open(Spec{ID: "one", Program: "/bin/sh", Arguments: []string{"-c", "printf hello; exit 3"}}); err != nil {
		t.Fatal(err)
	}
	select {
	case exited := <-events.exited:
		if exited.ID != "one" || exited.ExitCode != 3 {
			t.Fatalf("exit = %+v, want terminal one with code 3", exited)
		}
	case <-time.After(5 * time.Second):
		t.Fatal("the terminal never exited")
	}
	events.mu.Lock()
	defer events.mu.Unlock()
	if !strings.Contains(events.output.String(), "hello") {
		t.Fatalf("output = %q, want hello", events.output.String())
	}
	if err := manager.Write("one", "x"); err == nil {
		t.Fatal("writing to an exited terminal should fail")
	}
}

func TestOpenRefusesADuplicateID(t *testing.T) {
	events := &recorder{exited: make(chan Exited, 2)}
	manager := NewManager(events.emit)
	spec := Spec{ID: "same", Program: "/bin/sh", Arguments: []string{"-c", "sleep 5"}}
	if err := manager.Open(spec); err != nil {
		t.Fatal(err)
	}
	if err := manager.Open(spec); err == nil {
		t.Fatal("a second terminal with the same ID should be refused")
	}
	manager.CloseAll()
	select {
	case <-events.exited:
	case <-time.After(5 * time.Second):
		t.Fatal("closing did not end the terminal")
	}
}

func TestWriteReachesTheProcess(t *testing.T) {
	events := &recorder{exited: make(chan Exited, 1)}
	manager := NewManager(events.emit)
	if err := manager.Open(Spec{ID: "echo", Program: "/bin/sh", Arguments: []string{"-c", "read line; printf 'got:%s' \"$line\""}}); err != nil {
		t.Fatal(err)
	}
	if err := manager.Write("echo", "ping\r"); err != nil {
		t.Fatal(err)
	}
	select {
	case <-events.exited:
	case <-time.After(5 * time.Second):
		t.Fatal("the terminal never exited")
	}
	events.mu.Lock()
	defer events.mu.Unlock()
	if !strings.Contains(events.output.String(), "got:ping") {
		t.Fatalf("output = %q, want got:ping", events.output.String())
	}
}

func TestQuote(t *testing.T) {
	cases := map[string]string{
		"plain":       "plain",
		"/a/b-c.json": "/a/b-c.json",
		"two words":   "'two words'",
		"it's":        `'it'\''s'`,
		"":            "''",
		"$HOME":       "'$HOME'",
	}
	for word, want := range cases {
		if got := Quote(word); got != want {
			t.Errorf("Quote(%q) = %s, want %s", word, got, want)
		}
	}
}
