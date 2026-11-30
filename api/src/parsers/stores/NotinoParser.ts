import { gotScraping } from "got-scraping";
import {
  ParsedProduct,
  ParsedProductOption,
  ParsedStoreProduct,
  VariantOptions,
} from "@api/types/ProductTypes.js";
import { StoreName } from "@api/types/Enums.js";
import { BaseParser } from "@api/parsers/BaseParser.js";
import { decodeHtmlEntities } from "@api/utils/decodeHtmlEntities.js";
import {
  productNamesSimilarityScore,
  simplifyString,
  tokenSetDistance,
} from "@api/parsers/utils/stringUtils.js";

interface NotinoVariantOffer {
    id: string;
    label: string;
    link: string;
    name: string;
    price?: number;
    availability?: string;
    image?: string;
}

export class NotinoParser extends BaseParser {
  readonly storeName = StoreName.Notino;

  private readonly notinoSearchUrl: string =
    "https://www.notino.ua/search.asp?exps=";

  private normalizeInStockParam(availability: string | undefined): boolean {
    return availability?.includes("InStock") ?? false;
  }

  private formatImageUrl(imageUrl: string | undefined): string | null {
    if (!imageUrl) return null;
    return imageUrl.replace("order_2k", "detail_main_uhq");
  }

  private extractLdJson(
    body: string,
    predicate: (parsed: any) => boolean,
  ): any | null {
    const jsonMatches = body.matchAll(
      /<script type="application\/ld\+json">([\s\S]*?)<\/script>/g,
    );
    for (const match of jsonMatches) {
      try {
        const parsed = JSON.parse(match[1]);
        if (predicate(parsed)) return parsed;
      } catch {}
    }
    return null;
  }

  private cleanVariantLabel(label: string): string {
    return decodeHtmlEntities(label)
      .replace(/\s+/g, " ")
      .replace(/^відтінок\s*/i, "")
      .replace(/\d[\d\s]*грн.*$/i, "")
      .trim();
  }

  private extractVariantLabel(offerName: string, baseName: string): string {
    const decodedOfferName = decodeHtmlEntities(offerName)
      .replace(/\s+/g, " ")
      .trim();
    const decodedBaseName = decodeHtmlEntities(baseName)
      .replace(/\s+/g, " ")
      .trim();

    const shadeMatch = decodedOfferName.match(/відтінок\s+(.+)$/i);
    if (shadeMatch?.[1]) {
      return this.cleanVariantLabel(shadeMatch[1]);
    }

    const normalizedOfferName = simplifyString(decodedOfferName);
    const normalizedBaseName = simplifyString(decodedBaseName);

    if (normalizedBaseName && normalizedOfferName.startsWith(normalizedBaseName)) {
      const label = decodedOfferName.slice(decodedBaseName.length).trim();
      const cleanedLabel = this.cleanVariantLabel(label);

      if (cleanedLabel) {
        return cleanedLabel;
      }
    }

    const sizeMatch = decodedOfferName.match(
      /(\d+(?:[.,]\d+)?\s*(?:мл|мл\.|ml|г|гр|гр\.|g))$/i,
    );
    if (sizeMatch?.[1]) {
      return this.cleanVariantLabel(sizeMatch[1]);
    }

    return this.cleanVariantLabel(decodedOfferName) || decodedOfferName;
  }

  private inferVariantOptions(label: string): VariantOptions {
    const cleanLabel = this.cleanVariantLabel(label);
    const sizeMatch = cleanLabel.match(
      /(\d+(?:[.,]\d+)?\s*(?:мл|мл\.|ml|г|гр|гр\.|g))$/i,
    );

    if (sizeMatch?.index !== undefined) {
      const shade = cleanLabel.slice(0, sizeMatch.index).trim();
      const size = sizeMatch[0];

      return shade ? { shade, size } : { size };
    }

    return { shade: cleanLabel };
  }

  private buildVariantOffers(
    data: any,
    pageUrl: string,
    baseName: string,
    brand: string,
    fallbackImage?: string,
  ): NotinoVariantOffer[] {
    const offers = Array.isArray(data?.offers) ? data.offers : [];
    const variantOffers: NotinoVariantOffer[] = [];

    for (const offer of offers) {
      if (!offer?.url) {
        continue;
      }

      const variantId = this.extractIdFromUrl(offer.url, /\/p-(\d+)/);
      if (!variantId) {
        continue;
      }

      let variantUrl: URL;
      try {
        variantUrl = new URL(offer.url, pageUrl);
      } catch {
        continue;
      }

      const offerName = decodeHtmlEntities(offer.name ?? baseName);
      const label = this.extractVariantLabel(offerName, baseName);

      variantOffers.push({
        id: variantId,
        label,
        link: variantUrl.toString(),
        name: offerName,
        price: offer.price !== undefined ? Number(offer.price) : undefined,
        availability: offer.availability,
        image: offer.image ?? fallbackImage,
      });
    }

    return variantOffers;
  }

