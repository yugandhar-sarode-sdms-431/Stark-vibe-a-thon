import crypto from 'node:crypto';
import { Router } from 'express';
import { z } from 'zod';
import type { DB } from '../db/connection.js';
import type { Role } from '../db/schema.js';
import type { AuthUser } from '../middleware/auth.js';
import { HttpError } from '../middleware/errorHandler.js';
import { requireRole } from '../middleware/requireRole.js';

type Op = 'create' | 'update' | 'delete';
type Scope = { where: string; params: unknown[] } | null;

export interface CrudOptions<T extends { id: string }> {
  table: string;
  view?: string;
  label?: string;
  schema?: z.ZodObject;
  updateSchema?: z.ZodObject;
  searchable: string[];
  filterable: string[];
  sortable: string[];
  sortExpr?: Record<string, string>;
  defaultSort: string;
  hiddenFields?: string[];
  roles: { read: Role[]; write: Role[] };
  ops?: Op[];
  scope?: (user: AuthUser) => Scope;
  beforeUpdate?: (existing: T, data: Record<string, unknown>, user: AuthUser) => void;
  beforeDelete?: (existing: T, user: AuthUser) => void;
}

const listQuery = z.object({
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(10),
  q: z.string().trim().max(100).optional(),
  sort: z.string().max(60).optional(),
});

const escapeLike = (value: string) => value.replace(/[\\%_]/g, (c) => `\\${c}`);
const toSql = (value: unknown) => (typeof value === 'boolean' ? Number(value) : value);
const definedEntries = (data: Record<string, unknown>) => Object.entries(data).filter(([, v]) => v !== undefined);

export function crudRouter<T extends { id: string }>(db: DB, o: CrudOptions<T>): Router {
  const router = Router();
  const source = o.view ?? o.table;
  const label = o.label ?? 'Record';
  const updateSchema = o.updateSchema ?? o.schema?.partial();
  const ops = o.ops ?? (o.schema ? ['create', 'update', 'delete'] : []);
  const [defaultField, defaultDir] = o.defaultSort.split(':');

  const strip = (row: T) => {
    const copy: Record<string, unknown> = { ...row };
    for (const field of o.hiddenFields ?? []) delete copy[field];
    return copy;
  };
  const getById = (id: string, scope: Scope = null) =>
    db.prepare(`SELECT * FROM ${source} WHERE id = ?${scope ? ` AND ${scope.where}` : ''}`).get(id, ...(scope?.params ?? [])) as T | undefined;
  const mustGet = (id: string, scope: Scope = null) => {
    const row = getById(id, scope);
    if (!row) throw new HttpError(404, `${label} not found`);
    return row;
  };

  router.get('/', requireRole(...o.roles.read), (req, res) => {
    const q = listQuery.parse(req.query);
    const where: string[] = [];
    const params: unknown[] = [];
    const scope = o.scope?.(req.user!) ?? null;
    if (scope) {
      where.push(scope.where);
      params.push(...scope.params);
    }
    if (q.q && o.searchable.length) {
      where.push(`(${o.searchable.map((c) => `${c} LIKE ? ESCAPE '\\'`).join(' OR ')})`);
      params.push(...o.searchable.map(() => `%${escapeLike(q.q!)}%`));
    }
    for (const field of o.filterable) {
      const value = req.query[field];
      if (typeof value === 'string' && value !== '') {
        where.push(`${field} = ?`);
        params.push(value);
      }
    }
    const [field, dir] = (q.sort ?? '').split(':');
    const valid = o.sortable.includes(field);
    const key = valid ? field : defaultField;
    const direction = (valid ? dir : defaultDir) === 'desc' ? 'DESC' : 'ASC';
    const orderBy = (o.sortExpr?.[key] ?? key)
      .split(',')
      .map((part) => `${part.trim()} ${direction}`)
      .join(', ');
    const whereSql = where.length ? `WHERE ${where.join(' AND ')}` : '';
    const { total } = db.prepare(`SELECT COUNT(*) AS total FROM ${source} ${whereSql}`).get(...params) as { total: number };
    const rows = db
      .prepare(`SELECT * FROM ${source} ${whereSql} ORDER BY ${orderBy}, id LIMIT ? OFFSET ?`)
      .all(...params, q.pageSize, (q.page - 1) * q.pageSize) as T[];
    res.json({ data: rows.map(strip), total, page: q.page, pageSize: q.pageSize });
  });

  router.get('/:id', requireRole(...o.roles.read), (req, res) => {
    res.json(strip(mustGet(req.params.id, o.scope?.(req.user!) ?? null)));
  });

  if (ops.includes('create') && o.schema) {
    const schema = o.schema;
    router.post('/', requireRole(...o.roles.write), (req, res) => {
      const entries = definedEntries(schema.parse(req.body ?? {}));
      const id = crypto.randomUUID();
      const ts = new Date().toISOString();
      const columns = ['id', ...entries.map(([k]) => k), 'created_at', 'updated_at'];
      db.prepare(`INSERT INTO ${o.table} (${columns.join(', ')}) VALUES (${columns.map(() => '?').join(', ')})`).run(
        id,
        ...entries.map(([, v]) => toSql(v)),
        ts,
        ts,
      );
      res.status(201).json(strip(mustGet(id)));
    });
  }

  if (ops.includes('update') && updateSchema) {
    router.patch('/:id', requireRole(...o.roles.write), (req, res) => {
      const existing = mustGet(req.params.id);
      const data = updateSchema.parse(req.body ?? {});
      const entries = definedEntries(data);
      if (!entries.length) throw new HttpError(400, 'Nothing to update');
      o.beforeUpdate?.(existing, data, req.user!);
      db.prepare(`UPDATE ${o.table} SET ${entries.map(([k]) => `${k} = ?`).join(', ')}, updated_at = ? WHERE id = ?`).run(
        ...entries.map(([, v]) => toSql(v)),
        new Date().toISOString(),
        existing.id,
      );
      res.json(strip(mustGet(existing.id)));
    });
  }

  if (ops.includes('delete')) {
    router.delete('/:id', requireRole(...o.roles.write), (req, res) => {
      const existing = mustGet(req.params.id);
      o.beforeDelete?.(existing, req.user!);
      db.prepare(`DELETE FROM ${o.table} WHERE id = ?`).run(existing.id);
      res.status(204).end();
    });
  }

  return router;
}
