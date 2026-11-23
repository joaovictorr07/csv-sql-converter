import { CommonModule } from '@angular/common';
import { ChangeDetectionStrategy, Component, inject, input, output, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ColumnMapping } from '../models/column-mapping';
import {
  AutoIncrementIdConfig,
  RelationshipTargetMode,
  TableConfig
} from '../models/table-config';
import { I18nService } from '../services/i18n.service';
import { StoreService } from '../services/store.service';
import { BooleanMode } from '../types/boolean-mode';
import { ColumnValueType } from '../types/column-value-type';

@Component({
  selector: 'app-table-config',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [CommonModule, FormsModule],
  template: `
    <div class="table-sheet">
      <div class="table-sheet-header">
        <div>
          <h3>{{ config().name }}</h3>
          <p>{{ i18n.t('tableConfig.rows', { count: config().data.length }) }} · {{ i18n.t('tableConfig.columns', { count: config().columns.length }) }}</p>
        </div>
        <button type="button" (click)="remove.emit(config().id)" class="ui-secondary-button">
          {{ i18n.t('tableConfig.remove') }}
        </button>
      </div>

      <div class="table-essentials">
        <div>
          <label [attr.for]="'sql-table-name-' + config().id" class="field-label">{{ i18n.t('tableConfig.sqlTableName') }}</label>
          <input
            [id]="'sql-table-name-' + config().id"
            type="text"
            [ngModel]="config().sqlTableName"
            (ngModelChange)="updateSqlName($event)"
            class="ui-input"
          >
        </div>
        <div>
          <label [attr.for]="'delimiter-' + config().id" class="field-label">{{ i18n.t('tableConfig.delimiter') }}</label>
          <select
            [id]="'delimiter-' + config().id"
            [ngModel]="config().delimiter"
            (ngModelChange)="updateDelimiter($event)"
            class="ui-select"
          >
            <option value=",">{{ i18n.t('tableConfig.delimiters.comma') }}</option>
            <option value=";">{{ i18n.t('tableConfig.delimiters.semicolon') }}</option>
            <option value="|">{{ i18n.t('tableConfig.delimiters.pipe') }}</option>
            <option value="TAB">{{ i18n.t('tableConfig.delimiters.tab') }}</option>
          </select>
          <p class="field-hint">{{ i18n.t('tableConfig.delimiterReparseHint') }}</p>
        </div>
        <label class="include-file">
          <input type="checkbox" class="ui-checkbox" [checked]="config().selected" (change)="toggleSelection($event)">
          {{ i18n.t('workbench.includeFile') }}
        </label>
      </div>

      <div class="ui-accordion main-mapping">
        <button
          type="button"
          class="ui-accordion-header"
          [attr.aria-expanded]="showParentCols()"
          [attr.aria-controls]="'parent-mapping-' + config().id"
          (click)="toggleParentCols()"
        >
          <span>{{ i18n.t('tableConfig.parentColumnMapping') }}</span>
          <div class="flex items-center gap-2">
            <span class="text-xs text-[var(--app-text-muted)]">{{ i18n.t('tableConfig.columnMappingSelected', { count: countIncluded(config().parentMappings) }) }}</span>
            <svg class="h-4 w-4 transition-transform duration-200" [class.rotate-180]="showParentCols()" viewBox="0 0 20 20" fill="currentColor">
              <path fill-rule="evenodd" d="M5.293 7.293a1 1 0 011.414 0L10 10.586l3.293-3.293a1 1 0 111.414 1.414l-4 4a1 1 0 01-1.414 0l-4-4a1 1 0 010-1.414z" clip-rule="evenodd"/>
            </svg>
          </div>
        </button>

        <div class="ui-accordion-grid" [class.is-open]="showParentCols()" [id]="'parent-mapping-' + config().id"
          [attr.inert]="showParentCols() ? null : ''" [attr.aria-hidden]="!showParentCols()">
          <div class="ui-accordion-inner custom-scrollbar">
            <div class="mapping-head mb-2 text-xs font-semibold text-[var(--app-text-muted)]">
              <div class="text-center">{{ i18n.t('tableConfig.include') }}</div>
              <div class="" [attr.data-label]="i18n.t('tableConfig.sqlColumn')">{{ i18n.t('tableConfig.csvHeader') }}</div>
              <div class="" [attr.data-label]="i18n.t('tableConfig.sqlColumn')">{{ i18n.t('tableConfig.sqlColumn') }}</div>
              <div class="" [attr.data-label]="i18n.t('tableConfig.valueType')">{{ i18n.t('tableConfig.valueType') }}</div>
            </div>
            @for (map of config().parentMappings; track map.original) {
              <div class="mapping-row">
                <label class="mapping-include flex justify-center">
                  <input
                    type="checkbox"
                    [attr.aria-label]="i18n.t('tableConfig.includeColumn', { column: map.original })"
                    [checked]="map.include"
                    [disabled]="isPrimaryKeySelected(map.original)"
                    (change)="updateParentMap(map.original, { include: $any($event.target).checked })"
                    class="ui-checkbox disabled:cursor-not-allowed disabled:opacity-60"
                  >
                </label>
                <div class="mapping-source font-mono text-xs text-[var(--app-text)]" title="{{ map.original }}">
                  {{ map.original }}
                </div>
                <div class="" [attr.data-label]="i18n.t('tableConfig.sqlColumn')">
                  <input
                    type="text"
                    [attr.aria-label]="i18n.t('tableConfig.columnSqlName', { column: map.original })"
                    [ngModel]="map.sqlName"
                    (change)="updateParentMap(map.original, { sqlName: $any($event.target).value })"
                    class="ui-input mapping-input font-mono"
                  >
                </div>
                <div class="" [attr.data-label]="i18n.t('tableConfig.valueType')">
                  <select
                    [attr.aria-label]="i18n.t('tableConfig.columnType', { column: map.original })"
                    [ngModel]="map.valueType"
                    (ngModelChange)="updateParentType(map.original, $event)"
                    class="ui-select mapping-input"
                  >
                    @for (valueType of valueTypes; track valueType) {
                      <option [value]="valueType">{{ i18n.t('tableConfig.valueTypes.' + valueType) }}</option>
                    }
                  </select>
                </div>
              </div>
            }
          </div>
        </div>
      </div>

      <details class="advanced-config" data-section="booleans">
        <summary>{{ i18n.t('tableConfig.booleanHandling') }}</summary>
        <div class="advanced-body">
          <div>
            <label [attr.for]="'boolean-mode-' + config().id" class="field-label">{{ i18n.t('tableConfig.booleanHandling') }}</label>
            <select
              [id]="'boolean-mode-' + config().id"
              [ngModel]="config().booleanMode"
              (ngModelChange)="updateBoolMode($event)"
              class="ui-select"
            >
              <option value="AS_IS">{{ i18n.t('tableConfig.booleanOptions.AS_IS') }}</option>
              <option value="TRUE_FALSE">{{ i18n.t('tableConfig.booleanOptions.TRUE_FALSE') }}</option>
              <option value="BIT">{{ i18n.t('tableConfig.booleanOptions.BIT') }}</option>
              <option value="STRING">{{ i18n.t('tableConfig.booleanOptions.STRING') }}</option>
            </select>
          </div>
        </div>
      </details>
      <details class="advanced-config" data-section="keys">
        <summary>{{ i18n.t('workbench.keysAndId') }}</summary>
        <div class="advanced-body">
          <div>
            <p class="field-label">
              {{ config().hasChildInSameFile ? i18n.t('tableConfig.primaryKeyGrouping') : i18n.t('tableConfig.primaryKeyPk') }}
            </p>
            <div class="primary-key-options">
              <p class="mb-2 text-xs text-[var(--app-text-muted)]">{{ i18n.t('tableConfig.primaryKeyHint') }}</p>
              <div class="custom-scrollbar max-h-40 space-y-2 overflow-y-auto pr-1">
                @for (col of config().columns; track col) {
                    <label class="flex items-center gap-2 text-sm text-[var(--app-text)]">
                    <input
                      type="checkbox"
                      [checked]="isPrimaryKeySelected(col)"
                      (change)="togglePk(col, $any($event.target).checked)"
                      class="ui-checkbox"
                    >
                    <span class="truncate">{{ col }}</span>
                  </label>
                }
              </div>
            </div>
          </div>
          <div class="config-group">
            <div class="mb-3 flex items-center justify-between gap-3">
              <div>
                <h4 class="text-xs font-semibold uppercase tracking-wider text-[var(--app-text-muted)]">
                  {{ i18n.t('tableConfig.autoIncrementId.title') }}
                </h4>
                <p class="field-hint">{{ i18n.t('tableConfig.autoIncrementId.hint') }}</p>
              </div>
              <label class="flex cursor-pointer items-center gap-2 text-sm text-[var(--app-text)]">
                <input
                  type="checkbox"
                  [checked]="config().autoIncrementId.enabled"
                  (change)="updateAutoIncrementEnabled($event)"
                class="ui-checkbox"
                >
                <span>{{ i18n.t('tableConfig.autoIncrementId.enabled') }}</span>
              </label>
            </div>

            <div class="grid grid-cols-1 gap-4 md:grid-cols-2">
              <div>
                <label [attr.for]="'auto-id-column-' + config().id" class="field-label">{{ i18n.t('tableConfig.autoIncrementId.columnName') }}</label>
                <input
                  [id]="'auto-id-column-' + config().id"
                  type="text"
                  [ngModel]="config().autoIncrementId.columnName"
                  (ngModelChange)="updateAutoIncrementColumnName($event)"
                  [disabled]="!config().autoIncrementId.enabled"
                  class="ui-input"
                >
              </div>

              <div>
                <label [attr.for]="'auto-id-start-' + config().id" class="field-label">{{ i18n.t('tableConfig.autoIncrementId.startAt') }}</label>
                <input
                  [id]="'auto-id-start-' + config().id"
                  type="number"
                  step="1"
                  [ngModel]="config().autoIncrementId.startAt"
                  (change)="updateAutoIncrementStartAt($event)"
                  [disabled]="!config().autoIncrementId.enabled"
                  class="ui-input"
                >
              </div>
            </div>
          </div>
        </div>
      </details>
      <details class="advanced-config" data-section="relationships">
        <summary>{{ i18n.t('workbench.relationships') }}</summary>
        <div class="advanced-body">
            <div class="mb-5">
            <label class="flex cursor-pointer items-center gap-2">
              <input
                type="checkbox"
                [checked]="config().hasChildInSameFile"
                (change)="updateHasChild($event)"
                class="ui-checkbox"
              >
              <span class="text-sm font-medium text-[var(--app-text)]">{{ i18n.t('tableConfig.hasChildInSameFile') }}</span>
            </label>
          </div>

          @if (config().hasChildInSameFile) {
            <div class="relationship-surface mt-3 space-y-4 p-4 sm:ml-4" animate.enter="relation-enter">
              <h4 class="text-sm font-semibold text-[var(--app-accent)]">{{ i18n.t('tableConfig.childTableSettings') }}</h4>

              <div class="mb-4 grid grid-cols-1 gap-4 md:grid-cols-2">
                <div>
                  <label [attr.for]="'child-table-name-' + config().id" class="field-label">{{ i18n.t('tableConfig.childSqlTableName') }}</label>
                  <input
                    [id]="'child-table-name-' + config().id"
                    type="text"
                    [ngModel]="config().childSqlTableName"
                    (ngModelChange)="updateChildName($event)"
                    class="ui-input"
                  >
                </div>

                <div>
                  <label [attr.for]="'same-file-target-' + config().id" class="field-label">{{ i18n.t('tableConfig.relationshipTargetMode') }}</label>
                  <select
                    [id]="'same-file-target-' + config().id"
                    [ngModel]="config().relationshipTargetMode"
                    (ngModelChange)="updateRelationshipTargetMode($event)"
                    class="ui-select"
                  >
                    <option value="auto-increment">{{ i18n.t('tableConfig.relationshipTargetModes.auto-increment') }}</option>
                    <option value="selected-pk">{{ i18n.t('tableConfig.relationshipTargetModes.selected-pk') }}</option>
                  </select>
                </div>
              </div>

              @if (config().relationshipTargetMode === 'auto-increment') {
                <div class="mb-4">
                  <label [attr.for]="'same-file-fk-' + config().id" class="field-label">{{ i18n.t('tableConfig.foreignKeySqlColumn') }}</label>
                  <input
                    [id]="'same-file-fk-' + config().id"
                    type="text"
                    [ngModel]="config().sameFileForeignKeyColumnName"
                    (ngModelChange)="updateSameFileForeignKeyColumnName($event)"
                    class="ui-input"
                  >
                </div>
              } @else {
                <div class="ui-accordion mb-4">
                  <div class="ui-accordion-header">
                    {{ i18n.t('tableConfig.childForeignKeyColumns') }}
                  </div>
                  <div class="space-y-2 p-3">
                    @for (fkConfig of config().sameFileSelectedPkForeignKeys; track fkConfig.parentColumn; let index = $index) {
                      <div class="grid gap-2 md:grid-cols-2">
                        <div class="rounded border border-[var(--app-border)] bg-[var(--app-surface-subtle)] px-3 py-2 text-xs text-[var(--app-text)]">
                          <div class="text-xs uppercase tracking-wide text-[var(--app-text-muted)]">{{ i18n.t('tableConfig.parentPkColumn') }}</div>
                          <div class="mt-1 font-mono">{{ fkConfig.parentColumn }}</div>
                        </div>
                        <div>
                          <label [attr.for]="'same-file-selected-fk-' + config().id + '-' + index" class="field-label">{{ i18n.t('tableConfig.foreignKeySqlColumn') }}</label>
                          <input
                            [id]="'same-file-selected-fk-' + config().id + '-' + index"
                            type="text"
                            [ngModel]="fkConfig.fkColumnName"
                            (ngModelChange)="updateSameFileSelectedPkForeignKey(fkConfig.parentColumn, $event)"
                            class="ui-input"
                          >
                        </div>
                      </div>
                    }
                  </div>
                </div>
              }

              <div class="ui-accordion">
                <button
                  type="button"
                  class="ui-accordion-header"
                  [attr.aria-expanded]="showChildCols()"
                  [attr.aria-controls]="'child-mapping-' + config().id"
                  (click)="toggleChildCols()"
                >
                  <span>{{ i18n.t('tableConfig.childColumnMapping') }}</span>
                  <div class="flex items-center gap-2">
                    <span class="text-xs text-[var(--app-text-muted)]">{{ i18n.t('tableConfig.columnMappingSelected', { count: countIncluded(config().childMappings) }) }}</span>
                    <svg class="h-4 w-4 transition-transform duration-200" [class.rotate-180]="showChildCols()" viewBox="0 0 20 20" fill="currentColor">
                      <path fill-rule="evenodd" d="M5.293 7.293a1 1 0 011.414 0L10 10.586l3.293-3.293a1 1 0 111.414 1.414l-4 4a1 1 0 01-1.414 0l-4-4a1 1 0 010-1.414z" clip-rule="evenodd"/>
                    </svg>
                  </div>
                </button>

                <div class="ui-accordion-grid" [class.is-open]="showChildCols()" [id]="'child-mapping-' + config().id"
              [attr.inert]="showChildCols() ? null : ''" [attr.aria-hidden]="!showChildCols()">
                  <div class="ui-accordion-inner custom-scrollbar">
                    <div class="mapping-head mb-2 text-xs font-semibold text-[var(--app-text-muted)]">
                      <div class="text-center">{{ i18n.t('tableConfig.include') }}</div>
                      <div class="" [attr.data-label]="i18n.t('tableConfig.sqlColumn')">{{ i18n.t('tableConfig.csvHeader') }}</div>
                      <div class="" [attr.data-label]="i18n.t('tableConfig.sqlColumn')">{{ i18n.t('tableConfig.sqlColumn') }}</div>
                      <div class="" [attr.data-label]="i18n.t('tableConfig.valueType')">{{ i18n.t('tableConfig.valueType') }}</div>
                    </div>
                    @for (map of config().childMappings; track map.original) {
                      <div class="mapping-row">
                        <label class="mapping-include flex justify-center">
                          <input
                            type="checkbox"
                            [attr.aria-label]="i18n.t('tableConfig.includeColumn', { column: map.original })"
                        [checked]="map.include"
                            (change)="updateChildMap(map.original, { include: $any($event.target).checked })"
                            class="ui-checkbox"
                          >
                        </label>
                        <div class="mapping-source font-mono text-xs text-[var(--app-text)]" title="{{ map.original }}">
                          {{ map.original }}
                        </div>
                        <div class="" [attr.data-label]="i18n.t('tableConfig.sqlColumn')">
                          <input
                            type="text"
                            [attr.aria-label]="i18n.t('tableConfig.columnSqlName', { column: map.original })"
                        [ngModel]="map.sqlName"
                            (change)="updateChildMap(map.original, { sqlName: $any($event.target).value })"
                            class="ui-input mapping-input font-mono"
                          >
                        </div>
                        <div class="" [attr.data-label]="i18n.t('tableConfig.valueType')">
                          <select
                            [attr.aria-label]="i18n.t('tableConfig.columnType', { column: map.original })"
                        [ngModel]="map.valueType"
                            (ngModelChange)="updateChildType(map.original, $event)"
                            class="ui-select mapping-input"
                          >
                            @for (valueType of valueTypes; track valueType) {
                              <option [value]="valueType">{{ i18n.t('tableConfig.valueTypes.' + valueType) }}</option>
                            }
                          </select>
                        </div>
                      </div>
                    }
                  </div>
                </div>
              </div>
            </div>
          } @else {
            <div class="mt-5 space-y-4 border-t border-[var(--app-border)] pt-5">
              <div>
                <label [attr.for]="'external-parent-' + config().id" class="field-label">{{ i18n.t('tableConfig.parentTableDifferentFile') }}</label>
                <select
                  [id]="'external-parent-' + config().id"
                  [ngModel]="config().externalParentTableId"
                  (ngModelChange)="updateExternalParent($event)"
                  class="ui-select"
                >
                  <option [ngValue]="null">{{ i18n.t('tableConfig.noExternalParent') }}</option>
                  @for (opt of tableOptions(); track opt.id) {
                    @if (opt.id !== config().id) {
                      <option [ngValue]="opt.id">{{ opt.name }}</option>
                    }
                  }
                </select>
              </div>

              @if (externalParentTable()) {
                <div class="relationship-surface space-y-4 pl-4" animate.enter="relation-enter">
                <div class="grid grid-cols-1 gap-4 md:grid-cols-2">
                  <div>
                    <label [attr.for]="'external-target-' + config().id" class="field-label">{{ i18n.t('tableConfig.relationshipTargetMode') }}</label>
                    <select
                      [id]="'external-target-' + config().id"
                      [ngModel]="config().relationshipTargetMode"
                      (ngModelChange)="updateRelationshipTargetMode($event)"
                      class="ui-select"
                    >
                      <option value="auto-increment">{{ i18n.t('tableConfig.relationshipTargetModes.auto-increment') }}</option>
                      <option value="selected-pk">{{ i18n.t('tableConfig.relationshipTargetModes.selected-pk') }}</option>
                    </select>
                  </div>
                </div>

                <div class="ui-accordion">
                  <div class="ui-accordion-header">
                    {{ i18n.t('tableConfig.externalRelationshipMapping') }}
                  </div>
                  <div class="space-y-2 p-3">
                    @for (mapping of config().externalRelationshipSourceMappings; track mapping.parentColumn; let index = $index) {
                      <div class="grid gap-2 md:grid-cols-2">
                        <div class="rounded border border-[var(--app-border)] bg-[var(--app-surface-subtle)] px-3 py-2 text-xs text-[var(--app-text)]">
                          <div class="text-xs uppercase tracking-wide text-[var(--app-text-muted)]">{{ i18n.t('tableConfig.parentPkColumn') }}</div>
                          <div class="mt-1 font-mono">{{ mapping.parentColumn }}</div>
                        </div>
                        <div>
                          <label [attr.for]="'external-source-' + config().id + '-' + index" class="field-label">{{ i18n.t('tableConfig.childSourceColumn') }}</label>
                          <select
                            [id]="'external-source-' + config().id + '-' + index"
                            [ngModel]="mapping.childColumn"
                            (ngModelChange)="updateExternalSourceMapping(mapping.parentColumn, $event)"
                            class="ui-select"
                          >
                            <option [ngValue]="null">{{ i18n.t('tableConfig.selectForeignKey') }}</option>
                            @for (col of config().columns; track col) {
                              <option [ngValue]="col">{{ col }}</option>
                            }
                          </select>
                        </div>
                      </div>
                    }
                  </div>
                </div>

                @if (config().relationshipTargetMode === 'auto-increment') {
                  <div>
                    <label [attr.for]="'external-fk-' + config().id" class="field-label">{{ i18n.t('tableConfig.foreignKeySqlColumn') }}</label>
                    <input
                      [id]="'external-fk-' + config().id"
                      type="text"
                      [ngModel]="config().externalForeignKeyColumnName"
                      (ngModelChange)="updateExternalForeignKeyColumnName($event)"
                      class="ui-input"
                    >
                  </div>
                } @else {
                  <div class="ui-accordion">
                    <div class="ui-accordion-header">
                      {{ i18n.t('tableConfig.childForeignKeyColumns') }}
                    </div>
                    <div class="space-y-2 p-3">
                      @for (fkConfig of config().externalSelectedPkForeignKeys; track fkConfig.parentColumn; let index = $index) {
                        <div class="grid gap-2 md:grid-cols-2">
                          <div class="rounded border border-[var(--app-border)] bg-[var(--app-surface-subtle)] px-3 py-2 text-xs text-[var(--app-text)]">
                            <div class="text-xs uppercase tracking-wide text-[var(--app-text-muted)]">{{ i18n.t('tableConfig.parentPkColumn') }}</div>
                            <div class="mt-1 font-mono">{{ fkConfig.parentColumn }}</div>
                          </div>
                          <div>
                            <label [attr.for]="'external-selected-fk-' + config().id + '-' + index" class="field-label">{{ i18n.t('tableConfig.foreignKeySqlColumn') }}</label>
                            <input
                              [id]="'external-selected-fk-' + config().id + '-' + index"
                              type="text"
                              [ngModel]="fkConfig.fkColumnName"
                              (ngModelChange)="updateExternalSelectedPkForeignKey(fkConfig.parentColumn, $event)"
                              class="ui-input"
                            >
                          </div>
                        </div>
                      }
                    </div>
                  </div>
                }
                </div>
              }
            </div>
          }
        </div>
      </details>
    </div>
  `
})
export class TableConfigComponent {
  config = input.required<TableConfig>();
  tableOptions = input.required<{ id: string; name: string }[]>();
  valueTypes: ColumnValueType[] = ['string', 'int', 'decimal', 'bool'];