  private buildVariantOptions(
    variantOffers: NotinoVariantOffer[],
    currentVariantId: string | null,
    baseName: string,
    brand: string,
    fallbackImage?: string,
  ): ParsedProductOption[] {
    return variantOffers.map((variantOffer, index) => ({
      optionId: variantOffer.id,
      label: variantOffer.label,
      isDefault: currentVariantId
        ? currentVariantId === variantOffer.id
        : index === 0,
      offers: [
        {
          name: variantOffer.name,
          brand,
          price: variantOffer.price,
          inStock: this.normalizeInStockParam(variantOffer.availability),
          image:
            this.formatImageUrl(variantOffer.image ?? fallbackImage) ??
            undefined,
          link: variantOffer.link,
          storeName: this.storeName,
          variantId: variantOffer.id,
          options: this.inferVariantOptions(variantOffer.label),
        } satisfies ParsedProduct,
      ],
    }));
  }

  private mapProduct(
    data: any,
    link: string,
  ): ParsedStoreProduct | null {
    if (!data?.name || !data?.brand?.name) {
      return null;
    }

    const offers = Array.isArray(data?.offers) ? data.offers : [];
    if (offers.length === 0) {
      return null;
    }

    const variantId = this.extractIdFromUrl(link, /\/p-(\d+)/);
    const baseName = decodeHtmlEntities(data.name);
    const brand = decodeHtmlEntities(data.brand.name);
    const fallbackImage = this.formatImageUrl(data.image?.[0]) ?? undefined;
    const variantOffers = this.buildVariantOffers(
      data,
      link,
      baseName,
      brand,
      fallbackImage,
    );

    if (variantOffers.length === 0) {
      return null;
    }

    const options = this.buildVariantOptions(
      variantOffers,
      variantId,
      baseName,
      brand,
      fallbackImage,
    );

    if (options.length === 1) {
      const offer = options[0].offers[0];
      return { ...offer, baseName };
    }

    const currentVariantOffer = variantId
      ? variantOffers.find((variantOffer) => variantOffer.id === variantId)
      : variantOffers[0];

    return {
      name: decodeHtmlEntities(currentVariantOffer?.name ?? data.name),
      baseName,
      brand,
      price: currentVariantOffer?.price,
      inStock: this.normalizeInStockParam(currentVariantOffer?.availability),
      image:
        this.formatImageUrl(currentVariantOffer?.image ?? fallbackImage) ??
        undefined,
      link,
      storeName: this.storeName,
      variantId: variantId ?? undefined,
      options: currentVariantOffer
        ? this.inferVariantOptions(currentVariantOffer.label)
        : undefined,
      variants: options,
    };
  }

  protected async fetchByLink(link: string): Promise<ParsedStoreProduct | null> {
    for (let attempt = 1; attempt <= 3; attempt++) {
      try {
        const { body } = await gotScraping({
          url: link,
          headerGeneratorOptions: {
            browsers: ["chrome"],
            operatingSystems: ["windows"],
            locales: ["uk-UA"],
          },
        });

        const data = this.extractLdJson(
          body,
          (p) => p?.["@type"] === "Product",
        );
        if (!data) throw new Error();

        const product = this.mapProduct(data, link);
        if (!product) throw new Error();

        return product;
      } catch (error) {
        if (attempt === 3) return null;
        await new Promise((resolve) => setTimeout(resolve, 1000));
      }
    }
    return null;
  }

  protected async fetchByNameAndBrand(
    searchProductName: string,
    searchProductBrand: string,
  ): Promise<ParsedStoreProduct | null> {
    let searchBody: string | null = null;
    for (let attempt = 1; attempt <= 3; attempt++) {
      try {
        const { body } = await gotScraping({
          url: this.notinoSearchUrl + searchProductName,
        });
        const searchResult = this.extractLdJson(
          body,
          (p) => p?.description === "підсумок пошуку",
        );
        if (!searchResult) throw new Error();

        searchBody = body;
        break;
      } catch (error) {
        if (attempt === 3) return null;
        await new Promise((resolve) => setTimeout(resolve, 1000));
      }
    }

    if (!searchBody) return null;
    const searchResult = this.extractLdJson(
      searchBody,
      (p) => p?.description === "підсумок пошуку",
    );
    const searchEntities = Array.isArray(searchResult?.mainEntity)
      ? searchResult.mainEntity
      : [];

    let bestProductUrl: string | null = null;
    let bestScore = 0;
    let bestDistance = Number.POSITIVE_INFINITY;

    for (const entity of searchEntities) {
      const entityName = entity?.name;
      const entityUrl = entity?.offers?.url;

      if (!entityName || !entityUrl) {
        continue;
      }

      if (!simplifyString(entityName).includes(simplifyString(searchProductBrand))) {
        continue;
      }

      const score = productNamesSimilarityScore(
        searchProductName,
        entityName,
        searchProductBrand,
        searchProductBrand,
      );

      // Ties are common because a query that is a subset of a candidate name
      // still scores 100. Among equal scores prefer the candidate with the
      // smallest symmetric token difference, so an exact product line beats a
      // more specific one ("Eternity For Women" over "... Moment") regardless
      // of search-result order.
      const distance = tokenSetDistance(searchProductName, entityName);

      if (score > bestScore || (score === bestScore && distance < bestDistance)) {
        bestScore = score;
        bestDistance = distance;
        bestProductUrl = entityUrl;
      }
    }

    if (!bestProductUrl || bestScore <= 90) {
      return null;
    }

    const product = await this.fetchByLink(bestProductUrl);
    if (!product) return null;

    if (
      !this.validateMatch(
        searchProductName,
        searchProductBrand,
        product.baseName ?? product.name,
        product.brand,
      )
    ) {
      return null;
    }

    return product;
  }
}
