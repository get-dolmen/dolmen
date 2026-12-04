import { Component, computed, inject } from '@angular/core';
import { MOD, Ui, type SettingsSection } from '../../core/ui';
import { Icon } from '../../shared/icon';
import { AgentSettings } from './agent-settings';
import { AppearanceSettings } from './appearance-settings';
import { EditorSettings } from './editor-settings';
import { LayoutSettings } from './layout-settings';
import { McpSettings } from './mcp-settings';
import { SyncSettings } from './sync-settings';

interface SectionEntry {
  id: SettingsSection;
  label: string;
  icon: string;
  description: string;
}

const SECTION_GROUPS: { label: string; sections: SectionEntry[] }[] = [
  {
    label: 'Interface',
    sections: [
      {
        id: 'appearance',
        label: 'Appearance',
        icon: 'palette',
        description: 'Colours of the window and the editor.',
      },
      {
        id: 'layout',
        label: 'Layout',
        icon: 'layout',
        description: 'Where the explorer, scratch files and query results appear.',
      },
      {
        id: 'editor',
        label: 'Editor',
        icon: 'code',
        description: 'How SQL is written and formatted.',
      },
    ],
  },
  {
    label: 'Integrations',
    sections: [
      {
        id: 'agent',
        label: 'Agent',
        icon: 'sparkle',
        description: 'The coding agent the terminal starts, wired to your databases.',
      },
      {
        id: 'sync',
        label: 'Git sync',
        icon: 'sync',
        description: 'Share connections and scratch files between computers.',
      },
      {
        id: 'mcp',
        label: 'MCP server',
        icon: 'plug',
        description: 'Let AI assistants query your databases through Dolmen.',
      },
    ],
  },
];

/** Application settings: a page over the workspace, one section at a time. */
@Component({
  selector: 'dm-settings-page',
  imports: [
    Icon,
    AgentSettings,
    AppearanceSettings,
    LayoutSettings,
    EditorSettings,
    SyncSettings,
    McpSettings,
  ],
  templateUrl: './settings-page.html',
  styleUrl: './settings-page.scss',
})
export class SettingsPage {
  public readonly uiState = inject(Ui);
  public readonly groups = SECTION_GROUPS;
  public readonly modifierKey = MOD;
  public readonly section = computed(
    () =>
      SECTION_GROUPS.flatMap((group) => group.sections).find(
        (entry) => entry.id === this.uiState.settingsSection(),
      ) ?? SECTION_GROUPS[0].sections[0],
  );

  public close() {
    this.uiState.settingsOpen.set(false);
  }
}
