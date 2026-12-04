import { Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Api, errorText } from '../../core/api';
import { Toasts } from '../../core/toast';
import type { McpStatus } from '../../core/models';
import { copyText } from '../../shared/copy-text';

/** The local MCP server that exposes saved connections to AI assistants. */
@Component({
  selector: 'dm-mcp-settings',
  imports: [FormsModule],
  templateUrl: './mcp-settings.html',
  styleUrl: './settings-form.scss',
})
export class McpSettings {
  private api = inject(Api);
  private toastService = inject(Toasts);

  public readonly mcpForm = {
    enabled: false,
    port: 8770,
    read: true,
    write: false,
    databases: '',
    schemas: '',
  };
  public readonly mcpStatus = signal<McpStatus | null>(null);
  public readonly mcpBusy = signal<'save' | 'token' | null>(null);

  public constructor() {
    void this.loadMcp();
  }

  public async loadMcp() {
    try {
      this.applyMcp(await this.api.mcpStatus());
    } catch (error) {
      this.toastService.error(errorText(error));
    }
  }

  private applyMcp(status: McpStatus) {
    this.mcpStatus.set(status);
    Object.assign(this.mcpForm, {
      enabled: status.enabled,
      port: status.port,
      read: status.read,
      write: status.write,
      databases: status.databases.join(', '),
      schemas: status.schemas.join(', '),
    });
  }

  /** Write access implies read access, so ticking it ticks Read too. */
  public setMcpWrite(write: boolean) {
    this.mcpForm.write = write;
    if (write) this.mcpForm.read = true;
  }

  public async saveMcp() {
    this.mcpBusy.set('save');
    try {
      const status = await this.api.saveMcpConfig({
        enabled: this.mcpForm.enabled,
        port: Number(this.mcpForm.port),
        token: this.mcpStatus()?.token ?? '',
        read: this.mcpForm.read,
        write: this.mcpForm.write,
        databases: splitList(this.mcpForm.databases),
        schemas: splitList(this.mcpForm.schemas),
      });
      this.applyMcp(status);
      if (status.lastError) this.toastService.error(status.lastError);
      else
        this.toastService.success(
          status.running ? 'MCP server is listening' : 'MCP settings saved',
        );
    } catch (error) {
      this.toastService.error(errorText(error));
    } finally {
      this.mcpBusy.set(null);
    }
  }

  public async regenerateMcpToken() {
    this.mcpBusy.set('token');
    try {
      this.applyMcp(await this.api.regenerateMcpToken());
      this.toastService.success('New MCP access token generated');
    } catch (error) {
      this.toastService.error(errorText(error));
    } finally {
      this.mcpBusy.set(null);
    }
  }

  public async copyMcpToken() {
    const token = this.mcpStatus()?.token;
    if (token) this.report(await copyText(token), 'Access token copied');
  }

  public async copyMcpConfig() {
    const status = this.mcpStatus();
    if (status)
      this.report(await copyText(this.mcpSnippet(status)), 'MCP client configuration copied');
  }

  /** A ready-to-paste mcpServers entry for the configured endpoint. */
  public mcpSnippet(status: McpStatus): string {
    return JSON.stringify(
      {
        mcpServers: {
          dolmen: {
            type: 'http',
            url: status.url,
            headers: { Authorization: `Bearer ${status.token}` },
          },
        },
      },
      null,
      2,
    );
  }

  private report(copied: boolean, message: string) {
    if (copied) this.toastService.success(message);
    else this.toastService.error('Clipboard is not available');
  }
}

/** Splits a comma- or newline-separated allow-list. */
function splitList(value: string): string[] {
  return value
    .split(/[\n,]/)
    .map((part) => part.trim())
    .filter((part) => part.length > 0);
}
