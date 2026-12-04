import { AppDataSource } from "@api/config/data-source.js";
import { Collection } from "@api/modules/product/Collection.js";
import { PriceHistory } from "@api/modules/product/PriceHistory.js";
import { Product } from "@api/modules/product/Product.js";
import { StoreRecord } from "@api/modules/product/StoreRecord.js";

import { StoreName, StoreRecordOrigin } from "@api/types/Enums.js";
import { ParsedProduct } from "@api/types/ProductTypes.js";
import { ParseResult } from "@api/types/ProductTypes.js";
import { StoreRecordWithLowestPrice } from "@api/types/ProductTypes.js";
import { In, IsNull } from "typeorm";
import { ValidationError } from "@api/errors/AppError.js";

interface CreateStoreRecordOptions {
  productId: number;
  productStoreName: string;
  storeName: StoreName;
  productLink: string;
  price?: number;
  inStock: boolean;
  image?: string;
}

export class ProductRepository {
  private storeRecordRepo = AppDataSource.getRepository(StoreRecord);
  private collectionRepo = AppDataSource.getRepository(Collection);
  private priceHistoryRepo = AppDataSource.getRepository(PriceHistory);
  private productRepo = AppDataSource.getRepository(Product);

  async findStoreRecordByLink(link: string): Promise<StoreRecord | null> {
    const foundStoreRecord = await this.storeRecordRepo.findOne({
      where: { link: link, origin: StoreRecordOrigin.Parser },
      relations: { product: true },
    });
    return foundStoreRecord;
  }

  async findStoreRecordByVariantIds(
    storeName: StoreName,
    variantIds: string[],
  ): Promise<StoreRecord | null> {
    const foundStoreRecord = await this.storeRecordRepo.findOne({
      where: {
        storeName,
        variantId: In(variantIds),
        origin: StoreRecordOrigin.Parser,
      },
      relations: { product: true },
    });
    return foundStoreRecord;
  }

  async findCollectionByUserProductId(
    userId: number,
    productId: number,
  ): Promise<Collection | null> {
    const foundCollection = await this.collectionRepo.findOneBy({
      user: { id: userId },
      product: { id: productId },
    });
    return foundCollection;
  }

  async updateCollectionNotificationSettings(
    userId: number,
    productId: number,
    settings: Partial<Pick<Collection, 'notifyOnPriceDrop' | 'notifyBackInStock'>>,
  ): Promise<void> {
    await this.collectionRepo.update(
      { user: { id: userId }, product: { id: productId } },
      settings,
    );
  }

  async findStoreRecordById(recordId: number): Promise<StoreRecord | null> {
    return await this.storeRecordRepo.findOne({
      where: { id: recordId },
      relations: { product: true },
    });
  }

  async findStoreRecordByProductAndStore(
    productId: number,
    storeName: StoreName,
  ): Promise<StoreRecord | null> {
    return await this.storeRecordRepo.findOne({
      where: {
        product: { id: productId },
        storeName,
        origin: StoreRecordOrigin.Parser,
      },
    });
  }

  async saveUserEditedRecord(
    userId: number,
    productId: number,
    parsedProduct: ParsedProduct,
    replacesRecordId: number | null,
  ): Promise<void> {
    const product = await this.productRepo.findOneBy({ id: productId });
    if (!product) return;

    const newStoreRecord = StoreRecord.fromParsedProduct(parsedProduct);
    const newPriceHistory = PriceHistory.fromParsedProduct(parsedProduct);
    newStoreRecord.priceHistory = [newPriceHistory];
    newStoreRecord.product = product;
    newStoreRecord.origin = StoreRecordOrigin.UserEdit;
    newStoreRecord.originId = userId;
    newStoreRecord.replacesStoreRecordId = replacesRecordId;

    await this.storeRecordRepo.save(newStoreRecord);
  }

  async deleteUserEditedRecords(
    userId: number,
    productId: number,
    storeName: StoreName,
    replacesRecordId: number | null,
  ): Promise<void> {
    await this.storeRecordRepo.delete({
      origin: StoreRecordOrigin.UserEdit,
      originId: userId,
      product: { id: productId },
      storeName,
      ...(replacesRecordId === null
        ? { replacesStoreRecordId: IsNull() }
        : { replacesStoreRecordId: replacesRecordId }),
    });
  }

  async createCollection(userId: number, productId: number): Promise<void> {
    const newCollection = new Collection();
    newCollection.user = { id: userId } as any;
    newCollection.product = { id: productId } as any;

    await this.collectionRepo.save(newCollection);
  }

  async createPriceHistory(
    storeRecordId: number,
    storeName: StoreName,
    inStock: boolean,
    price?: number,
  ): Promise<void> {
    const newPriceHistory = new PriceHistory();
    newPriceHistory.inStock = inStock;
    newPriceHistory.price = price ?? null;
    newPriceHistory.storeName = storeName;
    newPriceHistory.storeRecord = { id: storeRecordId } as StoreRecord;

    await this.priceHistoryRepo.insert(newPriceHistory);
  }

