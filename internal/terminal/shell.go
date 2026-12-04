package terminal

import (
	"os"
	"os/exec"
	"path/filepath"
	"runtime"
	"strings"
)

// DefaultShell returns the user's shell and the arguments that start it as a
// login shell, so it sees the same PATH as a terminal application even when
// Dolmen was started from the Finder or a desktop launcher.
func DefaultShell() (string, []string) {
	if runtime.GOOS == "windows" {
		if shell, err := lookPath("pwsh.exe", "powershell.exe"); err == nil {
			return shell, []string{"-NoLogo"}
		}
		if comspec := os.Getenv("COMSPEC"); comspec != "" {
			return comspec, nil
		}
		return "cmd.exe", nil
	}
	shell := os.Getenv("SHELL")
	if shell == "" {
		if runtime.GOOS == "darwin" {
			shell = "/bin/zsh"
		} else {
			shell = "/bin/bash"
		}
	}
	return shell, []string{"-l"}
}

// ShellCommand returns how to run a command line through the user's login
// shell, then stay in an interactive shell once it ends, so its last output
// stays readable and the terminal stays usable.
func ShellCommand(commandLine string) (string, []string) {
	shell, arguments := DefaultShell()
	if runtime.GOOS == "windows" {
		name := strings.ToLower(filepath.Base(shell))
		if strings.HasPrefix(name, "pwsh") || strings.HasPrefix(name, "powershell") {
			return shell, append(arguments, "-NoExit", "-Command", commandLine)
		}
		return shell, []string{"/K", commandLine}
	}
	return shell, append(arguments, "-i", "-c", commandLine+`; exec "$SHELL" -l`)
}

// Quote returns a word the shell of ShellCommand reads back unchanged.
func Quote(word string) string {
	if runtime.GOOS == "windows" {
		return `"` + strings.ReplaceAll(word, `"`, `\"`) + `"`
	}
	if word != "" && strings.IndexFunc(word, func(character rune) bool {
		return !(character >= 'a' && character <= 'z' || character >= 'A' && character <= 'Z' ||
			character >= '0' && character <= '9' || strings.ContainsRune("-_./=:@,+", character))
	}) < 0 {
		return word
	}
	return "'" + strings.ReplaceAll(word, "'", `'\''`) + "'"
}

func lookPath(names ...string) (string, error) {
	var lastError error
	for _, name := range names {
		path, err := exec.LookPath(name)
		if err == nil {
			return path, nil
		}
		lastError = err
	}
	return "", lastError
}
