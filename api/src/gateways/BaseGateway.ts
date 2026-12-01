import { StoreName } from "@api/types/Enums.js";

export interface PriceDropItem {
  name: string;
  oldPrice?: number;
  newPrice?: number;
  image?: string;
  link: string;
  storeName: StoreName;
}

export interface BackInStockItem {
  name: string;
  image?: string;
  link: string;
  storeName: StoreName;
}

export interface BaseGateway {
    sendPriceDropNotification(channelAccountId: number, item: PriceDropItem, batchId: string): Promise<void>;
    sendPriceDropSummary(channelAccountId: number, count: number, batchId: string): Promise<void>;
    sendBackInStockNotification(channelAccountId: number, item: BackInStockItem, batchId: string): Promise<void>;
    sendBackInStockSummary(channelAccountId: number, count: number, batchId: string): Promise<void>;
    generateBindingLink(userUuid: string): string;
}
