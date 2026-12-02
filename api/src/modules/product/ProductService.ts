import { ParserOrchestrator } from "@api/parsers/ParserOrchestrator.js";
import {
  CollectionProductResponse,
  CustomLinkResponse,
  ParsedProduct,
  ParseResponse,
  ParseResult,
  ParsedStoreProduct,
  StoreRecordWithLowestPrice,
  VariantOptions,
} from "@api/types/ProductTypes.js";
import { ProductRepository } from "@api/modules/product/ProductRepository.js";
import { StoreRecord } from "@api/modules/product/StoreRecord.js";
import { StoreName } from "@api/types/Enums.js";
import { DAY } from "@api/utils/time.js";
import {
  BadGatewayError,
  ConflictError,
  NotFoundError,
  ValidationError,
} from "@api/errors/AppError.js";

const parser = new ParserOrchestrator();
const productRepository = new ProductRepository();

export class ProductService {
  async parse(
    productLink: string,
    variantId?: string,
    userId?: number,
  ): Promise<ParseResponse> {
    const storeName = parser.getStoreNameFromLink(productLink);

    const cacheVariantIds = this.getCacheVariantIds(
      storeName,
      productLink,
      variantId,
    );

    if (cacheVariantIds.length > 0) {
      const storeRecord = await productRepository.findStoreRecordByVariantIds(
        storeName,
        cacheVariantIds,
      );

      if (storeRecord) {
        return this.getExistingProductResponse(storeRecord, userId);
      }
    }

    const { product } = await parser.getPrimaryProductByLink(productLink);

    if (variantId) {
      return this.parseSelectedVariant(storeName, product, variantId);
    }

    if (product.variants && product.variants.length > 1) {
      return {
        status: "needs_variant",
        primaryStore: storeName,
        product: {
          name: product.baseName ?? product.name,
          brand: product.brand,
          image: product.image,
        },
        variants: product.variants,
      };
    }

    const primaryOffers =
      product.variants && product.variants.length === 1
        ? product.variants[0].offers
        : [product];

    return this.parseAndSaveProduct(storeName, product, primaryOffers);
  }

  async addProductToUsersCollection(
    userId: number,
    productId: number,
  ): Promise<void> {
    const collectionRecord =
      await productRepository.findCollectionByUserProductId(userId, productId);

    if (collectionRecord) {
      throw new ConflictError("This product is already in your collection");
    } else {
      await productRepository.createCollection(userId, productId);
    }
  }

  async getCollection(
    userId: number,
    limit: number,
    offset: number,
  ): Promise<{ products: CollectionProductResponse[]; totalCount: number }> {
    const [collection, totalCount] = await Promise.all([
      productRepository.getUserCollection(userId, limit, offset),
      productRepository.getUserCollectionCount(userId),
    ]);

    const products = collection.map((c) => ({
      name: c.product.name,
      brand: c.product.brand,
      image: c.product.image ?? undefined,
      notifyOnPriceDrop: c.notifyOnPriceDrop,
      productId: c.product.id,
    }));

    return { products, totalCount };
  }

  async getProductStoreRecords(
    productId: number,
    userId?: number,
  ): Promise<{
    storeRecords: Record<StoreName, ParsedProduct[]>;
    notificationSettings: {
      notifyPriceDrop: boolean;
      notifyBackInStock: boolean;
    } | null;
  }> {
    const storeRecords =
      await productRepository.getStoreRecordsWithProductId(productId);

    if (storeRecords.length === 0) {
      throw new NotFoundError("No store records found for this product");
    }

    const collectionRecord = userId
      ? await productRepository.findCollectionByUserProductId(userId, productId)
      : null;

    const notificationSettings = collectionRecord
      ? {
          notifyPriceDrop: collectionRecord.notifyOnPriceDrop,
          notifyBackInStock: collectionRecord.notifyBackInStock,
        }
      : null;

    const effectiveRecords = userId
      ? await this.applyRecordOverrides(storeRecords, userId)
      : storeRecords;

    const storeProducts: Record<StoreName, ParsedProduct[]> = {
      eva: [],
      notino: [],
      makeup: [],
    };

    for (const product of effectiveRecords) {
      storeProducts[product.storeName].push(
        this.mapToParsedProduct(product),
      );
    }

    if (userId) {
      await this.appendUserAddedRecords(storeProducts, userId, productId);
    }

    return { storeRecords: storeProducts, notificationSettings };
  }

  async updateProductNotificationSettings(
    userId: number,
    productId: number,
    settings: { notifyOnPriceDrop?: boolean; notifyBackInStock?: boolean },
  ): Promise<void> {
    const collectionRecord =
      await productRepository.findCollectionByUserProductId(userId, productId);

    if (!collectionRecord) {
      throw new NotFoundError("Product not found in your collection");
    }

    await productRepository.updateCollectionNotificationSettings(
      userId,
      productId,
      settings,
    );
  }

