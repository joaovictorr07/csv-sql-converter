import '@angular/compiler';
import { DOCUMENT } from '@angular/common';
import { Injector } from '@angular/core';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { createMappingFixture, createTableFixture } from '../testing/table-fixtures';
import { I18nService } from './i18n.service';
import { LoadingService } from './loading.service';
import { SqlGenerationService } from './sql-generation.service';
import { StoreService } from './store.service';
import { decodeCsvFile } from '../utils/csv-text-decoder';

vi.mock('../utils/csv-text-decoder', () => ({ decodeCsvFile: vi.fn() }));

describe('StoreService.generate', () => {
  const sqlGenerationMock = {
    generate: vi.fn()
  };
  const loadingMock = {
    track: vi.fn(async (_config: unknown, task: () => Promise<unknown>) => task())
  };
  const i18nMock = {
    locale: () => 'pt-BR',
    t: (key: string) => key
  };

  beforeEach(() => {
    sqlGenerationMock.generate.mockReset();
    loadingMock.track.mockClear();
  });

  function createStore() {
    return Injector.create({
      providers: [
        StoreService,
        { provide: LoadingService, useValue: loadingMock },
        { provide: I18nService, useValue: i18nMock },
        { provide: SqlGenerationService, useValue: sqlGenerationMock },
        { provide: DOCUMENT, useValue: document }
      ]
    }).get(StoreService);
  }

  it('keeps the previous sql when generation fails in the worker response', async () => {
    const store = createStore();
    const table = createTableFixture({
      sqlTableName: 'pedidos',
      columns: ['id', 'valor_total_item'],
      parentMappings: [
        createMappingFixture('id', { valueType: 'int' }),
        createMappingFixture('valor_total_item', { valueType: 'decimal' })
      ],
      data: [{ id: '1', valor_total_item: 'ABC' }]
    });

    store.tables.set([table]);
    store.generatedSql.set('SELECT 1;');

    sqlGenerationMock.generate.mockResolvedValue({
      ok: false,
      issues: [
        {
          severity: 'error',
          phase: 'generation',
          code: 'INVALID_TYPED_VALUE',
          tableId: table.id,
          fileName: table.name,
          tableName: table.sqlTableName,
          columnOriginal: 'valor_total_item',
          columnSqlName: 'valor_total_item',
          csvLineNumber: 2,
          rawValue: 'ABC',
          params: {
            expectedType: 'decimal'
          }
        }
      ]
    });

    await store.generate();

    expect(store.generatedSql()).toBe('SELECT 1;');
    expect(store.generationReport()?.errors).toHaveLength(1);
    expect(store.generationReport()?.keptPreviousSql).toBe(true);
  });

  it('forwards includeCreateTable only when operation is INSERT', async () => {
    const store = createStore();
    const table = createTableFixture({
      primaryKeyColumns: ['id'],
      parentMappings: [createMappingFixture('id', { valueType: 'int' })],
      data: [{ id: '1' }]
    });
    store.tables.set([table]);
    sqlGenerationMock.generate.mockResolvedValue({ ok: true, sql: 'OK;', issues: [] });

    store.setOperation('INSERT');
    store.setIncludeCreateTable(true);
    await store.generate();
    expect(sqlGenerationMock.generate).toHaveBeenLastCalledWith(
      expect.objectContaining({ operation: 'INSERT', includeCreateTable: true })
    );

    store.setOperation('CREATE TABLE');
    await store.generate();
    expect(sqlGenerationMock.generate).toHaveBeenLastCalledWith(
      expect.objectContaining({ operation: 'CREATE TABLE', includeCreateTable: false })
    );
  });
});

describe('StoreService.addFiles', () => {
  function setup() {
    return Injector.create({ providers: [StoreService,
      { provide: LoadingService, useValue: {} },
      { provide: I18nService, useValue: { t: (key: string) => key } },
      { provide: SqlGenerationService, useValue: {} }
    ] }).get(StoreService);
  }

  it('waits for every file before reporting the number of imported tables', async () => {
    let completeSecond!: (value: string) => void;
    vi.mocked(decodeCsvFile).mockResolvedValueOnce('codigo,nome\n1,A');
    vi.mocked(decodeCsvFile).mockImplementationOnce(() => new Promise(resolve => { completeSecond = resolve; }));
    const store = setup();
    let finished = false;
    const pending = store.addFiles([new File([], 'a.csv'), new File([], 'b.csv')] as unknown as FileList)
      .then(count => { finished = true; return count; });
    await Promise.resolve();
    expect(store.tables()).toHaveLength(1);
    expect(finished).toBe(false);
    completeSecond('codigo,nome\n2,B');
    expect(await pending).toBe(2);
    expect(store.tables()).toHaveLength(2);
  });

  it('counts only successful reads and preserves the previous SQL after a partial failure', async () => {
    const errorLog = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    try {
      vi.mocked(decodeCsvFile).mockResolvedValueOnce('codigo,nome\n1,A').mockRejectedValueOnce(new Error('read failed'));
      const store = setup();
      store.generatedSql.set('SELECT 1;');
      const count = await store.addFiles([new File([], 'valid.csv'), new File([], 'invalid.csv')] as unknown as FileList);
      expect(count).toBe(1);
      expect(store.generatedSql()).toBe('SELECT 1;');
      expect(store.generationReport()?.source).toBe('runtime');
      expect(store.generationReport()?.keptPreviousSql).toBe(true);
    } finally { errorLog.mockRestore(); }
  });

  it('returns zero when no file can be read, allowing the UI to stay on import', async () => {
    const errorLog = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    try {
      vi.mocked(decodeCsvFile).mockRejectedValueOnce(new Error('read failed'));
      const store = setup();
      expect(await store.addFiles([new File([], 'invalid.csv')] as unknown as FileList)).toBe(0);
      expect(store.tables()).toHaveLength(0);
    } finally { errorLog.mockRestore(); }
  });
});
