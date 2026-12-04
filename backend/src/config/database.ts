import mongoose, { type Connection } from 'mongoose';
import { createDbModels, type DbModels } from '../models/mongoose.js';

export interface DbContext {
  connection: Connection;
  models: DbModels;
}

export async function createDatabase(mongoUri: string): Promise<DbContext> {
  const connection = await mongoose
    .createConnection(mongoUri, {
      serverSelectionTimeoutMS: 8000,
    })
    .asPromise();

  const models = createDbModels(connection);
  await Promise.all(Object.values(models).map((m) => m.createIndexes()));
  return { connection, models };
}