  async saveParsedProduct(
    primaryOffers: ParsedProduct[],
    parsedProducts: ParseResult,
  ): Promise<number> {
    const primaryProduct = primaryOffers[0];
    if (!primaryProduct) {
      throw new ValidationError("Invalid parsing result");
    }

    const newProduct = new Product();
    newProduct.name = primaryProduct.name;
    newProduct.brand = primaryProduct.brand;
    newProduct.image = primaryProduct.image ?? null;
    newProduct.primaryStoreName = parsedProducts.primaryStore;

    newProduct.storeRecords = [];

    for (const [storeName, offers] of Object.entries(
      parsedProducts.products,
    ) as [StoreName, ParsedProduct[]][]) {
      for (const offer of offers) {
        const newStoreRecord = StoreRecord.fromParsedProduct(offer);
        const newPriceHistory = PriceHistory.fromParsedProduct(offer);

        newStoreRecord.priceHistory = [newPriceHistory];

        newProduct.storeRecords.push(newStoreRecord);
      }
    }

    const savedProduct = await this.productRepo.save(newProduct);
    return savedProduct.id;
  }
  async getStoreRecordsWithProductId(
    productId: number,
    userId?: number,
  ): Promise<StoreRecordWithLowestPrice[]> {
    const queryBuilder = this.storeRecordRepo
      .createQueryBuilder("storeRecord")
      .leftJoinAndSelect("storeRecord.product", "product")
      .addSelect(
        `(
        SELECT MIN(price)
        FROM "Price_History"
        WHERE store_record_id = "storeRecord"."id"
          AND recorded_at >= NOW() - INTERVAL '30 days'
      )`,
        "lowestMonthPrice",
      )
      .where("storeRecord.product_id = :productId", { productId })
      .andWhere(
        userId
          ? "(storeRecord.origin = :parserOrigin OR storeRecord.origin_id = :userId)"
          : "storeRecord.origin = :parserOrigin",
        userId
          ? { parserOrigin: StoreRecordOrigin.Parser, userId }
          : { parserOrigin: StoreRecordOrigin.Parser },
      );

    const { entities, raw } = await queryBuilder.getRawAndEntities();

    const recordsWithPrice = entities as StoreRecordWithLowestPrice[];

    for (let i = 0; i < recordsWithPrice.length; i++) {
      recordsWithPrice[i].lowestMonthPrice = raw[i].lowestMonthPrice;
    }

    if (!userId) {
      return recordsWithPrice;
    }

    // every user_edit row in this result belongs to the requesting user —
    // hide the parser rows their edits replace
    const replacedIds = new Set(
      recordsWithPrice
        .filter(
          (record) =>
            record.origin === StoreRecordOrigin.UserEdit &&
            record.replacesStoreRecordId,
        )
        .map((record) => record.replacesStoreRecordId!),
    );

    return recordsWithPrice.filter(
      (record) =>
        record.origin === StoreRecordOrigin.UserEdit ||
        !replacedIds.has(record.id),
    );
  }

  async getUserCollection(
    userId: number,
    limit: number,
    offset: number,
  ): Promise<Collection[]> {
    return await this.collectionRepo.find({
      where: { user: { id: userId } },
      relations: { product: true },
      order: { createdAt: "DESC" },
      take: limit,
      skip: offset,
    });
  }

  async getUserCollectionCount(userId: number): Promise<number> {
    return await this.collectionRepo.count({
      where: { user: { id: userId } },
    });
  }

  async deleteCollectionRecord(
    userId: number,
    productId: number,
  ): Promise<void> {
    await this.collectionRepo.delete({
      user: { id: userId },
      product: { id: productId },
    });
  }

  async getProductsFromCollections(): Promise<number[]> {
    const result = await this.collectionRepo
      .createQueryBuilder("collection")
      .select("collection.product_id", "productId")
      .distinct(true)
      .getRawMany();

    const productIds: number[] = result.map((row) => row.productId);

    return productIds;
  }

  async getStoreRecordsForCron(productsIds: number[]): Promise<StoreRecord[]> {
    return await this.storeRecordRepo.find({
      where: { product: { id: In(productsIds) } },
      relations: { product: true },
    });
  }

  async updateStoreRecordsCron(
    id: number,
    inStock: boolean,
    price?: number,
    image?: string,
  ): Promise<void> {
    const updateData: any = {
      inStock: inStock,
      latestPrice: price ?? null,
    };

    if (image !== undefined) {
      updateData.image = image;
    }

    await this.storeRecordRepo.update(id, updateData);
  }

  async updateProductImage(productId: number, image: string): Promise<void> {
    await this.productRepo.update(productId, { image });
  }

  async getProductsWithMissingStores(): Promise<
    {
      productId: number;
      name: string;
      brand: string;
      missingStore: StoreName;
      options: StoreRecord["options"];
    }[]
  > {
    const productIds = await this.getProductsFromCollections();
    if (productIds.length === 0) return [];

    const products = await this.productRepo.find({
      where: { id: In(productIds) },
      relations: { storeRecords: true },
    });

    const allStores = Object.values(StoreName);
    const result: {
      productId: number;
      name: string;
      brand: string;
      missingStore: StoreName;
      options: StoreRecord["options"];
    }[] = [];

    for (const product of products) {
      const existingStores = product.storeRecords
        .filter((record) => record.origin === StoreRecordOrigin.Parser)
        .map((record) => record.storeName);
      const primaryRecord = product.storeRecords.find(
        (record) =>
          record.storeName === product.primaryStoreName &&
          record.origin === StoreRecordOrigin.Parser,
      );

      for (const store of allStores) {
        if (!existingStores.includes(store)) {
          result.push({
            productId: product.id,
            name: product.name,
            brand: product.brand,
            missingStore: store,
            options: primaryRecord?.options ?? null,
          });
        }
      }
    }

    return result;
  }

  async addDiscoveredStoreRecord(productId: number, parsedProduct: ParsedProduct): Promise<void> {
    const product = await this.productRepo.findOneBy({ id: productId });
    if (!product) return;

    const newStoreRecord = StoreRecord.fromParsedProduct(parsedProduct);
    const newPriceHistory = PriceHistory.fromParsedProduct(parsedProduct);
    
    newStoreRecord.priceHistory = [newPriceHistory];
    newStoreRecord.product = product;

    await this.storeRecordRepo.save(newStoreRecord);
  }
}
