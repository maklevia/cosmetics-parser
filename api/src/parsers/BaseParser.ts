import { ParsedProduct, ParsedStoreProduct, ParsedVariant } from "@api/types/ProductTypes.js";
import { StoreName } from "@api/types/Enums.js";
import { checkProductNamesSimilarity } from "@api/parsers/utils/stringUtils.js";
import { BadGatewayError } from "@api/errors/AppError.js";
import axios from "axios";

export abstract class BaseParser {
  abstract readonly storeName: StoreName;

  protected abstract fetchByLink(link: string): Promise<ParsedStoreProduct | null>;
  protected abstract fetchByNameAndBrand(
    searchProductName: string,
    searchProductBrand: string,
  ): Promise<ParsedStoreProduct | null>;

  async parseByLink(link: string): Promise<ParsedStoreProduct | null> {
    try {
      const product = await this.fetchByLink(link);
      if (!product) {
        return null;
      }
      return product;
    } catch (error) {
      this.handleParseError(error);
    }
  }

  async parseByNameAndBrand(
    searchProductName: string,
    searchProductBrand: string,
  ): Promise<ParsedStoreProduct | null> {
    try {
      const product = await this.fetchByNameAndBrand(
        searchProductName,
        searchProductBrand,
      );
      if (!product) {
        return null;
      }
      return product;
    } catch (error) {
      this.handleParseError(error);
    }
  }

  /**
   * Finds one concrete warehouse offer by its store-side variant id.
   * Used to reparse saved records: Makeup EU records keep the `_3`
   * warehouse suffix, which no variant row carries, so this lookup
   * must search offers, not variants.
   */
  selectOffer(
    product: ParsedStoreProduct,
    variantId: string,
  ): ParsedProduct | null {
    if (product.variantId === variantId) {
      return product;
    }

    for (const variant of product.variants ?? []) {
      const offer = variant.offers.find((offer) => offer.variantId === variantId);
      if (offer) {
        return offer;
      }
    }

    return null;
  }

  /**
   * Finds all offers of a picker variant (shade/size) by its variant id.
   * For Makeup this returns both warehouse offers (UA and EU) of the variant.
   */
  selectVariantOffers(
    product: ParsedStoreProduct,
    variantId: string,
  ): ParsedProduct[] | null {
    const variant = product.variants?.find(
      (variant) => variant.variantId === variantId,
    );
    return variant ? variant.offers : null;
  }

  /**
   * Picks the best candidate from a store search by name similarity.
   * Candidates below the acceptance score are rejected.
   *
   * Ties are common because a query that is a subset of a candidate name
   * still scores 100. Among equal scores the candidate with the smallest
   * symmetric token difference wins, so an exact product line beats a more
   * specific one regardless of search-result order.
   */
  protected pickBestMatch<T>(
    items: T[],
    evaluate: (item: T) => { score: number; distance: number },
  ): T | null {
    let bestItem: T | null = null;
    let bestScore = 0;
    let bestDistance = Number.POSITIVE_INFINITY;

    for (const item of items) {
      const { score, distance } = evaluate(item);

      if (score > bestScore || (score === bestScore && distance < bestDistance)) {
        bestItem = item;
        bestScore = score;
        bestDistance = distance;
      }
    }

    if (bestItem === null || bestScore <= 90) {
      return null;
    }

    return bestItem;
  }

  protected extractIdFromUrl(link: string, pattern: RegExp): string | null {
    const match = link.match(pattern);
    return match?.[1] ?? null;
  }

  protected validateMatch(
    searchName: string,
    searchBrand: string,
    resultName: string,
    resultBrand: string,
  ): boolean {
    return checkProductNamesSimilarity(
      searchName,
      resultName,
      searchBrand,
      resultBrand,
    );
  }

  private handleParseError(error: unknown): never {
    const isAxiosNetworkError = axios.isAxiosError(error);
    let isGotScrapingError = false;
    
    if (error instanceof Error) {
      isGotScrapingError =
        error.name === "HTTPError" ||
        error.name === "RequestError" ||
        error.name === "TimeoutError";
    }
    
    if (isAxiosNetworkError || isGotScrapingError) {
      throw new BadGatewayError(`Store ${this.storeName} is temporarily unavailable`);
    }

    throw error;
  }
}
