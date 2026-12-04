export interface UserInfo {
    email: string,
    name?: string,
    telegramAccountId?: number | null;
    notifyPriceDrop?: boolean;
    notifyBackInStock?: boolean;
}