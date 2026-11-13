import { describe, expect, it, vi } from 'vitest';
import { createMappingFixture, createTableFixture } from '../testing/table-fixtures';
import { buildSchemaGraph, SchemaScene3dService, ThreeModule } from './schema-scene3d.service';

describe('buildSchemaGraph', () => {
  it('creates nodes for selected tables and edges for same-file and external relationships', () => {
    const parent = createTableFixture({
      id: 'parent',
      sqlTableName: 'departamentos',
      parentMappings: [createMappingFixture('nome')],
      selected: true
    });
    const child = createTableFixture({
      id: 'child',
      sqlTableName: 'funcionarios',
      parentMappings: [createMappingFixture('nome')],
      externalParentTableId: 'parent',
      selected: true
    });
    const sameFile = createTableFixture({
      id: 'pedidos',
      sqlTableName: 'pedidos',
      hasChildInSameFile: true,
      childSqlTableName: 'pedido_itens',
      parentMappings: [createMappingFixture('numero')],
      childMappings: [createMappingFixture('produto')],
      selected: true
    });
    const unselected = createTableFixture({
      id: 'ignored',
      sqlTableName: 'ignorada',
      selected: false
    });

    const graph = buildSchemaGraph([parent, child, sameFile, unselected]);

    expect(graph.nodes.map((n) => n.label)).toEqual([
      'departamentos',
      'funcionarios',
      'pedidos',
      'pedido_itens'
    ]);
    expect(graph.edges).toEqual([
      { fromId: 'parent', toId: 'child', kind: 'external' },
      { fromId: 'pedidos', toId: 'pedidos__child', kind: 'same-file' }
    ]);
  });
});

describe('SchemaScene3dService', () => {
  it('returns null gracefully when WebGL is unavailable (e.g. jsdom)', async () => {
    const service = new SchemaScene3dService();
    const container = document.createElement('div');
    const loader = vi.fn();

    const handle = await service.mountScene(container, { nodes: [], edges: [] }, { loader });

    expect(handle).toBeNull();
    expect(loader).not.toHaveBeenCalled();
  });

  it('mounts lazy Three.js scene when WebGL is supported and disposes cleanly', async () => {
    const service = new SchemaScene3dService();
    vi.spyOn(service, 'isWebglSupported').mockReturnValue(true);
    vi.spyOn(service, 'prefersReducedMotion').mockReturnValue(true);

    const disposeGeo = vi.fn();
    const disposeMat = vi.fn();
    const disposeRenderer = vi.fn();
    const render = vi.fn();
    const canvas = document.createElement('canvas');

    const fakeThree = {
      Scene: class {
        children: unknown[] = [];
        add(...objs: unknown[]) {
          this.children.push(...objs);
        }
      },
      PerspectiveCamera: class {
        aspect = 1;
        position = { set: vi.fn() };
        lookAt = vi.fn();
        updateProjectionMatrix = vi.fn();
      },
      WebGLRenderer: class {
        domElement = canvas;
        setSize = vi.fn();
        setPixelRatio = vi.fn();
        render = render;
        dispose = disposeRenderer;
      },
      AmbientLight: class {},
      DirectionalLight: class {
        position = { set: vi.fn() };
      },
      Group: class {
        children: unknown[] = [];
        rotation = { y: 0 };
        add(obj: unknown) {
          this.children.push(obj);
        }
        remove(obj: unknown) {
          this.children = this.children.filter((c) => c !== obj);
        }
      },
      BoxGeometry: class {
        dispose = disposeGeo;
      },
      MeshStandardMaterial: class {
        dispose = disposeMat;
      },
      Mesh: class {
        position = { set: vi.fn() };
      },
      Vector3: class {
        constructor(public x: number, public y: number, public z: number) {}
      },
      BufferGeometry: class {
        dispose = disposeGeo;
        setFromPoints() {
          return this;
        }
      },
      LineBasicMaterial: class {
        dispose = disposeMat;
      },
      Line: class {}
    } as unknown as ThreeModule;

    const container = document.createElement('div');
    const loader = vi.fn().mockResolvedValue(fakeThree);
    const graph = buildSchemaGraph([
      createTableFixture({ id: 't1', sqlTableName: 'clientes', parentMappings: [createMappingFixture('id')] })
    ]);

    const handle = await service.mountScene(container, graph, { loader });

    expect(loader).toHaveBeenCalledOnce();
    expect(handle).not.toBeNull();
    expect(container.contains(canvas)).toBe(true);
    expect(render).toHaveBeenCalled();

    handle!.dispose();
    expect(disposeGeo).toHaveBeenCalled();
    expect(disposeMat).toHaveBeenCalled();
    expect(disposeRenderer).toHaveBeenCalled();
    expect(container.contains(canvas)).toBe(false);
  });

  it('respects prefers-reduced-motion via matchMedia and only schedules animation when motion is allowed', async () => {
    const service = new SchemaScene3dService();
    vi.spyOn(service, 'isWebglSupported').mockReturnValue(true);

    const originalMatchMedia = window.matchMedia;
    const rafSpy = vi.spyOn(globalThis, 'requestAnimationFrame').mockImplementation(() => 42);
    const cafSpy = vi.spyOn(globalThis, 'cancelAnimationFrame').mockImplementation(() => undefined);

    const minimalThree = {
      Scene: class { add() {} },
      PerspectiveCamera: class { aspect = 1; position = { set: vi.fn() }; lookAt = vi.fn(); updateProjectionMatrix = vi.fn(); },
      WebGLRenderer: class { domElement = document.createElement('canvas'); setSize = vi.fn(); setPixelRatio = vi.fn(); render = vi.fn(); dispose = vi.fn(); },
      AmbientLight: class {},
      DirectionalLight: class { position = { set: vi.fn() }; },
      Group: class { children: unknown[] = []; rotation = { y: 0 }; add() {} remove() {} }
    } as unknown as ThreeModule;

    try {
      window.matchMedia = vi.fn().mockReturnValue({ matches: true }) as unknown as typeof window.matchMedia;
      const reducedHandle = await service.mountScene(document.createElement('div'), { nodes: [], edges: [] }, { loader: async () => minimalThree });
      expect(service.prefersReducedMotion()).toBe(true);
      expect(rafSpy).not.toHaveBeenCalled();
      reducedHandle?.dispose();

      window.matchMedia = vi.fn().mockReturnValue({ matches: false }) as unknown as typeof window.matchMedia;
      const activeHandle = await service.mountScene(document.createElement('div'), { nodes: [], edges: [] }, { loader: async () => minimalThree });
      expect(service.prefersReducedMotion()).toBe(false);
      expect(rafSpy).toHaveBeenCalledOnce();
      activeHandle?.dispose();
      expect(cafSpy).toHaveBeenCalledWith(42);
    } finally {
      window.matchMedia = originalMatchMedia;
      rafSpy.mockRestore();
      cafSpy.mockRestore();
    }
  });
});
