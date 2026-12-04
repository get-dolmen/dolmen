import { Injectable } from '@angular/core';
import { Events } from '@wailsio/runtime';

/** Receives the events of one terminal. */
export interface TerminalSink {
  output(data: Uint8Array): void;
  exited(exitCode: number): void;
}

/**
 * Subscribes once to the terminal events of the backend and hands each one
 * to the terminal it belongs to.
 */
@Injectable({ providedIn: 'root' })
export class TerminalEvents {
  private readonly sinks = new Map<string, TerminalSink>();

  public constructor() {
    Events.On('terminal:output', ({ data }: { data: { id: string; data: string } }) => {
      this.sinks.get(data.id)?.output(decodeBase64(data.data));
    });
    Events.On('terminal:exited', ({ data }: { data: { id: string; exitCode: number } }) => {
      this.sinks.get(data.id)?.exited(data.exitCode);
    });
  }

  /** Registers the sink of a terminal and returns the function that removes it. */
  public register(id: string, sink: TerminalSink): () => void {
    this.sinks.set(id, sink);
    return () => {
      if (this.sinks.get(id) === sink) this.sinks.delete(id);
    };
  }
}

function decodeBase64(text: string): Uint8Array {
  const binary = atob(text);
  const bytes = new Uint8Array(binary.length);
  for (let index = 0; index < binary.length; index++) bytes[index] = binary.charCodeAt(index);
  return bytes;
}
