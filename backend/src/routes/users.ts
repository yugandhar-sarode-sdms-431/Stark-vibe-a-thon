import type { DB } from '../db/connection.js';
import type { UserRow } from '../db/schema.js';
import { HttpError } from '../middleware/errorHandler.js';
import { userRoleSchema } from '../schemas/tables.js';
import { crudRouter } from './crudRouter.js';

export const usersRouter = (db: DB) =>
  crudRouter<UserRow>(db, {
    table: 'users',
    view: 'user_list',
    label: 'User',
    updateSchema: userRoleSchema,
    ops: ['update'],
    searchable: ['name', 'email', 'phone'],
    filterable: ['role'],
    sortable: ['name', 'email', 'role', 'created_at'],
    defaultSort: 'name:asc',
    hiddenFields: ['password_hash'],
    roles: { read: ['admin'], write: ['admin'] },
    beforeUpdate: (target, data, user) => {
      if (target.id === user.id && data.role !== target.role) throw new HttpError(409, "You can't change your own role");
    },
  });
