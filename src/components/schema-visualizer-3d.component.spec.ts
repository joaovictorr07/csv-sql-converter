import '@angular/compiler';
import { createComponent, provideZonelessChangeDetection, signal } from '@angular/core';
import { createApplication } from '@angular/platform-browser';
import { describe, expect, it, vi } from 'vitest';
import { TableConfig } from '../models/table-config';
import { I18nService } from '../services/i18n.service';
import { SchemaScene3dService } from '../services/schema-scene3d.service';
import { StoreService } from '../services/store.service';
import { ThemeService } from '../services/theme.service';
import { createMappingFixture, createTableFixture } from '../testing/table-fixtures';
import { SchemaVisualizer3dComponent } from './schema-visualizer-3d.component';

describe('SchemaVisualizer3dComponent', () => {
  it('renders schema nodes and shows graceful fallback when WebGL is unavailable', async () => {
    const parent = createTableFixture({
      id: 'parent',
      sqlTableName: 'departamentos',
      parentMappings: [createMappingFixture('nome')]
    });
    const child = createTableFixture({
      id: 'child',
      sqlTableName: 'funcionarios',
      parentMappings: [createMappingFixture('nome')],
      externalParentTableId: 'parent'
    });

    const tablesSignal = signal<TableConfig[]>([parent, child]);
    const sceneMock = {
      mountScene: vi.fn().mockResolvedValue(null)
    };

    const app = await createApplication({
      providers: [
        provideZonelessChangeDetection(),
        { provide: StoreService, useValue: { tables: tablesSignal } },
        { provide: ThemeService, useValue: { theme: signal<'light' | 'dark'>('light') } },
        { provide: I18nService, useValue: { t: (key: string) => key } },
        { provide: SchemaScene3dService, useValue: sceneMock }
      ]
    });

    const host = document.createElement('div');
    document.body.appendChild(host);
    const compRef = createComponent(SchemaVisualizer3dComponent, {
      environmentInjector: app.injector,
      hostElement: host
    });
    app.attachView(compRef.hostView);
    app.tick();
    await new Promise((r) => setTimeout(r, 20));
    await app.whenStable();

    expect(sceneMock.mountScene).toHaveBeenCalledOnce();
    expect(host.textContent).toContain('departamentos');
    expect(host.textContent).toContain('funcionarios');
    expect(host.textContent).toContain('schema3d.webglUnavailable');

    app.detachView(compRef.hostView);
    compRef.destroy();
    host.remove();
    app.destroy();
  });

  it('disposes the mounted 3D scene handle when destroyed', async () => {
    const dispose = vi.fn();
    const updateGraph = vi.fn();
    const setTheme = vi.fn();
    const sceneMock = {
      mountScene: vi.fn().mockResolvedValue({ updateGraph, setTheme, dispose })
    };

    const app = await createApplication({
      providers: [
        provideZonelessChangeDetection(),
        { provide: StoreService, useValue: { tables: signal<TableConfig[]>([]) } },
        { provide: ThemeService, useValue: { theme: signal<'light' | 'dark'>('dark') } },
        { provide: I18nService, useValue: { t: (key: string) => key } },
        { provide: SchemaScene3dService, useValue: sceneMock }
      ]
    });

    const host = document.createElement('div');
    document.body.appendChild(host);
    const compRef = createComponent(SchemaVisualizer3dComponent, {
      environmentInjector: app.injector,
      hostElement: host
    });
    app.attachView(compRef.hostView);
    app.tick();
    await new Promise((r) => setTimeout(r, 20));
    await app.whenStable();

    expect(sceneMock.mountScene).toHaveBeenCalledOnce();

    app.detachView(compRef.hostView);
    compRef.destroy();
    host.remove();
    expect(dispose).toHaveBeenCalledOnce();
    app.destroy();
  });
});
