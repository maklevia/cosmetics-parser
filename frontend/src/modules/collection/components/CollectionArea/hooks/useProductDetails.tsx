import { api } from "@fe/config/api"
import type { ParsedProducts } from "@fe/modules/collection/components/ParseForm/types/parsedProduct";
import type { StoreName } from "@fe/types/store.typedefs";
import { useState, useCallback } from "react";
import { isAxiosError } from "axios";
import { toaster } from "@fe/components/ui/toaster";

export interface ProductNotificationSettings {
    notifyPriceDrop: boolean;
    notifyBackInStock: boolean;
}

interface HookOutput {
    isLoading: boolean;
    productDetails: ParsedProducts | undefined;
    notificationSettings: ProductNotificationSettings | null;
    showDetails: (productId: number) => Promise<void>;
    updateNotificationSettings: (
        productId: number,
        patch: Partial<ProductNotificationSettings>,
    ) => Promise<void>;
    removeRecordOverride: (productId: number, recordId: number) => Promise<void>;
    removeCustomRecord: (productId: number, storeName: StoreName) => Promise<void>;
}

export function useProductDetails(): HookOutput {
    const [productDetails, setProductDetails] = useState<ParsedProducts>();
    const [notificationSettings, setNotificationSettings] = useState<ProductNotificationSettings | null>(null);
    const [isLoading, setIsLoading] = useState(false)

    const showDetails = useCallback(async (productId: number) => {
        try {
            setIsLoading(true)
            const response = await api.get(`/product/${productId}/details`);
            const fetchedDetails: ParsedProducts = response.data.storeRecords;
            setProductDetails(fetchedDetails);
            setNotificationSettings(response.data.notificationSettings ?? null);
        } catch (error) {
            if (isAxiosError(error) && error.response && error.response.status < 500) {
                toaster.error({ title: "Failed to load product details" });
            }
        } finally {
            setIsLoading(false)
        }
    }, []);

    const updateNotificationSettings = useCallback(
        async (productId: number, patch: Partial<ProductNotificationSettings>) => {
            try {
                await api.patch(`/product/${productId}/notifications`, patch);
                setNotificationSettings((prev) =>
                    prev ? { ...prev, ...patch } : prev,
                );
            } catch {
                toaster.error({ title: "Failed to update notification settings" });
            }
        },
        [],
    );

    const removeRecordOverride = useCallback(
        async (productId: number, recordId: number) => {
            try {
                await api.delete(`/product/${productId}/records/${recordId}/override`);
            } catch {
                toaster.error({ title: "Failed to revert the store record" });
                return;
            }
            await showDetails(productId);
        },
        [showDetails],
    );

    const removeCustomRecord = useCallback(
        async (productId: number, storeName: StoreName) => {
            try {
                await api.delete(`/product/${productId}/custom-link/${storeName}`);
            } catch {
                toaster.error({ title: "Failed to remove the custom record" });
                return;
            }
            await showDetails(productId);
        },
        [showDetails],
    );

    return {isLoading, productDetails, notificationSettings, showDetails, updateNotificationSettings, removeRecordOverride, removeCustomRecord}
}
