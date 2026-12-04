import axios from "axios";
import { BaseParser } from "@api/parsers/BaseParser.js";
import { ParsedProduct, ParsedStoreProduct, ParsedVariant, VariantOptions } from "@api/types/ProductTypes.js";
import { StoreName } from "@api/types/Enums.js";
import { productNamesSimilarityScore, simplifyString, tokenSetDistance, wordCount } from "@api/parsers/utils/stringUtils.js";
import { MakeupByLinkResponse, MakeupProduct, MakeupSearchResponse, MakeupVariant } from "@api/parsers/types/MakeupApi.js";

export class MakeupUAParser extends BaseParser {
    readonly storeName = StoreName.Makeup;

    private readonly makeupApiUrl: string = 'https://makeup.com.ua/shop/v1/products/';
    private readonly makeupApiSearchUrl: string = 'https://makeup.com.ua/shop/v1/search/products/';
    private readonly makeupUrl: string = 'https://makeup.com.ua/ua/product/';

    private titleOrSubtitle(title: string, subTitle: string, brand: string): string {
        const simplifiedSubTitle = simplifyString(subTitle);
        const simplifiedBrand = simplifyString(brand);

        if (simplifiedSubTitle.includes(simplifiedBrand) && wordCount(simplifiedSubTitle) > wordCount(simplifiedBrand)) {
            return subTitle;
        } else {
            return title;
        }
    }

    private inferVariantOptions(variant: MakeupVariant): VariantOptions {
        const title = variant.title.trim();
        const type = (variant.type ?? '').toLowerCase();
        const warehouse = variant.region === 'eu' || String(variant.id).endsWith('_3')
            ? 'eu'
            : 'ua';

        if (type.includes('color') || type.includes('shade')) {
            return { warehouse, shade: title };
        }

        if (type.includes('size') || type.includes('volume')) {
            return { warehouse, size: title };
        }

        if (/\d/.test(title) && /(мл|мл\.|г|гр|g|ml)/i.test(title)) {
            return { warehouse, size: title };
        }

        return { warehouse, shade: title };
    }

    private buildVariants(data: MakeupProduct): ParsedVariant[] {
        const allVariants = [
            ...(data.variants ?? []),
            ...(data.notAvailableVariants ?? []),
        ];

        // The same shade/size is sold from two warehouses: UA (id as-is) and
        // EU (id with the `_3` suffix). Group both under one variant keyed by
        // the UA id, so the picker shows one entry and offers carry the
        // warehouse-specific ids.
        const groupedVariants = new Map<string, MakeupVariant[]>();

        for (const variant of allVariants) {
            const variantId = String(variant.id).replace(/_3$/, '');
            const warehouseVariants = groupedVariants.get(variantId) ?? [];
            warehouseVariants.push(variant);
            groupedVariants.set(variantId, warehouseVariants);
        }

        const defaultVariantId = data.defaultVariant
            ? String(data.defaultVariant.id).replace(/_3$/, '')
            : undefined;

        const variants: ParsedVariant[] = [];

        for (const [variantId, warehouseVariants] of groupedVariants.entries()) {
            const sortedVariants = [...warehouseVariants].sort((left, right) => {
                const leftIsEu = left.region === 'eu' || String(left.id).endsWith('_3');
                const rightIsEu = right.region === 'eu' || String(right.id).endsWith('_3');

                if (leftIsEu === rightIsEu) {
                    return 0;
                }

                return leftIsEu ? 1 : -1;
            });

            const offers: ParsedProduct[] = sortedVariants.map((variant) => ({
                name: variant.meta?.name ?? `${data.title} ${variant.title}`,
                brand: data.brand.title,
                price: variant.price?.current || undefined,
                inStock: variant.inStock,
                image: variant.media?.sizes?.sm?.url
                    ?? variant.media?.sizes?.sm?.thumbnail
                    ?? data.meta?.image
                    ?? undefined,
                link: `${this.makeupUrl}${data.id}/`,
                storeName: this.storeName,
                variantId: String(variant.id),
                options: this.inferVariantOptions(variant),
            }));

            variants.push({
                variantId,
                label: sortedVariants[0]?.title ?? variantId,
                isDefault: defaultVariantId
                    ? defaultVariantId === variantId
                    : variants.length === 0,
                offers,
            });
        }

        return variants;
    }

    private mapProduct(data: MakeupByLinkResponse, link: string): ParsedStoreProduct {
        const baseName = this.titleOrSubtitle(data.title, data.subTitle, data.brand.title);
        const variants = this.buildVariants(data);

        return {
            name: baseName,
            baseName,
            brand: data.brand.title,
            price: data.price?.current || undefined,
            inStock: data.inStock,
            image: data.meta?.image ?? data.media?.[0]?.sizes?.sm?.thumbnail ?? undefined,
            link,
            storeName: this.storeName,
            variantId: String(data.id),
            variants: variants.length > 0 ? variants : undefined,
        };
    }

    protected async fetchByLink(link: string): Promise<ParsedStoreProduct | null> {
        const productId = this.extractIdFromUrl(link, /\/product\/(\d+)/);
        if (!productId) {
            return null;
        }

        const apiLink = this.makeupApiUrl + productId;
        const response = await axios.get<MakeupByLinkResponse>(apiLink, {
            headers: { 'accept-language': 'uk' },
        });
        const data = response.data;

        if (!data) return null;

        return this.mapProduct(data, link);
    }

    protected async fetchByNameAndBrand(searchProductName: string, searchProductBrand: string): Promise<ParsedStoreProduct | null> {
        const cleanSearchProductName = simplifyString(searchProductName);

        const response = await axios.get<MakeupSearchResponse>(this.makeupApiSearchUrl, {
            params: { query: cleanSearchProductName },
            headers: { 'accept-language': 'uk' },
        });

        const responseData = response.data.products;
        if (!responseData) return null;

        let bestProductId: number | null = null;
        let bestScore = 0;
        let bestDistance = Number.POSITIVE_INFINITY;

        for (const product of responseData) {
            if (product.type !== 'product') continue;
            if (/набір|gift set|trio|duo/i.test(product.subTitle ?? '')) continue;

            const productName = this.titleOrSubtitle(product.title, product.subTitle, product.brand.title);
            const score = productNamesSimilarityScore(
                searchProductName,
                productName,
                searchProductBrand,
                product.brand.title,
            );

            // Ties are common because a query that is a subset of a candidate
            // name still scores 100. Among equal scores prefer the candidate
            // with the smallest symmetric token difference, so an exact
            // product line beats a more specific one regardless of
            // search-result order.
            const distance = tokenSetDistance(searchProductName, productName);

            if (score > bestScore || (score === bestScore && distance < bestDistance)) {
                bestScore = score;
                bestDistance = distance;
                bestProductId = product.id;
            }
        }

        if (bestProductId === null || bestScore <= 90) {
            return null;
        }

        return await this.fetchByLink(`${this.makeupUrl}${bestProductId}/`);
    }
}
