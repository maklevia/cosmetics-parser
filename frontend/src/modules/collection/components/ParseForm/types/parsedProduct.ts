import type { StoreName } from "@fe/types/store.typedefs";

export interface VariantOptions {
  warehouse?: "ua" | "eu";
  shade?: string;
  size?: string;
}

export interface ProductRecord {
  name: string;
  brand: string;
  inStock: boolean;
  price?: number;
  image?: string;
  link: string;
  storeName: StoreName;
  lowestMonthPrice?: number;
  variantId?: string;
  options?: VariantOptions;
  recordId?: number;
  isCustom?: boolean;
  replacesRecordId?: number;
}

export interface ParsedProducts {
  eva: ProductRecord[];
  makeup: ProductRecord[];
  notino: ProductRecord[];
}

export interface ParsedVariant {
  variantId: string;
  label: string;
  isDefault: boolean;
  offers: ProductRecord[];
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

export interface ParsedParseResult {
  primaryStore: StoreName;
  products: ParsedProducts;
}

export type ParseResponse =
  | ({ status: "needs_variant" } & NeedsVariantParseResult)
  | ({ status: "parsed"; productId: number } & ParsedParseResult);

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
