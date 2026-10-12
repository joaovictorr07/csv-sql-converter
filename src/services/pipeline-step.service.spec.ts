import '@angular/compiler';
import { Injector, signal } from '@angular/core';
import { describe, expect, it } from 'vitest';
import { TableConfig } from '../models/table-config';
import { PipelineStepService } from './pipeline-step.service';
import { StoreService } from './store.service';

describe('PipelineStepService', () => {
  function setup(initialTables: TableConfig[] = [], initialSql = '') {
    const storeMock = {
      tables: signal<TableConfig[]>(initialTables),
      generatedSql: signal<string>(initialSql)
    };

    const injector = Injector.create({
      providers: [
        PipelineStepService,
        { provide: StoreService, useValue: storeMock }
      ]
    });

    const service = injector.get(PipelineStepService);
    return { service, storeMock };
  }

  it('starts at step 1', () => {
    const { service } = setup();
    expect(service.currentStep()).toBe(1);
  });

  it('does not advance to step 2 if there are no tables', () => {
    const { service } = setup();
    service.goToStep(2);
    expect(service.currentStep()).toBe(1);

    service.next();
    expect(service.currentStep()).toBe(1);
  });

  it('advances to step 2 when tables are present', () => {
    const fakeTable = { id: 't1', name: 'users' } as TableConfig;
    const { service } = setup([fakeTable]);

    service.goToStep(2);
    expect(service.currentStep()).toBe(2);

    service.previous();
    expect(service.currentStep()).toBe(1);

    service.next();
    expect(service.currentStep()).toBe(2);
  });

  it('advances to step 3 when tables or SQL exist', () => {
    const fakeTable = { id: 't1', name: 'users' } as TableConfig;
    const { service } = setup([fakeTable]);

    service.goToStep(3);
    expect(service.currentStep()).toBe(3);

    service.previous();
    expect(service.currentStep()).toBe(2);
  });
});
