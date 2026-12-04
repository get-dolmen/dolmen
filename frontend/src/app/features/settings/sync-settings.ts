import { Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Api, errorText } from '../../core/api';
import { ConnectionStore } from '../../core/connection.store';
import { ScratchStore } from '../../core/scratch.store';
import { SyncStore } from '../../core/sync.store';
import { TabStore } from '../../core/tab.store';
import { Toasts } from '../../core/toast';
import type { SyncConfig } from '../../core/models';
import { relativeTime } from './relative-time';

/** Git sync of connections and scratch files. */
@Component({
  selector: 'dm-sync-settings',
  imports: [FormsModule],
  templateUrl: './sync-settings.html',
  styleUrl: './settings-form.scss',
})
export class SyncSettings {
  private api = inject(Api);
  private connectionStore = inject(ConnectionStore);
  private scratchStore = inject(ScratchStore);
  private tabStore = inject(TabStore);
  private syncStore = inject(SyncStore);
  private toastService = inject(Toasts);

  public readonly form: SyncConfig = {
    enabled: false,
    remote: '',
    branch: 'main',
    encrypted: false,
  };
  public readonly status = this.syncStore.status;
  public readonly password = signal('');
  public readonly busy = signal<'save' | 'sync' | null>(null);
  public readonly relativeTime = relativeTime;

  public constructor() {
    void this.loadForm();
  }

  public async loadForm() {
    await this.syncStore.refresh();
    const status = this.syncStore.status();
    if (!status) return;
    Object.assign(this.form, {
      enabled: status.enabled,
      remote: status.remote,
      branch: status.branch,
      encrypted: status.encrypted,
    });
  }

  public async save(): Promise<boolean> {
    this.busy.set('save');
    try {
      const savedConfig = await this.api.saveSyncConfig({ ...this.form });
      Object.assign(this.form, savedConfig);
      await this.syncStore.refresh();
      this.toastService.success('Sync settings saved');
      return true;
    } catch (error) {
      this.toastService.error(errorText(error));
      return false;
    } finally {
      this.busy.set(null);
    }
  }

  public async sync() {
    if (this.form.encrypted && !this.password().trim()) {
      this.toastService.error('Enter the master password to sync.');
      return;
    }
    if (!(await this.save())) return;
    this.busy.set('sync');
    try {
      // Write pending edits first: the backend merges what is on disk.
      await this.tabStore.flush();
      const result = await this.api.syncNow(this.password());
      await this.connectionStore.refresh();
      await this.scratchStore.reloadOpen();
      await this.syncStore.refresh();
      const connections = `${result.connections} connection${result.connections === 1 ? '' : 's'}`;
      const scratches = `${result.scratches} scratch file${result.scratches === 1 ? '' : 's'}`;
      this.toastService.success(`Synced ${connections} and ${scratches}`);
    } catch (error) {
      this.toastService.error(errorText(error));
      await this.syncStore.refresh();
    } finally {
      this.busy.set(null);
    }
  }
}
