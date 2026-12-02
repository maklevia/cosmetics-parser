import { StoreRecord } from "@api/modules/product/StoreRecord.js";
import { StoreName } from "./Enums.js";

export interface CollectionProductResponse {
    name: string;
    brand: string;
    image: string | undefined;
    notifyOnPriceDrop: boolean;
    productId: number;
}

export interface VariantOptions {
    warehouse?: "ua" | "eu";
    shade?: string;
    size?: string;
}

export interface ParsedProduct {
    name: string;
    brand: string;
    price?: number;
    inStock: boolean;
    image?: string;
    link: string;
    storeName: StoreName;
    lowestMonthPrice?: number;
    variantId?: string;
    options?: VariantOptions;
    recordId?: number;
    isOverridden?: boolean;
    isUserAdded?: boolean;
}

export interface ParsedVariant {
    variantId: string;
    label: string;
    isDefault: boolean;
    offers: ParsedProduct[];
}

export interface ParsedStoreProduct extends ParsedProduct {
    baseName?: string;
    variants?: ParsedVariant[];
}

export interface ParseResult {
  primaryStore: StoreName;
  products: Record<StoreName, ParsedProduct[]>;
}

export interface NeedsVariantParseResult {
  primaryStore: StoreName;
  product: {
    name: string;
    brand: string;
    image?: string;
  };
  variants: ParsedVariant[];
}

export type ParseResponse =
  | ({ status: "needs_variant" } & NeedsVariantParseResult)
  | ({ status: "parsed"; productId: number } & ParseResult);

export type CustomLinkResponse =
  | {
      status: "needs_variant";
      customUrl: string;
      primaryStore: StoreName;
      product: {
        name: string;
        brand: string;
        image?: string;
      };
      options: ParsedProductOption[];
    }
  | { status: "saved" };

export type StoreRecordWithLowestPrice = StoreRecord & {
  lowestMonthPrice?: number;
  overridden?: boolean;
};
