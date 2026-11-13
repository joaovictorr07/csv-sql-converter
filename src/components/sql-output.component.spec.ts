import '@angular/compiler';
import { createComponent, Injector, provideZonelessChangeDetection, signal } from '@angular/core';
import { createApplication } from '@angular/platform-browser';
import { describe, expect, it, vi } from 'vitest';
import { TableConfig } from '../models/table-config';
import { SqlOperation } from '../types/sql-operation';
import { I18nService } from '../services/i18n.service';
import { PipelineStepService } from '../services/pipeline-step.service';
import { StoreService } from '../services/store.service';
import { SqlOutputComponent } from './sql-output.component';

describe('SqlOutputComponent', () => {
  function setup(sql = '', tables: Partial<TableConfig>[] = []) {
    const storeMock = {
      generatedSql: signal<string>(sql),
      tables: signal<Partial<TableConfig>[]>(tables),
      sqlOperation: signal<SqlOperation>('INSERT'),
      includeCreateTable: signal(false),
      lastGenerationDurationMs: signal<number | null>(42),
      isGenerating: signal(false),
      runtimeGenerationError: signal<string | null>(null),
      generationErrors: signal<string[]>([]),
      generationWarnings: signal<string[]>([]),
      generationReport: signal(null),
      generate: vi.fn(),
      setOperation: vi.fn(),
      setIncludeCreateTable: vi.fn()
    };

    const pipelineMock = {
      goToStep: vi.fn()
    };

    const i18nMock = {
      t: (key: string, params?: Record<string, unknown>) => {
        if (params && 'count' in params) return `${key}:${params['count']}`;
        return key;
      }
    };

    const injector = Injector.create({
      providers: [
        SqlOutputComponent,
        { provide: StoreService, useValue: storeMock },
        { provide: PipelineStepService, useValue: pipelineMock },
        { provide: I18nService, useValue: i18nMock }
      ]
    });

    const component = injector.get(SqlOutputComponent);
    return { component, storeMock, pipelineMock };
  }

  it('formats sql file name based on first selected table', () => {
    const { component } = setup('INSERT INTO foo VALUES (1);', [
      { id: '1', selected: true, sqlTableName: 'tb_pedidos' }
    ]);

    expect(component.downloadFileName()).toBe('tb_pedidos.sql');
  });

  it('formats default file name when no table is selected', () => {
    const { component } = setup('INSERT INTO foo VALUES (1);', []);
    expect(component.downloadFileName()).toBe('output.sql');
  });

  it('formats SQL size appropriately', () => {
    const { component } = setup('INSERT INTO foo VALUES (1);', []);
    expect(component.sqlSizeBytes()).toBeGreaterThan(0);
    expect(component.sqlSizeFormatted()).toContain('B');
  });

  it('triggers copyToClipboard and sets copied signal', async () => {
    const writeTextMock = vi.fn().mockResolvedValue(undefined);
    Object.assign(navigator, {
      clipboard: { writeText: writeTextMock }
    });

    const { component } = setup('SELECT 1;', []);
    await component.copyToClipboard();

    expect(writeTextMock).toHaveBeenCalledWith('SELECT 1;');
    expect(component.copied()).toBe(true);
  });

  it('reports clipboard rejection without claiming success', async () => {
    Object.assign(navigator, { clipboard: { writeText: vi.fn().mockRejectedValue(new Error('denied')) } });
    const { component } = setup('SELECT 1;');
    await component.copyToClipboard();
    expect(component.copyError()).toBe(true);
    expect(component.copied()).toBe(false);
  });

  it('does not copy while SQL generation is running', async () => {
    const writeText = vi.fn();
    Object.assign(navigator, { clipboard: { writeText } });
    const { component, storeMock } = setup('SELECT 1;');
    storeMock.isGenerating.set(true);
    await component.copyToClipboard();
    expect(writeText).not.toHaveBeenCalled();
  });

  it('forwards generation to the shell without calling the store directly', () => {
    const { component, storeMock } = setup('SELECT 1;');
    const requested = vi.fn();
    component.generateRequested.subscribe(requested);
    component.onGenerate();
    expect(requested).toHaveBeenCalledOnce();
    expect(storeMock.generate).not.toHaveBeenCalled();
  });

  it('renders CREATE TABLE operation, toggles includeCreateTable only on INSERT, and hides PK note for CREATE TABLE', async () => {
    const storeMock = {
      generatedSql: signal<string>(''),
      tables: signal<Partial<TableConfig>[]>([]),
      sqlOperation: signal<SqlOperation>('INSERT'),
      includeCreateTable: signal(false),
      lastGenerationDurationMs: signal<number | null>(null),
      isGenerating: signal(false),
      runtimeGenerationError: signal<string | null>(null),
      generationErrors: signal<string[]>([]),
      generationWarnings: signal<string[]>([]),
      generationReport: signal(null),
      generate: vi.fn(),
      setOperation: vi.fn((op: SqlOperation) => storeMock.sqlOperation.set(op)),
      setIncludeCreateTable: vi.fn((val: boolean) => storeMock.includeCreateTable.set(val))
    };
    const app = await createApplication({
      providers: [
        provideZonelessChangeDetection(),
        { provide: StoreService, useValue: storeMock },
        { provide: PipelineStepService, useValue: { goToStep: vi.fn() } },
        { provide: I18nService, useValue: { t: (key: string) => key } }
      ]
    });
    const host = document.createElement('div');
    const compRef = createComponent(SqlOutputComponent, { environmentInjector: app.injector, hostElement: host });
    app.attachView(compRef.hostView);
    await app.whenStable();

    const buttons = Array.from(host.querySelectorAll('.ui-segmented-button')).map((b) => b.textContent?.trim());
    expect(buttons).toEqual(['INSERT', 'UPDATE', 'DELETE', 'CREATE TABLE']);
    expect(host.querySelector('input[type="checkbox"]')).not.toBeNull();
    expect(host.textContent).not.toContain('generation.primaryKeyNote');

    storeMock.setOperation('CREATE TABLE');
    await app.whenStable();
    expect(host.querySelector('input[type="checkbox"]')).toBeNull();
    expect(host.textContent).not.toContain('generation.primaryKeyNote');

    storeMock.setOperation('UPDATE');
    await app.whenStable();
    expect(host.querySelector('input[type="checkbox"]')).toBeNull();
    expect(host.textContent).toContain('generation.primaryKeyNote');

    app.detachView(compRef.hostView);
    compRef.destroy();
    app.destroy();
  });
});
