import { ParsedProduct, ParsedStoreProduct, ParsedVariant, VariantOptions } from "@api/types/ProductTypes.js";
import { MakeupUAParser } from "@api/parsers/stores/MakeupUAParser.js";
import { EvaParser } from "@api/parsers/stores/EvaParser.js";
import { NotinoParser } from "@api/parsers/stores/NotinoParser.js";
import { StoreName } from "@api/types/Enums.js";
import type { BaseParser } from "@api/parsers/BaseParser.js";
import { BadGatewayError, ValidationError } from "@api/errors/AppError.js";
import {
  stripCategorySuffix,
  variantValueMatchesName,
  variantValuesMatch,
} from "@api/parsers/utils/stringUtils.js";

interface TrackedAttributes {
  hasShade: boolean;
  hasSize: boolean;
}

export class ParserOrchestrator {
  private readonly parsers: Record<StoreName, BaseParser>;

  constructor() {
    this.parsers = {
      [StoreName.Eva]: new EvaParser(),
      [StoreName.Makeup]: new MakeupUAParser(),
      [StoreName.Notino]: new NotinoParser(),
    };
  }

  private recognizeStoreName(link: string): StoreName {
    let url: URL;

    try {
      url = new URL(link);
    } catch {
      throw new ValidationError("Provided link is invalid");
    }

    if (url.protocol !== "http:" && url.protocol !== "https:") {
      throw new ValidationError("Provided link is invalid");
    }

    const path = url.pathname;

    if (this.matchesDomain(url.hostname, "makeup.com.ua") && /\/product\/\d+/.test(path)) {
      return StoreName.Makeup;
    }

    if (this.matchesDomain(url.hostname, "eva.ua") && /\/pr\d+/.test(path)) {
      return StoreName.Eva;
    }

    if (
      this.matchesDomain(url.hostname, "notino.ua") &&
      path.split("/").filter(Boolean).length >= 2
    ) {
      return StoreName.Notino;
    }

    throw new ValidationError("Provided link is not supported");
  }

  // `endsWith` alone would also accept lookalikes such as evilmakeup.com.ua.
  private matchesDomain(hostname: string, domain: string): boolean {
    return hostname === domain || hostname.endsWith(`.${domain}`);
  }

  getStoreNameFromLink(link: string): StoreName {
    return this.recognizeStoreName(link);
  }

  extractVariantIdFromLink(storeName: StoreName, link: string): string | null {
    if (storeName === StoreName.Eva) {
      return link.match(/\/pr(\d+)/)?.[1] ?? null;
    }

    if (storeName === StoreName.Notino) {
      return link.match(/\/p-(\d+)/)?.[1] ?? null;
    }

    return null;
  }

  async getPrimaryProductByLink(
    link: string,
  ): Promise<{ storeName: StoreName; product: ParsedStoreProduct }> {
    const storeName = this.recognizeStoreName(link);
    const product = await this.parsers[storeName].parseByLink(link);

    if (!product) {
      throw new BadGatewayError(
        "Could not parse product from the provided link",
      );
    }

    return { storeName, product };
  }

  async findVariantOffersInStore(
    storeName: StoreName,
    productName: string,
    brand: string,
    selectedOptions: VariantOptions,
    fallbackName?: string,
  ): Promise<ParsedProduct[]> {
    const offers = await this.findVariantOffersInStoreByName(
      storeName,
      productName,
      brand,
      selectedOptions,
    );

    if (offers.length > 0) {
      return offers;
    }

    if (fallbackName && fallbackName !== productName) {
      return this.findVariantOffersInStoreByName(
        storeName,
        fallbackName,
        brand,
        selectedOptions,
      );
    }

    return [];
  }

