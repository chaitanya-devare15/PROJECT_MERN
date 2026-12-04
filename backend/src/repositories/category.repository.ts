import crypto from 'node:crypto';
import type { DatabaseSync } from 'node:sqlite';
import type { CategoryItem } from '../models/types.js';

interface CategoryRow {
  id: string;
  name: string;
  active: number;
}

export class CategoryRepository {
  constructor(private readonly db: DatabaseSync) {}

  findAll(includeInactive = false): CategoryItem[] {
    const sql = includeInactive
      ? 'SELECT id, name, active FROM categories ORDER BY rowid ASC'
      : 'SELECT id, name, active FROM categories WHERE active = 1 ORDER BY rowid ASC';
    const rows = this.db.prepare(sql).all() as unknown as CategoryRow[];
    return rows.map((r) => ({ id: r.id, name: r.name, active: r.active === 1 }));
  }

  findById(id: string): CategoryItem | null {
    const row = this.db
      .prepare('SELECT id, name, active FROM categories WHERE id = ?')
      .get(id) as CategoryRow | undefined;
    return row ? { id: row.id, name: row.name, active: row.active === 1 } : null;
  }

  findByName(name: string): CategoryItem | null {
    const row = this.db
      .prepare('SELECT id, name, active FROM categories WHERE LOWER(name) = LOWER(?)')
      .get(name.trim()) as CategoryRow | undefined;
    return row ? { id: row.id, name: row.name, active: row.active === 1 } : null;
  }

  create(name: string): CategoryItem {
    const id = `cat-${Date.now()}-${crypto.randomUUID().slice(0, 4)}`;
    const now = new Date().toISOString();
    this.db
      .prepare('INSERT INTO categories (id, name, active, created_at) VALUES (?, ?, 1, ?)')
      .run(id, name.trim(), now);
    return { id, name: name.trim(), active: true };
  }

  setActive(id: string, active: boolean): CategoryItem | null {
    this.db
      .prepare('UPDATE categories SET active = ? WHERE id = ?')
      .run(active ? 1 : 0, id);
    return this.findById(id);
  }
}
