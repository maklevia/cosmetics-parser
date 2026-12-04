import { token_set_ratio } from 'fuzzball'

/**
 * Simplifies string by removing accents and lower casing it to optimize search
 * Example: L'Oréal  will be returned as l'oreal 
 */
export function simplifyString(str: string): string {
    const simplifiedString = str
    .normalize("NFD") 
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase();

    return simplifiedString;
}

export function wordCount(str: string): number {
    const count = str.split(' ').length;
    return count;
    
}

/**
 * Normalizes a variant value for cross-store comparison.
 *
 * The normalizer keeps decimal separators, removes punctuation that stores use
 * differently (`-`, `/`, `№`, etc.), strips insignificant leading zeros, and
 * maps Cyrillic units to Latin ones.
 *
 * Examples:
 * - "3 - sweet" and "3 sweet" both become "3 sweet"
 * - "03 Sweet" becomes "3 sweet"
 * - "100 мл" and "100ml" both become "100ml"
 */
export function normalizeVariantValue(value: string): string {
    const normalizedValue = simplifyString(value)
        .replace(/(\d),(\d)/g, '$1.$2')
        .replace(/мл\./g, 'ml')
        .replace(/гр\./g, 'g')
        .replace(/мл/g, 'ml')
        .replace(/гр/g, 'g')
        .replace(/г/g, 'g')
        .replace(/[^\p{L}\p{N}.]+/gu, ' ')
        .replace(/\.{2,}/g, '.')
        .trim();

    return normalizedValue
        .split(/\s+/)
        .filter(Boolean)
        .map((token) => (/^\d+$/.test(token) ? token.replace(/^0+(?=\d)/, '') : token))
        .join(' ')
        .replace(/(\d)\s+(ml|g)(?!\p{L})/gu, '$1$2');
}

/**
 * Compares two shade/size values after normalization.
 *
 * Exact normalized equality is preferred. When values are close but not
 * identical (for example "Cafe Mocha" vs "Café Mocha"), a high token-set
 * similarity score is used as a fallback. Extra tokens are tolerated (for
 * example "60 Cocoa Bliss" vs "Cocoa Bliss"), because stores label the same
 * shade differently.
 */
export function variantValuesMatch(value1: string, value2: string): boolean {
    const normalizedValue1 = normalizeVariantValue(value1);
    const normalizedValue2 = normalizeVariantValue(value2);

    if (!normalizedValue1 || !normalizedValue2) {
        return false;
    }

    if (normalizedValue1 === normalizedValue2) {
        return true;
    }

    return token_set_ratio(normalizedValue1, normalizedValue2) >= 90;
}

/**
 * Compares a selected shade/size value against a full product name.
 *
 * Used when a store offer has no structured variant value, so the name is the
 * only evidence. The selected value's tokens are expected to appear inside a
 * much longer name, so the subset guard from variantValuesMatch must not
 * apply here.
 */
export function variantValueMatchesName(value: string, name: string): boolean {
    const normalizedValue = normalizeVariantValue(value);
    const normalizedName = normalizeVariantValue(name);

    if (!normalizedValue || !normalizedName) {
        return false;
    }

    return token_set_ratio(normalizedValue, normalizedName) >= 90;
}

function checkStringSimilarity(str1: string, str2: string): boolean {
    str1 = simplifyString(str1);
    str2 = simplifyString(str2);
    const stringSimilarityCoef: number  = token_set_ratio(str1, str2);

    if (stringSimilarityCoef > 90) {
        return true;
    } else {
        return false;
    }
}

export function checkProductNamesSimilarity(productName1: string, productName2: string, brandName1: string, brandName2: string): boolean {
    const brandSimilarity: boolean = checkStringSimilarity(brandName1, brandName2);
    if (!brandSimilarity) {
        return false;
    }

    const nameSimilarity: boolean = checkStringSimilarity(productName1, productName2);
    if (!nameSimilarity) {
        return false;
    }

    return true;
}

const CATEGORY_SUFFIXES = [
    'парфумована вода жіноча',
    'парфумована вода чоловіча',
    'парфюмерна вода жіноча',
    'парфюмерна вода чоловіча',
    'туалетна вода жіноча',
    'туалетна вода чоловіча',
    'парфумована вода',
    'парфюмерна вода',
    'туалетна вода',
    'помада для губ',
];

/**
 * Removes trailing store-specific category words from a product name.
 * Example: "CK Eternity for Women Парфумована вода жіноча" becomes
 * "CK Eternity for Women".
 */
export function stripCategorySuffix(productName: string): string {
    const simplifiedName = simplifyString(productName);

    for (const suffix of CATEGORY_SUFFIXES) {
        if (simplifiedName.endsWith(suffix)) {
            return productName
                .slice(0, productName.length - suffix.length)
                .trim();
        }
    }

    return productName;
}

/**
 * Counts tokens that appear in only one of the two names (symmetric token-set
 * difference). Used to break similarity-score ties during store searches:
 * among equally scoring candidates, the one with fewer extra or missing
 * tokens is the closer product (an exact line beats a more specific one, for
 * example "Eternity For Women" over "Eternity For Women Moment").
 */
export function tokenSetDistance(name1: string, name2: string): number {
    const tokens1 = new Set(simplifyString(name1).split(/\s+/).filter(Boolean));
    const tokens2 = new Set(simplifyString(name2).split(/\s+/).filter(Boolean));

    let distance = 0;
    for (const token of tokens1) {
        if (!tokens2.has(token)) distance++;
    }
    for (const token of tokens2) {
        if (!tokens1.has(token)) distance++;
    }

    return distance;
}

/**
 * Returns a 0-100 similarity score for two products.
 * Returns 0 when brands do not match.
 */
export function productNamesSimilarityScore(productName1: string, productName2: string, brandName1: string, brandName2: string): number {
    const brandScore: number = token_set_ratio(
        simplifyString(brandName1),
        simplifyString(brandName2),
    );

    if (brandScore <= 90) {
        return 0;
    }

    return token_set_ratio(
        simplifyString(productName1),
        simplifyString(productName2),
    );
}
