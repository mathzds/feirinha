import { type Collection, type Db, MongoServerError, ObjectId } from 'mongodb';
import { SlugTakenError } from './products.errors.ts';
import type { ProductsRepository } from './products.repository.ts';
import type { Product, ProductInput } from './products.types.ts';

export const PRODUCTS_COLLECTION = 'products';

type ProductDocument = ProductInput & {
  _id: ObjectId;
  createdAt: Date;
  updatedAt: Date;
};

const DUPLICATE_KEY = 11000;

export function productsCollection(db: Db): Collection<ProductDocument> {
  return db.collection<ProductDocument>(PRODUCTS_COLLECTION);
}

export function createMongoProductsRepository(db: Db): ProductsRepository {
  const products = productsCollection(db);

  return {
    async list({ category, cursor, limit }) {
      // Paginação por cursor (keyset) em vez de skip: o custo não cresce com a página.
      const docs = await products
        .find({
          active: true,
          ...(category ? { category } : {}),
          ...(cursor ? { _id: { $gt: new ObjectId(cursor) } } : {}),
        })
        .sort({ _id: 1 })
        .limit(limit + 1)
        .toArray();

      const hasMore = docs.length > limit;
      const page = hasMore ? docs.slice(0, limit) : docs;
      return {
        items: page.map(toProduct),
        nextCursor: hasMore ? (page.at(-1)?._id.toHexString() ?? null) : null,
      };
    },

    async findBySlug(slug) {
      const doc = await products.findOne({ slug, active: true });
      return doc ? toProduct(doc) : null;
    },

    async findByIds(ids) {
      const objectIds = ids.filter((id) => ObjectId.isValid(id) && id.length === 24);
      if (objectIds.length === 0) return [];
      const docs = await products
        .find({ _id: { $in: objectIds.map((id) => new ObjectId(id)) }, active: true })
        .toArray();
      return docs.map(toProduct);
    },

    async create(input) {
      const now = new Date();
      const doc: ProductDocument = {
        ...input,
        _id: new ObjectId(),
        createdAt: now,
        updatedAt: now,
      };
      try {
        await products.insertOne(doc);
      } catch (err) {
        throw mapDuplicateSlug(err, input.slug);
      }
      return toProduct(doc);
    },

    async replace(id, input) {
      const updatedAt = new Date();
      try {
        const before = await products.findOneAndUpdate(
          { _id: new ObjectId(id) },
          { $set: { ...input, updatedAt } },
          { returnDocument: 'before' },
        );
        if (!before) return null;
        return {
          previous: toProduct(before),
          current: toProduct({ ...before, ...input, updatedAt }),
        };
      } catch (err) {
        throw mapDuplicateSlug(err, input.slug);
      }
    },

    async *iterateActive() {
      for await (const doc of products.find({ active: true }).sort({ _id: 1 })) {
        yield toProduct(doc);
      }
    },

    async insertIfMissing(input) {
      const now = new Date();
      await products.updateOne(
        { slug: input.slug },
        { $setOnInsert: { ...input, createdAt: now, updatedAt: now } },
        { upsert: true },
      );
    },
  };
}

function mapDuplicateSlug(err: unknown, slug: string): unknown {
  return err instanceof MongoServerError && err.code === DUPLICATE_KEY
    ? new SlugTakenError(slug)
    : err;
}

function toProduct({ _id, ...rest }: ProductDocument): Product {
  return { ...rest, id: _id.toHexString() };
}