  private async findVariantOffersInStoreByName(
    storeName: StoreName,
    productName: string,
    brand: string,
    selectedOptions: VariantOptions,
  ): Promise<ParsedProduct[]> {
    const searchName = stripCategorySuffix(productName);

    const preview = await this.parsers[storeName].parseByNameAndBrand(
      searchName,
      brand,
    );

    if (!preview) {
      return [];
    }

    const trackedAttributes = this.detectTrackedAttributes(
      preview.variants ?? [],
    );

    if (!preview.variants?.length) {
      // A simple product has no variant grid, so both attributes stay
      // strict (the product name is the only evidence about the variant).
      const simpleProductMatches = this.productMatchesSelectedOptions(
        preview,
        selectedOptions,
        { hasShade: true, hasSize: true },
      );

      return simpleProductMatches ? [preview] : [];
    }

    if (!selectedOptions.shade && !selectedOptions.size) {
      return preview.variants.length === 1 ? preview.variants[0].offers : [];
    }

    const matchingVariants = preview.variants.filter((variant) =>
      this.variantMatchesSelectedOptions(
        variant,
        selectedOptions,
        trackedAttributes,
      ),
    );

    if (matchingVariants.length !== 1) {
      return [];
    }

    return matchingVariants[0].offers;
  }

  async parseSingleProduct(
    link: string,
    variantId?: string,
  ): Promise<ParsedStoreProduct | null> {
    const storeName = this.recognizeStoreName(link);
    const product = await this.parsers[storeName].parseByLink(link);

    if (!product || !variantId) {
      return product;
    }

    return this.parsers[storeName].selectOffer(product, variantId);
  }

  selectOfferFromProduct(
    storeName: StoreName,
    product: ParsedStoreProduct,
    variantId: string,
  ): ParsedProduct | null {
    return this.parsers[storeName].selectOffer(product, variantId);
  }

  selectVariantOffersFromProduct(
    storeName: StoreName,
    product: ParsedStoreProduct,
    variantId: string,
  ): ParsedProduct[] | null {
    return this.parsers[storeName].selectVariantOffers(product, variantId);
  }

  async parseSpecificStoreByProductNameAndBrand(
    storeName: StoreName,
    productName: string,
    productBrand: string,
  ): Promise<ParsedStoreProduct | null> {
    const product = await this.parsers[storeName].parseByNameAndBrand(
      productName,
      productBrand,
    );
    return product;
  }

  /**
   * Detects which variant attributes a secondary-store preview actually
   * tracks. If no variant in the preview carries a structured shade (or
   * size), the store does not distinguish variants by that attribute, and
   * requiring a match for it would only reject valid offers.
   */
  private detectTrackedAttributes(
    variants: ParsedVariant[],
  ): TrackedAttributes {
    let hasShade = false;
    let hasSize = false;

    for (const variant of variants) {
      for (const offer of variant.offers) {
        if (offer.options?.shade) {
          hasShade = true;
        }

        if (offer.options?.size) {
          hasSize = true;
        }
      }
    }

    return { hasShade, hasSize };
  }

  private variantMatchesSelectedOptions(
    variant: ParsedVariant,
    selectedOptions: VariantOptions,
    trackedAttributes: TrackedAttributes,
  ): boolean {
    const offer = variant.offers[0];
    if (!offer) return false;

    return this.productMatchesSelectedOptions(
      offer,
      selectedOptions,
      trackedAttributes,
    );
  }

  private productMatchesSelectedOptions(
    product: ParsedProduct,
    selectedOptions: VariantOptions,
    trackedAttributes: TrackedAttributes,
  ): boolean {
    if (
      trackedAttributes.hasShade &&
      !this.variantValueMatches(
        selectedOptions.shade,
        product.options?.shade,
        product.name,
      )
    ) {
      return false;
    }

    if (
      trackedAttributes.hasSize &&
      !this.variantValueMatches(
        selectedOptions.size,
        product.options?.size,
        product.name,
      )
    ) {
      return false;
    }

    return true;
  }

  private variantValueMatches(
    selectedValue: string | undefined,
    candidateValue: string | undefined,
    candidateName: string,
  ): boolean {
    if (!selectedValue) {
      return true;
    }

    if (candidateValue) {
      return variantValuesMatch(selectedValue, candidateValue);
    }

    return variantValueMatchesName(selectedValue, candidateName);
  }
}