  remove = output<string>();

  i18n = inject(I18nService);
  store = inject(StoreService);

  showParentCols = signal(false);
  showChildCols = signal(false);

  toggleParentCols() {
    this.showParentCols.update((value) => !value);
  }

  toggleChildCols() {
    this.showChildCols.update((value) => !value);
  }

  toggleSelection(event: Event) {
    const checked = (event.target as HTMLInputElement).checked;
    this.store.updateTable(this.config().id, { selected: checked });
  }

  updateDelimiter(value: string) {
    this.store.reparseTable(this.config().id, value);
  }

  updateBoolMode(value: BooleanMode) {
    this.store.updateTable(this.config().id, { booleanMode: value });
  }

  updateSqlName(value: string) {
    this.store.updateSqlTableName(this.config().id, value);
  }

  updateAutoIncrementEnabled(event: Event) {
    this.updateAutoIncrementId({
      enabled: (event.target as HTMLInputElement).checked
    });
  }

  updateAutoIncrementColumnName(value: string) {
    this.updateAutoIncrementId({ columnName: value });
  }

  updateAutoIncrementStartAt(event: Event) {
    const rawValue = (event.target as HTMLInputElement).value;
    this.updateAutoIncrementId({ startAt: rawValue === '' ? Number.NaN : Number(rawValue) });
  }

