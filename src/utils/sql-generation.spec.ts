import { describe, expect, it } from 'vitest';
import { createMappingFixture, createTableFixture } from '../testing/table-fixtures';
import { generateSqlResponse } from './sql-generation';

describe('generateSqlResponse', () => {
  it('keeps generating SQL for a valid simple csv', () => {
    const table = createTableFixture({
      sqlTableName: 'clientes',
      columns: ['id', 'nome'],
      parentMappings: [
        createMappingFixture('id', { valueType: 'int' }),
        createMappingFixture('nome', { valueType: 'string' })
      ],
      data: [{ id: '1', nome: 'Ana' }]
    });

    const response = generateSqlResponse([table], 'INSERT', 'pt-BR');

    expect(response.ok).toBe(true);
    if (response.ok) {
      expect(response.sql).toContain('INSERT INTO clientes');
      expect(response.issues).toHaveLength(0);
    }
  });

  it('blocks invalid typed values with row and column context', () => {
    const table = createTableFixture({
      sqlTableName: 'pedidos',
      columns: ['id', 'valor_total_item'],
      parentMappings: [
        createMappingFixture('id', { valueType: 'int' }),
        createMappingFixture('valor_total_item', { valueType: 'decimal' })
      ],
      data: [{ id: '1', valor_total_item: 'ABC' }]
    });

    const response = generateSqlResponse([table], 'INSERT', 'pt-BR');

    expect(response.ok).toBe(false);
    expect(response.issues).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          code: 'INVALID_TYPED_VALUE',
          csvLineNumber: 2,
          columnOriginal: 'valor_total_item',
          rawValue: 'ABC'
        })
      ])
    );
  });

  it('generates SQL for valid composite keys across files', () => {
    const parent = createTableFixture({
      id: 'parent',
      sqlTableName: 'notas',
      columns: ['numero_nota', 'serie_nota', 'cliente'],
      primaryKeyColumns: ['numero_nota', 'serie_nota'],
      parentMappings: [
        createMappingFixture('numero_nota', { valueType: 'int' }),
        createMappingFixture('serie_nota', { valueType: 'int' }),
        createMappingFixture('cliente', { valueType: 'string' })
      ],
      data: [
        { numero_nota: '234241', serie_nota: '4', cliente: 'ACME' }
      ]
    });

    const child = createTableFixture({
      id: 'child',
      sqlTableName: 'notas_itens',
      columns: ['numero_nota', 'serie_nota', 'descricao'],
      parentMappings: [
        createMappingFixture('numero_nota', { valueType: 'int' }),
        createMappingFixture('serie_nota', { valueType: 'int' }),
        createMappingFixture('descricao', { valueType: 'string' })
      ],
      data: [
        { numero_nota: '234241', serie_nota: '4', descricao: 'Item A' }
      ],
      externalParentTableId: 'parent',
      relationshipTargetMode: 'selected-pk',
      externalRelationshipSourceMappings: [
        { parentColumn: 'numero_nota', childColumn: 'numero_nota' },
        { parentColumn: 'serie_nota', childColumn: 'serie_nota' }
      ],
      externalSelectedPkForeignKeys: [
        { parentColumn: 'numero_nota', fkColumnName: 'numero_nota_fk' },
        { parentColumn: 'serie_nota', fkColumnName: 'serie_nota_fk' }
      ]
    });

    const response = generateSqlResponse([parent, child], 'INSERT', 'pt-BR');

    expect(response.ok).toBe(true);
    if (response.ok) {
      expect(response.sql).toContain('INSERT INTO notas ');
      expect(response.sql).toContain('INSERT INTO notas_itens ');
      expect(response.issues).toHaveLength(0);
    }
  });

  it('blocks external relationships when the parent key cannot be resolved', () => {
    const parent = createTableFixture({
      id: 'parent',
      sqlTableName: 'notas',
      columns: ['numero_nota', 'serie_nota'],
      primaryKeyColumns: ['numero_nota', 'serie_nota'],
      parentMappings: [
        createMappingFixture('numero_nota', { valueType: 'int' }),
        createMappingFixture('serie_nota', { valueType: 'int' })
      ],
      data: [{ numero_nota: '1', serie_nota: '1' }]
    });

    const child = createTableFixture({
      id: 'child',
      sqlTableName: 'notas_itens',
      columns: ['numero_nota', 'serie_nota', 'descricao'],
      parentMappings: [
        createMappingFixture('numero_nota', { valueType: 'int' }),
        createMappingFixture('serie_nota', { valueType: 'int' }),
        createMappingFixture('descricao', { valueType: 'string' })
      ],
      data: [{ numero_nota: '234241', serie_nota: '4', descricao: 'Item perdido' }],
      externalParentTableId: 'parent',
      relationshipTargetMode: 'selected-pk',
      externalRelationshipSourceMappings: [
        { parentColumn: 'numero_nota', childColumn: 'numero_nota' },
        { parentColumn: 'serie_nota', childColumn: 'serie_nota' }
      ],
      externalSelectedPkForeignKeys: [
        { parentColumn: 'numero_nota', fkColumnName: 'numero_nota_fk' },
        { parentColumn: 'serie_nota', fkColumnName: 'serie_nota_fk' }
      ]
    });

    const response = generateSqlResponse([parent, child], 'INSERT', 'pt-BR');

    expect(response.ok).toBe(false);
    expect(response.issues).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          code: 'RELATIONSHIP_PARENT_ROW_NOT_FOUND',
          csvLineNumber: 2
        })
      ])
    );
  });

  it('emits a warning when an int column loses a leading zero', () => {
    const table = createTableFixture({
      sqlTableName: 'produtos',
      columns: ['codigo_ncm'],
      primaryKeyColumns: ['codigo_ncm'],
      parentMappings: [
        createMappingFixture('codigo_ncm', { valueType: 'int' })
      ],
      data: [{ codigo_ncm: '0123' }]
    });

    const response = generateSqlResponse([table], 'INSERT', 'pt-BR');

    expect(response.ok).toBe(true);
    expect(response.issues).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          code: 'VALUE_LOSES_LEADING_ZERO',
          columnOriginal: 'codigo_ncm',
          csvLineNumber: 2
        })
      ])
    );
  });

  it('generates CREATE TABLE IF NOT EXISTS with PostgreSQL types, inferred NOT NULL and PRIMARY KEY', () => {
    const table = createTableFixture({
      sqlTableName: 'produtos',
      columns: ['id', 'nome', 'preco', 'ativo'],
      primaryKeyColumns: ['id'],
      parentMappings: [
        createMappingFixture('id', { valueType: 'int' }),
        createMappingFixture('nome', { valueType: 'string' }),
        createMappingFixture('preco', { valueType: 'decimal' }),
        createMappingFixture('ativo', { valueType: 'bool' })
      ],
      data: [
        { id: '1', nome: 'Teclado', preco: '199.90', ativo: 'true' },
        { id: '2', nome: '', preco: '99.50', ativo: 'false' }
      ]
    });

    const response = generateSqlResponse([table], 'CREATE TABLE', 'pt-BR');

    expect(response.ok).toBe(true);
    if (response.ok) {
      expect(response.sql).toContain('CREATE TABLE IF NOT EXISTS produtos (');
      expect(response.sql).toContain('id INTEGER NOT NULL');
      expect(response.sql).toContain('nome TEXT,');
      expect(response.sql).toContain('preco NUMERIC NOT NULL');
      expect(response.sql).toContain('ativo BOOLEAN NOT NULL');
      expect(response.sql).toContain('PRIMARY KEY (id)');
    }
  });

  it('generates CREATE TABLE with autoIncrementId and FOREIGN KEY in parent-child order', () => {
    const parent = createTableFixture({
      id: 'parent',
      sqlTableName: 'departamentos',
      columns: ['nome'],
      autoIncrementId: { enabled: true, columnName: 'id_dep', startAt: 1 },
      parentMappings: [createMappingFixture('nome', { valueType: 'string' })],
      data: [{ nome: 'Engenharia' }]
    });

    const child = createTableFixture({
      id: 'child',
      sqlTableName: 'funcionarios',
      columns: ['nome'],
      parentMappings: [createMappingFixture('nome', { valueType: 'string' })],
      data: [{ nome: 'Maria' }],
      externalParentTableId: 'parent',
      relationshipTargetMode: 'auto-increment',
      externalForeignKeyColumnName: 'departamento_id'
    });

    const response = generateSqlResponse([child, parent], 'CREATE TABLE', 'pt-BR');

    expect(response.ok).toBe(true);
    if (response.ok) {
      const parentIndex = response.sql.indexOf('CREATE TABLE IF NOT EXISTS departamentos (');
      const childIndex = response.sql.indexOf('CREATE TABLE IF NOT EXISTS funcionarios (');
      expect(parentIndex).toBeGreaterThan(-1);
      expect(childIndex).toBeGreaterThan(parentIndex);
      expect(response.sql).toContain('id_dep INTEGER GENERATED BY DEFAULT AS IDENTITY NOT NULL');
      expect(response.sql).toContain('PRIMARY KEY (id_dep)');
      expect(response.sql).toContain('departamento_id INTEGER NOT NULL');
      expect(response.sql).toContain('FOREIGN KEY (departamento_id) REFERENCES departamentos(id_dep)');
    }
  });

  it('emits CREATE TABLE before INSERT when includeCreateTable is true', () => {
    const table = createTableFixture({
      sqlTableName: 'clientes',
      columns: ['id', 'nome'],
      primaryKeyColumns: ['id'],
      parentMappings: [
        createMappingFixture('id', { valueType: 'int' }),
        createMappingFixture('nome', { valueType: 'string' })
      ],
      data: [{ id: '1', nome: 'Ana' }]
    });

    const response = generateSqlResponse([table], 'INSERT', 'pt-BR', true);

    expect(response.ok).toBe(true);
    if (response.ok) {
      const createIdx = response.sql.indexOf('CREATE TABLE IF NOT EXISTS clientes (');
      const insertIdx = response.sql.indexOf('INSERT INTO clientes');
      expect(createIdx).toBeGreaterThan(-1);
      expect(insertIdx).toBeGreaterThan(createIdx);
    }
  });

  it('generates CREATE TABLE for same-file parent-child with selected-pk', () => {
    const table = createTableFixture({
      sqlTableName: 'pedidos',
      hasChildInSameFile: true,
      childSqlTableName: 'pedido_itens',
      relationshipTargetMode: 'selected-pk',
      primaryKeyColumns: ['numero'],
      columns: ['numero', 'cliente', 'produto'],
      parentMappings: [
        createMappingFixture('numero', { valueType: 'int' }),
        createMappingFixture('cliente', { valueType: 'string' })
      ],
      childMappings: [createMappingFixture('produto', { valueType: 'string' })],
      sameFileSelectedPkForeignKeys: [{ parentColumn: 'numero', fkColumnName: 'pedido_numero' }],
      data: [{ numero: '10', cliente: 'ACME', produto: 'Mouse' }]
    });

    const response = generateSqlResponse([table], 'CREATE TABLE', 'pt-BR');

    expect(response.ok).toBe(true);
    if (response.ok) {
      expect(response.sql).toContain('CREATE TABLE IF NOT EXISTS pedidos (');
      expect(response.sql).toContain('PRIMARY KEY (numero)');
      expect(response.sql).toContain('CREATE TABLE IF NOT EXISTS pedido_itens (');
      expect(response.sql).toContain('pedido_numero INTEGER NOT NULL');
      expect(response.sql).toContain('FOREIGN KEY (pedido_numero) REFERENCES pedidos(numero)');
    }
  });

  it('emits multi-table CREATE TABLE (parents before children) before INSERT when includeCreateTable is true', () => {
    const parent = createTableFixture({
      id: 'parent',
      sqlTableName: 'departamentos',
      columns: ['id', 'nome'],
      primaryKeyColumns: ['id'],
      parentMappings: [
        createMappingFixture('id', { valueType: 'int' }),
        createMappingFixture('nome', { valueType: 'string' })
      ],
      data: [{ id: '1', nome: 'TI' }]
    });

    const child = createTableFixture({
      id: 'child',
      sqlTableName: 'funcionarios',
      columns: ['id', 'dep_id', 'nome'],
      primaryKeyColumns: ['id'],
      parentMappings: [
        createMappingFixture('id', { valueType: 'int' }),
        createMappingFixture('nome', { valueType: 'string' })
      ],
      data: [{ id: '10', dep_id: '1', nome: 'Ana' }],
      externalParentTableId: 'parent',
      relationshipTargetMode: 'selected-pk',
      externalRelationshipSourceMappings: [{ parentColumn: 'id', childColumn: 'dep_id' }],
      externalSelectedPkForeignKeys: [{ parentColumn: 'id', fkColumnName: 'dep_id' }]
    });

    const response = generateSqlResponse([child, parent], 'INSERT', 'pt-BR', true);

    expect(response.ok).toBe(true);
    if (response.ok) {
      const ddlParent = response.sql.indexOf('CREATE TABLE IF NOT EXISTS departamentos (');
      const ddlChild = response.sql.indexOf('CREATE TABLE IF NOT EXISTS funcionarios (');
      const insParent = response.sql.indexOf('INSERT INTO departamentos');
      const insChild = response.sql.indexOf('INSERT INTO funcionarios');
      expect(ddlParent).toBeGreaterThan(-1);
      expect(ddlChild).toBeGreaterThan(ddlParent);
      expect(insParent).toBeGreaterThan(ddlChild);
      expect(insChild).toBeGreaterThan(insParent);
    }
  });

  it('infers NOT NULL on external selected-pk FK when child column name differs from parent column name', () => {
    const parent = createTableFixture({
      id: 'parent',
      sqlTableName: 'departamentos',
      columns: ['codigo_dep', 'nome'],
      primaryKeyColumns: ['codigo_dep'],
      parentMappings: [
        createMappingFixture('codigo_dep', { valueType: 'int' }),
        createMappingFixture('nome', { valueType: 'string' })
      ],
      data: [{ codigo_dep: '1', nome: 'TI' }]
    });

    const child = createTableFixture({
      id: 'child',
      sqlTableName: 'funcionarios',
      columns: ['id', 'dep_ref', 'nome'],
      primaryKeyColumns: ['id'],
      parentMappings: [
        createMappingFixture('id', { valueType: 'int' }),
        createMappingFixture('nome', { valueType: 'string' })
      ],
      data: [{ id: '10', dep_ref: '1', nome: 'Ana' }],
      externalParentTableId: 'parent',
      relationshipTargetMode: 'selected-pk',
      externalRelationshipSourceMappings: [{ parentColumn: 'codigo_dep', childColumn: 'dep_ref' }],
      externalSelectedPkForeignKeys: [{ parentColumn: 'codigo_dep', fkColumnName: 'departamento_id' }]
    });

    const response = generateSqlResponse([child, parent], 'CREATE TABLE', 'pt-BR');

    expect(response.ok).toBe(true);
    if (response.ok) {
      expect(response.sql).toContain('departamento_id INTEGER NOT NULL');
      expect(response.sql).toContain('FOREIGN KEY (departamento_id) REFERENCES departamentos(codigo_dep)');
    }
  });
});
