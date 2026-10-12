import '@angular/compiler';
import { Injector, signal } from '@angular/core';
import { describe, expect, it, vi } from 'vitest';
import { TableConfig } from '../models/table-config';
import { I18nService } from '../services/i18n.service';
import { PipelineStepService } from '../services/pipeline-step.service';
import { StoreService } from '../services/store.service';
import { SqlOutputComponent } from './sql-output.component';

describe('SqlOutputComponent', () => {
  function setup(sql = '', tables: Partial<TableConfig>[] = []) {
    const storeMock = {
      generatedSql: signal<string>(sql),
      tables: signal<Partial<TableConfig>[]>(tables),
      sqlOperation: signal<'INSERT' | 'UPDATE' | 'DELETE'>('INSERT'),
      lastGenerationDurationMs: signal<number | null>(42),
      isGenerating: signal(false),
      runtimeGenerationError: signal<string | null>(null),
      generationErrors: signal<string[]>([]),
      generationWarnings: signal<string[]>([]),
      generate: vi.fn(),
      setOperation: vi.fn()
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
});