  togglePk(column: string, checked: boolean) {
    const current = this.config().primaryKeyColumns;
    const next = checked ? [...current, column] : current.filter((entry) => entry !== column);
    this.store.updatePrimaryKeyColumns(this.config().id, next);
  }

  isPrimaryKeySelected(column: string) {
    return this.config().primaryKeyColumns.includes(column);
  }

  updateHasChild(event: Event) {
    this.store.updateTable(this.config().id, {
      hasChildInSameFile: (event.target as HTMLInputElement).checked
    });
  }

  updateChildName(value: string) {
    this.store.updateChildSqlTableName(this.config().id, value);
  }

  updateRelationshipTargetMode(value: RelationshipTargetMode) {
    this.store.updateRelationshipTargetMode(this.config().id, value);
  }

  updateSameFileForeignKeyColumnName(value: string) {
    this.store.updateSameFileForeignKeyColumnName(this.config().id, value);
  }

  updateSameFileSelectedPkForeignKey(parentColumn: string, value: string) {
    this.store.updateSameFileSelectedPkForeignKey(this.config().id, parentColumn, value);
  }

  updateExternalParent(value: string | null) {
    this.store.updateTable(this.config().id, { externalParentTableId: value });
  }

  updateExternalSourceMapping(parentColumn: string, childColumn: string | null) {
    this.store.updateExternalSourceMapping(this.config().id, parentColumn, childColumn);
  }