  async deleteProductFromCollection(
    userId: number,
    productId: number,
  ): Promise<void> {
    await productRepository.deleteCollectionRecord(userId, productId);
  }

  async replaceStoreRecord(
    userId: number,
    productId: number,
    recordId: number,
    customUrl: string,
    variantId?: string,
  ): Promise<CustomLinkResponse> {
    const record = await this.getOwnedStoreRecord(
      userId,
      productId,
      recordId,
    );

    const storeName = parser.getStoreNameFromLink(customUrl);
    if (storeName !== record.storeName) {
      throw new ValidationError(
        "Custom link must point to the same store as the record being replaced",
      );
    }

    const parsedProduct = await this.parseCustomLink(customUrl);

    // Second call: the variant was picked in the dialog
    if (variantId) {
      const offer = parser.selectOfferFromProduct(
        storeName,
        parsedProduct,
        variantId,
      );

      if (!offer) {
        throw new BadGatewayError(
          "Could not find the selected variant on the page. Please try again.",
        );
      }

      await this.saveOverrideSnapshot(userId, recordId, customUrl, offer);
      return { status: "saved" };
    }

    // First call: mirror the initial parse flow — a multi-variant page
    // always goes through the picker instead of silently saving a default
    if (parsedProduct.variants && parsedProduct.variants.length > 1) {
      return this.needsVariantResponse(customUrl, storeName, parsedProduct);
    }

    const offer =
      parsedProduct.variants && parsedProduct.variants.length === 1
        ? parsedProduct.variants[0].offers[0] ?? null
        : parsedProduct;

    if (!offer) {
      throw new BadGatewayError("Could not parse the custom link");
    }

    await this.saveOverrideSnapshot(userId, recordId, customUrl, offer);
    return { status: "saved" };
  }

  async addCustomLinkRecord(
    userId: number,
    productId: number,
    customUrl: string,
    variantId?: string,
  ): Promise<CustomLinkResponse> {
    const collectionRecord =
      await productRepository.findCollectionByUserProductId(userId, productId);
    if (!collectionRecord) {
      throw new NotFoundError("Product not found in your collection");
    }

    const storeName = parser.getStoreNameFromLink(customUrl);

    // a parsed record for this store belongs to the replace flow instead
    const existingRecord =
      await productRepository.findStoreRecordByProductAndStore(
        productId,
        storeName,
      );
    if (existingRecord) {
      throw new ConflictError(
        "This product already has a parsed record for this store — replace it instead",
      );
    }

    const parsedProduct = await this.parseCustomLink(customUrl);

    // Second call: the variant was picked in the dialog — save every
    // offer of the option (e.g. both makeup warehouses)
    if (variantId) {
      const offers = parsedProduct.variants?.find(
        (option) => option.optionId === variantId,
      )?.offers;

      if (!offers?.length) {
        throw new BadGatewayError(
          "Could not find the selected variant on the page. Please try again.",
        );
      }

      await productRepository.saveUserAddedRecords(
        userId,
        productId,
        storeName,
        customUrl,
        offers,
      );
      return { status: "saved" };
    }

    if (parsedProduct.variants && parsedProduct.variants.length > 1) {
      return this.needsVariantResponse(customUrl, storeName, parsedProduct);
    }

    const offers =
      parsedProduct.variants && parsedProduct.variants.length === 1
        ? parsedProduct.variants[0].offers
        : [parsedProduct];

    await productRepository.saveUserAddedRecords(
      userId,
      productId,
      storeName,
      customUrl,
      offers,
    );
    return { status: "saved" };
  }

  async removeCustomLinkRecord(
    userId: number,
    productId: number,
    storeName: StoreName,
  ): Promise<void> {
    const collectionRecord =
      await productRepository.findCollectionByUserProductId(userId, productId);
    if (!collectionRecord) {
      throw new NotFoundError("Product not found in your collection");
    }

    await productRepository.deleteUserAddedRecords(
      userId,
      productId,
      storeName,
    );
  }

  async removeStoreRecordOverride(
    userId: number,
    productId: number,
    recordId: number,
  ): Promise<void> {
    await this.getOwnedStoreRecord(userId, productId, recordId);

    await productRepository.deleteStoreRecordOverride(userId, recordId);
  }

  private async getOwnedStoreRecord(
    userId: number,
    productId: number,
    recordId: number,
  ): Promise<StoreRecord> {
    const collectionRecord =
      await productRepository.findCollectionByUserProductId(userId, productId);

    if (!collectionRecord) {
      throw new NotFoundError("Product not found in your collection");
    }

    const record = await productRepository.findStoreRecordById(recordId);

    if (!record || record.product.id !== productId) {
      throw new NotFoundError("Store record not found for this product");
    }

    return record;
  }

