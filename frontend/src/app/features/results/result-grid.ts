import {
  ApplicationRef,
  Component,
  EnvironmentInjector,
  type OnDestroy,
  type TemplateRef,
  ViewContainerRef,
  effect,
  inject,
  input,
  signal,
  untracked,
  viewChild,
} from '@angular/core';
import { DomPortalOutlet, TemplatePortal } from '@angular/cdk/portal';
import { AgGridAngular } from 'ag-grid-angular';
import {
  AllCommunityModule,
  ModuleRegistry,
  type CellContextMenuEvent,
  type CellKeyDownEvent,
  type ColDef,
  type FullWidthCellKeyDownEvent,
  type GridApi,
  type GridReadyEvent,
} from 'ag-grid-community';
import { Commands } from '../../core/commands';
import { MOD, isMac } from '../../core/ui';
import { ClickOutside, clampMenu } from '../../shared/click-outside';
import type { Cell, QueryResult } from '../../core/models';
import { cellText, displayCell } from '../../shared/cell';
import { estimateColumnWidth, gridTheme } from '../../shared/grid';
import { rowsToTSV } from './tsv';

ModuleRegistry.registerModules([AllCommunityModule]);

/** Where a cell menu opened, and on which cell. */
interface CellMenu {
  x: number;
  y: number;
  row: Cell[];
  /** -1 on the row-number column. */
  columnIndex: number;
}

const ROW_NUMBER_COLUMN: ColDef = {
  colId: '__row',
  headerName: '',
  valueGetter: (params) => (params.node?.rowIndex ?? 0) + 1,
  width: 56,
  pinned: 'left',
  sortable: false,
  resizable: false,
  suppressMovable: true,
  cellClass: 'rownum',
};

@Component({
  selector: 'dm-result-grid',
  imports: [AgGridAngular, ClickOutside],
  templateUrl: './result-grid.html',
  styles: `
    :host {
      display: block;
      height: 100%;
    }
    .grid {
      height: 100%;
      width: 100%;
    }
    :host ::ng-deep .null {
      color: var(--null);
      font-style: italic;
    }
    :host ::ng-deep .num {
      text-align: right;
      font-variant-numeric: tabular-nums;
    }
    :host ::ng-deep .rownum {
      color: var(--text-faint);
      text-align: right;
      background: var(--bg);
    }
  `,
})
export class ResultGrid implements OnDestroy {
  private commandService = inject(Commands);
  public readonly result = input.required<QueryResult>();
  /** Shows long text in a tooltip on hover (off inline, where it covers the code). */
  public readonly tooltips = input(true);
  public readonly theme = gridTheme;
  public readonly modifierKey = MOD;
  public readonly cellMenu = signal<CellMenu | null>(null);
  private menuTemplate = viewChild.required<TemplateRef<unknown>>('menuTemplate');
  private menuOutlet?: DomPortalOutlet;
  private applicationRef = inject(ApplicationRef);
  private environmentInjector = inject(EnvironmentInjector);
  private viewContainerRef = inject(ViewContainerRef);

  public readonly defaultColumnDefinition: ColDef = {
    sortable: true,
    resizable: true,
    minWidth: 60,
    suppressHeaderMenuButton: true,
    valueFormatter: (params) => displayCell(params.value),
    cellClass: (params) =>
      params.value === null ? 'null' : typeof params.value === 'number' ? 'num' : '',
    tooltipValueGetter: (params) =>
      this.tooltips() && typeof params.value === 'string' && params.value.length > 60
        ? params.value.slice(0, 2000)
        : undefined,
  };

  private gridApi?: GridApi;
  private shownResultId = '';
  private shownRowCount = 0;

  public constructor() {
    effect(() => {
      const result = this.result();
      untracked(() => this.renderResult(result));
    });
  }

  public onGridReady(event: GridReadyEvent) {
    this.gridApi = event.api;
    this.shownResultId = '';
    this.renderResult(this.result());
  }

