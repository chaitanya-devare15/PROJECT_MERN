import crypto from 'node:crypto';
import type { DbModels } from '../models/mongoose.js';
import type { CategoryItem } from '../models/types.js';

function escapeRegex(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

export class CategoryRepository {
  constructor(private readonly models: DbModels) {}

  async findAll(includeInactive = false): Promise<CategoryItem[]> {
    const filter = includeInactive ? {} : { active: true };
    const docs = await this.models.Category.find(filter).sort({ createdAt: 1 }).lean();
    return docs.map((d) => ({ id: d._id, name: d.name, active: d.active }));
  }

  async findById(id: string): Promise<CategoryItem | null> {
    const doc = await this.models.Category.findById(id).lean();
    return doc ? { id: doc._id, name: doc.name, active: doc.active } : null;
  }

  async findByName(name: string): Promise<CategoryItem | null> {
    const doc = await this.models.Category.findOne({
      name: new RegExp(`^${escapeRegex(name.trim())}$`, 'i'),
    }).lean();
    return doc ? { id: doc._id, name: doc.name, active: doc.active } : null;
  }

  async create(name: string): Promise<CategoryItem> {
    const id = `cat-${Date.now()}-${crypto.randomUUID().slice(0, 4)}`;
    const doc = await this.models.Category.create({
      _id: id,
      name: name.trim(),
      active: true,
      createdAt: new Date().toISOString(),
    });
    return { id: doc._id, name: doc.name, active: doc.active };
  }

  async setActive(id: string, active: boolean): Promise<CategoryItem | null> {
    const doc = await this.models.Category.findByIdAndUpdate(
      id,
      { $set: { active } },
      { returnDocument: 'after' }
    ).lean();
    return doc ? { id: doc._id, name: doc.name, active: doc.active } : null;
  }
}