  private async saveOverrideSnapshot(
    userId: number,
    recordId: number,
    customUrl: string,
    offer: ParsedProduct,
  ): Promise<void> {
    await productRepository.saveStoreRecordOverride(userId, recordId, {
      customUrl,
      productStoreName: offer.name,
      latestPrice: offer.price ?? null,
      inStock: offer.inStock,
      image: offer.image ?? null,
      variantId: offer.variantId ?? null,
      options: offer.options ?? null,
    });
  }

  private async parseCustomLink(
    customUrl: string,
  ): Promise<ParsedStoreProduct> {
    const parsedProduct = await parser.parseSingleProduct(customUrl);

    if (!parsedProduct) {
      throw new BadGatewayError("Could not parse the custom link");
    }

    return parsedProduct;
  }

  private needsVariantResponse(
    customUrl: string,
    storeName: StoreName,
    parsedProduct: ParsedStoreProduct,
  ): CustomLinkResponse {
    return {
      status: "needs_variant",
      customUrl,
      primaryStore: storeName,
      product: {
        name: parsedProduct.baseName ?? parsedProduct.name,
        brand: parsedProduct.brand,
        image: parsedProduct.image,
      },
      options: parsedProduct.variants!,
    };
  }

  private async appendUserAddedRecords(
    storeProducts: Record<StoreName, ParsedProduct[]>,
    userId: number,
    productId: number,
  ): Promise<void> {
    const userAdded = await productRepository.findUserAddedRecords(
      userId,
      productId,
    );

    for (const row of userAdded) {
      if (!row.storeName) continue;

      storeProducts[row.storeName].push({
        name: row.productStoreName ?? "",
        brand: row.product?.brand ?? "",
        price: row.latestPrice ?? undefined,
        inStock: row.inStock,
        image: row.image ?? undefined,
        link: row.customUrl ?? "",
        storeName: row.storeName,
        variantId: row.variantId ?? undefined,
        options: row.options ?? undefined,
        isUserAdded: true,
      });
    }
  }

  private async applyRecordOverrides(
    records: StoreRecordWithLowestPrice[],
    userId: number,
  ): Promise<StoreRecordWithLowestPrice[]> {
    const overrides = await productRepository.findOverridesForRecords(
      userId,
      records.map((record) => record.id),
    );

    if (overrides.length === 0) {
      return records;
    }

    const overridesByRecordId = new Map(
      overrides.flatMap((override) =>
        override.storeRecord
          ? [[override.storeRecord.id, override] as const]
          : [],
      ),
    );

    return records.flatMap((record) => {
      const override = overridesByRecordId.get(record.id);
      if (!override) return [record];
      if (override.hidden) return [];

      record.productStoreName =
        override.productStoreName ?? record.productStoreName;
      record.latestPrice = override.latestPrice;
      record.inStock = override.inStock;
      record.image = override.image ?? record.image;
      record.link = override.customUrl ?? record.link;
      record.variantId = override.variantId ?? record.variantId;
      record.options = override.options ?? record.options;
      record.overridden = true;

      return [record];
    });
  }

  private getCacheVariantIds(
    storeName: StoreName,
    productLink: string,
    variantId?: string,
  ): string[] {
    if (variantId) {
      return storeName === StoreName.Makeup
        ? [variantId, `${variantId}_3`]
        : [variantId];
    }

    if (storeName === StoreName.Makeup) {
      return [];
    }

    const urlVariantId = parser.extractVariantIdFromLink(
      storeName,
      productLink,
    );

    return urlVariantId ? [urlVariantId] : [];
  }

  private async getExistingProductResponse(
    storeRecord: StoreRecordWithLowestPrice,
    userId?: number,
  ): Promise<ParseResponse> {
    const productId = storeRecord.product.id;
    const primaryStoreName = storeRecord.storeName;

    let existingStoreRecords =
      await productRepository.getStoreRecordsWithProductId(productId);

    await this.ensureUpdatedRecords(existingStoreRecords);

    if (userId) {
      existingStoreRecords = await this.applyRecordOverrides(
        existingStoreRecords,
        userId,
      );
    }

    const products = this.groupStoreRecordsByStore(existingStoreRecords);

    if (userId) {
      await this.appendUserAddedRecords(products, userId, productId);
    }

    return {
      status: "parsed",
      productId,
      primaryStore: primaryStoreName,
      products,
    };
  }

