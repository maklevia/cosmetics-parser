import axios from "axios";
import { ParsedProduct, ParsedStoreProduct, ParsedVariant, VariantOptions } from "@api/types/ProductTypes.js";
import type { EvaByLinkResponse, EvaProduct, EvaSearchResponse } from "@api/parsers/types/EvaApi.js";
import { StoreName } from "@api/types/Enums.js";
import { productNamesSimilarityScore, simplifyString, tokenSetDistance } from "@api/parsers/utils/stringUtils.js";
import { BaseParser } from "@api/parsers/BaseParser.js";

export class EvaParser extends BaseParser {
  readonly storeName = StoreName.Eva;

  private readonly evaApiUrl: string = "https://api.eva.ua/v1/ua/api/products/";
  private readonly evaApiImageUrl: string =
    "https://pwa-api.eva.ua/img/512/512/resize";
  private readonly evaApiSearchUrl: string =
    "https://api.eva.ua/v1/ua/api/search/";
  private readonly evaUrl: string = "https://eva.ua/ua/pr";

  /**
   * Extracts the core product name from Eva's raw response by stripping
   * the Ukrainian type prefix and the option details (size, shade, etc.).
   *
   * Eva returns names like: "Туалетна вода Calvin Klein Eternity, 100 мл"
   * This method extracts: "Calvin Klein Eternity"
   *
   * @param initialName - The full product name as returned by the Eva API.
   * @param brand - The product brand, used to locate where the relevant name starts.
   */
  private normalizeProductName(initialName: string, brand: string): string {
    const brandSimplified: string = simplifyString(brand);
    const initialNameSimplified: string = simplifyString(initialName);

    const startIndex: number = initialNameSimplified.indexOf(brandSimplified);
    const checkedStartIndex: number = startIndex === -1 ? 0 : startIndex;

    const endIndex: number = initialName.indexOf(",");
    const checkedEndIndex: number =
      endIndex === -1 ? initialName.length : endIndex;

    const normalizedName: string = initialName.substring(
      checkedStartIndex,
      checkedEndIndex,
    );
    return normalizedName;
  }

  /**
   * Extracts structured options from the name of a simple Eva product (no
   * swatch grid). Eva names look like "Туалетна вода Calvin Klein Eternity,
   * 100 мл": the last comma-separated segment is the size.
   */
  private extractVariantOptionsFromName(name: string): VariantOptions | undefined {
    const parts = name.split(",").map((part) => part.trim());
    const lastPart = parts[parts.length - 1];

    // Classify the last segment as a size only when it carries a unit, so
    // digit-only shade names ("012 Mauve") are not mistaken for sizes.
    if (
      lastPart &&
      /\d/.test(lastPart) &&
      /(мл|мл\.|г|гр|g|ml)/i.test(lastPart)
    ) {
      return { size: lastPart };
    }

    return undefined;
  }

  private mapProduct(
    data: EvaProduct,
    link: string,
  ): ParsedStoreProduct {
    const baseName = this.normalizeProductName(data.name, data.brand);
    const variants = this.buildVariants(data);

    if (variants.length === 1) {
      const offer = variants[0].offers[0];
      return { ...offer, baseName };
    }

    return {
      name: data.name,
      baseName,
      brand: data.brand,
      price: data.final_price || undefined,
      inStock: data.stock.is_in_stock,
      image: `${this.evaApiImageUrl}${data.image}`,
      link,
      storeName: this.storeName,
      variantId: String(data.id),
      options: this.extractVariantOptionsFromName(data.name),
      variants: variants.length > 1 ? variants : undefined,
    };
  }

  private buildVariants(data: EvaProduct): ParsedVariant[] {
    const swatchItems = data.swatches?.items ?? [];
    const configurationInfo = data.swatches?.configuration_info ?? {};
    const variants: ParsedVariant[] = [];

    for (const item of swatchItems) {
      for (const option of item.options ?? []) {
        const configuration = configurationInfo[String(option.value)];
        if (!configuration) {
          continue;
        }

        const label = option.unit
          ? `${option.label} ${option.unit}`
          : option.label;

        const offer: ParsedProduct = {
          name: configuration.name,
          brand: data.brand,
          price: configuration.final_price || undefined,
          inStock: configuration.is_in_stock,
          image: `${this.evaApiImageUrl}${
            configuration.media_gallery?.[0]?.image ?? data.image
          }`,
          link: `${this.evaUrl}${configuration.id}/`,
          storeName: this.storeName,
          variantId: String(configuration.id),
          options: option.unit ? { size: label } : { shade: label },
        };

        variants.push({
          variantId: String(configuration.id),
          label,
          isDefault: Boolean(option.is_selected),
          offers: [offer],
        });
      }
    }

    return variants;
  }

  protected async fetchByLink(link: string): Promise<ParsedStoreProduct | null> {
    const productId = this.extractIdFromUrl(link, /\/pr(\d+)/);
    if (!productId) {
      return null;
    }

    const apiLink = this.evaApiUrl + productId;
    const response = await axios.get<EvaByLinkResponse>(apiLink);
    const data = response.data?.data?.product ?? null;

    if (!data) return null;

    return this.mapProduct(data, link);
  }

  protected async fetchByNameAndBrand(
    searchProductName: string,
    searchProductBrand: string,
  ): Promise<ParsedStoreProduct | null> {
    const response = await axios.get<EvaSearchResponse>(this.evaApiSearchUrl, {
      params: { query: searchProductName },
    });
    const hits = response.data?.data?.hits ?? [];

    const bestProduct = this.pickBestMatch(hits, (data) => {
      const resultBaseName = this.normalizeProductName(data.name, data.brand);
      return {
        score: productNamesSimilarityScore(
          searchProductName,
          resultBaseName,
          searchProductBrand,
          data.brand,
        ),
        distance: tokenSetDistance(searchProductName, resultBaseName),
      };
    });

    if (!bestProduct) {
      return null;
    }

    return await this.fetchByLink(`${this.evaUrl}${bestProduct.id}/`);
  }
}