  updateExternalForeignKeyColumnName(value: string) {
    this.store.updateExternalForeignKeyColumnName(this.config().id, value);
  }

  updateExternalSelectedPkForeignKey(parentColumn: string, value: string) {
    this.store.updateExternalSelectedPkForeignKey(this.config().id, parentColumn, value);
  }

  updateParentMap(original: string, changes: Partial<ColumnMapping>) {
    if (changes.sqlName !== undefined && Object.keys(changes).length === 1) {
      this.store.updateParentMappingSqlName(this.config().id, original, changes.sqlName);
      return;
    }

    this.store.updateParentMapping(this.config().id, original, changes);
  }

  updateParentType(original: string, valueType: ColumnValueType) {
    this.store.updateParentMapping(this.config().id, original, { valueType });
  }

  updateChildMap(original: string, changes: Partial<ColumnMapping>) {
    if (changes.sqlName !== undefined && Object.keys(changes).length === 1) {
      this.store.updateChildMappingSqlName(this.config().id, original, changes.sqlName);
      return;
    }

    this.store.updateChildMapping(this.config().id, original, changes);
  }

  updateChildType(original: string, valueType: ColumnValueType) {
    this.store.updateChildMapping(this.config().id, original, { valueType });
  }

  externalParentTable(): TableConfig | null {
    return this.store.tables().find((table) => table.id === this.config().externalParentTableId) ?? null;
  }

  countIncluded(mappings: ColumnMapping[]) {
    return mappings.filter((mapping) => mapping.include).length;
  }

  private updateAutoIncrementId(changes: Partial<AutoIncrementIdConfig>) {
    this.store.updateAutoIncrementId(this.config().id, changes);
  }
}