  private async parseSelectedVariant(
    storeName: StoreName,
    product: ParsedStoreProduct,
    variantId: string,
  ): Promise<ParseResponse> {
    let primaryOffers =
      parser.selectVariantOffersFromProduct(storeName, product, variantId) ??
      (product.variantId === variantId ? [product] : null);

    if (!primaryOffers) {
      throw new ValidationError("Selected variant was not found");
    }

    if (storeName === StoreName.Notino) {
      primaryOffers = await this.refreshNotinoOffers(primaryOffers);
    }

    return this.parseAndSaveProduct(storeName, product, primaryOffers);
  }

  private async refreshNotinoOffers(
    offers: ParsedProduct[],
  ): Promise<ParsedProduct[]> {
    return Promise.all(
      offers.map(async (offer) => {
        if (offer.price !== undefined) {
          return offer;
        }

        const freshOffer = await parser.parseSingleProduct(
          offer.link,
          offer.variantId,
        );

        if (!freshOffer) {
          throw new BadGatewayError(
            "Could not parse the selected Notino variant",
          );
        }

        return {
          ...offer,
          name: freshOffer.name || offer.name,
          price: freshOffer.price,
          inStock: freshOffer.inStock,
          image: freshOffer.image ?? offer.image,
        };
      }),
    );
  }

  private async parseAndSaveProduct(
    storeName: StoreName,
    product: ParsedStoreProduct,
    primaryOffers: ParsedProduct[],
  ): Promise<ParseResponse> {
    const selectedOptions = this.getSelectedOptions(primaryOffers);

    const products: Record<StoreName, ParsedProduct[]> = {
      eva: [],
      notino: [],
      makeup: [],
    };

    products[storeName] = primaryOffers;

    const secondaryStores = (Object.keys(products) as StoreName[]).filter(
      (store) => store !== storeName,
    );

    const secondaryFetches = secondaryStores.map(async (store) => {
      products[store] = await parser.findVariantOffersInStore(
        store,
        product.name,
        product.brand,
        selectedOptions,
        product.baseName ?? product.name,
      );
    });

    await Promise.allSettled(secondaryFetches);

    const parseResult: ParseResult = {
      primaryStore: storeName,
      products,
    };

    const productId = await productRepository.saveParsedProduct(
      primaryOffers,
      parseResult,
    );

    return {
      status: "parsed",
      productId,
      primaryStore: storeName,
      products,
    };
  }

  private getSelectedOptions(offers: ParsedProduct[]): VariantOptions {
    const offer = offers.find((offer) => offer.options?.shade || offer.options?.size);
    return offer?.options ?? {};
  }

  private groupStoreRecordsByStore(
    records: StoreRecordWithLowestPrice[],
  ): Record<StoreName, ParsedProduct[]> {
    const products: Record<StoreName, ParsedProduct[]> = {
      eva: [],
      notino: [],
      makeup: [],
    };

    for (const record of records) {
      products[record.storeName].push(this.mapToParsedProduct(record));
    }

    return products;
  }

  private mapToParsedProduct(
    product: StoreRecordWithLowestPrice,
  ): ParsedProduct {
    return {
      name: product.productStoreName,
      brand: product.product.brand,
      price: product.latestPrice ?? undefined,
      inStock: product.inStock,
      image: product.image ?? undefined,
      link: product.link,
      storeName: product.storeName,
      lowestMonthPrice: product.lowestMonthPrice,
      variantId: product.variantId ?? undefined,
      options: product.options ?? undefined,
      recordId: product.id,
      isOverridden: product.overridden ?? false,
    };
  }

  private async ensureUpdatedRecords(
    records: StoreRecordWithLowestPrice[],
  ): Promise<void> {
    const groups = new Map<string, StoreRecordWithLowestPrice[]>();

    for (const record of records) {
      const group = groups.get(record.link) ?? [];
      group.push(record);
      groups.set(record.link, group);
    }

    for (const group of groups.values()) {
      const staleRecords = group.filter(
        (record) =>
          record.updatedAt &&
          Date.now() - record.updatedAt.getTime() > DAY,
      );

      if (staleRecords.length === 0) {
        continue;
      }

      const parsedProduct = await parser.parseSingleProduct(group[0].link);

      if (!parsedProduct) {
        continue;
      }

      for (const record of staleRecords) {
        const freshRecord = record.variantId
          ? parser.selectOfferFromProduct(
              record.storeName,
              parsedProduct,
              record.variantId,
            )
          : parsedProduct;

        if (!freshRecord) {
          continue;
        }

        await productRepository.updateStoreRecordsCron(
          record.id,
          freshRecord.inStock,
          freshRecord.price,
          freshRecord.image,
        );
        await productRepository.createPriceHistory(
          record.id,
          freshRecord.storeName,
          freshRecord.inStock,
          freshRecord.price,
        );

        record.latestPrice = freshRecord.price ?? null;
        record.inStock = freshRecord.inStock;
        record.image = freshRecord.image ?? null;
        record.updatedAt = new Date();
      }
    }
  }
}