  private renderResult(result: QueryResult) {
    const gridApi = this.gridApi;
    if (!gridApi) return;
    if (result.id === this.shownResultId) {
      // Same result with more rows (Fetch more): append without resetting scroll.
      if (result.rows.length > this.shownRowCount) {
        gridApi.applyTransaction({ add: result.rows.slice(this.shownRowCount) });
        this.shownRowCount = result.rows.length;
      }
      return;
    }
    const columns: ColDef[] = result.columns.map((column, columnIndex) => ({
      colId: `c${columnIndex}`,
      headerName: column.name,
      headerTooltip: column.type ? `${column.name} · ${column.type}` : column.name,
      valueGetter: (params) => (params.data as Cell[] | undefined)?.[columnIndex] ?? null,
      width: estimateColumnWidth(column.name, result.rows, columnIndex),
    }));
    gridApi.setGridOption('columnDefs', [ROW_NUMBER_COLUMN, ...columns]);
    gridApi.setGridOption('rowData', result.rows);
    this.shownResultId = result.id;
    this.shownRowCount = result.rows.length;
  }

  /** ⌘C / Ctrl+C copies the selected rows as TSV, or else the focused cell. */
  public onCellKeyDown(event: CellKeyDownEvent | FullWidthCellKeyDownEvent) {
    const keyboardEvent = event.event as KeyboardEvent | undefined;
    if (!('column' in event) || !keyboardEvent) return;
    if (
      keyboardEvent.key.toLowerCase() !== 'c' ||
      !(isMac ? keyboardEvent.metaKey : keyboardEvent.ctrlKey)
    )
      return;
    keyboardEvent.preventDefault();
    const selectedRows = this.gridApi?.getSelectedRows() as Cell[][] | undefined;
    if (selectedRows && selectedRows.length > 1) {
      void this.commandService.copy(rowsToTSV(this.result().columns, selectedRows, true));
    } else if (event.column.getColId() !== '__row') {
      void this.commandService.copy(cellText(event.value as Cell));
    } else if (event.data) {
      void this.commandService.copy(
        rowsToTSV(this.result().columns, [event.data as Cell[]], false),
      );
    }
  }

  public onCellContextMenu(event: CellContextMenuEvent) {
    const mouseEvent = event.event as MouseEvent | undefined;
    if (!mouseEvent || !event.data) return;
    mouseEvent.preventDefault();
    const columnId = event.column.getColId();
    // Keyboard-opened menus (Shift+F10) carry no pointer coordinates.
    const pointerX = mouseEvent instanceof MouseEvent ? mouseEvent.clientX : 8;
    const pointerY = mouseEvent instanceof MouseEvent ? mouseEvent.clientY : 8;
    this.cellMenu.set({
      ...clampMenu(pointerX, pointerY, 230, 160),
      row: event.data as Cell[],
      columnIndex: /^c\d+$/.test(columnId) ? Number(columnId.slice(1)) : -1,
    });
    // Its own container each time: disposing an outlet removes its element.
    this.menuOutlet?.dispose();
    const container = document.body.appendChild(document.createElement('div'));
    this.menuOutlet = new DomPortalOutlet(container, this.applicationRef, this.environmentInjector);
    this.menuOutlet.attachTemplatePortal(
      new TemplatePortal(this.menuTemplate(), this.viewContainerRef),
    );
  }

  public closeMenu() {
    this.cellMenu.set(null);
    this.menuOutlet?.dispose();
    this.menuOutlet = undefined;
  }

  public ngOnDestroy() {
    this.menuOutlet?.dispose();
  }

  public copyValue(menu: CellMenu) {
    this.closeMenu();
    void this.commandService.copy(cellText(menu.row[menu.columnIndex]));
  }

  public copyColumnName(menu: CellMenu) {
    this.closeMenu();
    void this.commandService.copy(this.result().columns[menu.columnIndex]?.name ?? '');
  }

  public copyRow(menu: CellMenu) {
    this.closeMenu();
    void this.commandService.copy(rowsToTSV(this.result().columns, [menu.row], false));
  }

  public copySelection() {
    this.closeMenu();
    void this.commandService.copy(rowsToTSV(this.result().columns, this.selectedRows(), true));
  }

  public selectedRows(): Cell[][] {
    return (this.gridApi?.getSelectedRows() as Cell[][]) ?? [];
  }
}
