import { NotificationRepository } from "@api/modules/notification/NotificationRepository.js";
import { getAllGateways } from "@api/gateways/getGateway.js";
import { ChannelNotificationError } from "@api/errors/ChannelErrors.js";
import { ChannelName } from "@api/types/Enums.js";
import { formatStoreName } from "@api/utils/formatStoreName.js";
import { ChannelRepository } from "@api/modules/channel/ChannelRepository.js";
import { AppError } from "@api/errors/AppError.js";
import { BackInStockInfo, PendingBackInStockData, PendingNotifData, PriceDropDInfo } from "@api/types/NotificationTypes.js";
import crypto from "crypto";

const notifRepository = new NotificationRepository();
const channelRepository = new ChannelRepository();
const gateways = getAllGateways();

export class NotificationCron {
  async sendNotifications(): Promise<void> {
    try {
      console.log("Starting to send notifications");
      const notifData = await notifRepository.getPendingNotificationsData();
      const processedQueueIds: number[] = [];

      for (const user of notifData) {
        await this.processUserNotifications(user, processedQueueIds);
      }

      if (processedQueueIds.length > 0) {
        await notifRepository.updatePriceDropQueue(processedQueueIds);
      }

      const backInStockData = await notifRepository.getPendingBackInStockData();
      const processedBackInStockIds: number[] = [];

      for (const user of backInStockData) {
        await this.processUserBackInStockNotifications(
          user,
          processedBackInStockIds,
        );
      }

      if (processedBackInStockIds.length > 0) {
        await notifRepository.updateBackInStockQueue(processedBackInStockIds);
      }
      console.log("Finished to send notifications");
    } catch (error) {
      if (!(error instanceof AppError)) {
        console.log("API: CronNotifService error: ", error);
      }
    }
  }

  private async processUserNotifications(user: PendingNotifData, processedQueueIds: number[]): Promise<void> {
    const channelAccountIds: Partial<Record<ChannelName, number | null>> = {
      [ChannelName.Telegram]: user.telegramAccountId,
    };
    const failedChannels = new Set<ChannelName>();

    const batchId = crypto.randomBytes(8).toString("hex");

    for (const priceDropData of user.priceDropsData) {
      await this.createInAppNotification(user.userId, priceDropData);
      processedQueueIds.push(priceDropData.queueId);
    }

    // Assign batch_id to all queue items for this user
    const queueIds = user.priceDropsData.map(d => d.queueId);
    await notifRepository.assignBatchId(queueIds, batchId);

    if (user.priceDropsData.length === 1) {
      await this.dispatchNotificationToGateways(user.userId, user.priceDropsData[0], channelAccountIds, failedChannels, batchId);
    } else if (user.priceDropsData.length > 1) {
      await this.dispatchSummaryToGateways(user.userId, user.priceDropsData.length, channelAccountIds, failedChannels, batchId);
    }
  }

  private async processUserBackInStockNotifications(
    user: PendingBackInStockData,
    processedQueueIds: number[],
  ): Promise<void> {
    const channelAccountIds: Partial<Record<ChannelName, number | null>> = {
      [ChannelName.Telegram]: user.telegramAccountId,
    };
    const failedChannels = new Set<ChannelName>();

    const batchId = crypto.randomBytes(8).toString("hex");

    for (const backInStockData of user.backInStockData) {
      await this.createInAppBackInStockNotification(user.userId, backInStockData);
      processedQueueIds.push(backInStockData.queueId);
    }

    // Assign batch_id to all queue items for this user
    const queueIds = user.backInStockData.map(d => d.queueId);
    await notifRepository.assignBackInStockBatchId(queueIds, batchId);

    if (user.backInStockData.length === 1) {
      await this.dispatchBackInStockToGateways(user.userId, user.backInStockData[0], channelAccountIds, failedChannels, batchId);
    } else if (user.backInStockData.length > 1) {
      await this.dispatchBackInStockSummaryToGateways(user.userId, user.backInStockData.length, channelAccountIds, failedChannels, batchId);
    }
  }

  private async createInAppBackInStockNotification(userId: number, backInStockData: BackInStockInfo): Promise<void> {
    const title = "✅ Back in Stock";
    const message = `${backInStockData.productName} is back in stock at ${formatStoreName(backInStockData.storeName)}`;
    await notifRepository.createUserNotification(
      userId,
      title,
      message,
      backInStockData.productId,
      backInStockData?.image,
    );
  }

  private async dispatchBackInStockToGateways(
    userId: number,
    backInStockData: BackInStockInfo,
    channelAccountIds: Partial<Record<ChannelName, number | null>>,
    failedChannels: Set<ChannelName>,
    batchId: string,
  ): Promise<void> {
    for (const [channelName, gateway] of gateways) {
      const accountId = channelAccountIds[channelName];
      if (!accountId || failedChannels.has(channelName)) continue;

      try {
        await gateway.sendBackInStockNotification(accountId, {
          name: backInStockData.productName,
          link: backInStockData.productLink,
          image: backInStockData.image,
          storeName: backInStockData.storeName,
        }, batchId);
      } catch (error) {
        await this.handleGatewayError(error, userId, channelName, failedChannels);
      }
    }
  }

  private async dispatchBackInStockSummaryToGateways(
    userId: number,
    count: number,
    channelAccountIds: Partial<Record<ChannelName, number | null>>,
    failedChannels: Set<ChannelName>,
    batchId: string,
  ): Promise<void> {
    for (const [channelName, gateway] of gateways) {
      const accountId = channelAccountIds[channelName];
      if (!accountId || failedChannels.has(channelName)) continue;

      try {
        await gateway.sendBackInStockSummary(accountId, count, batchId);
      } catch (error) {
        await this.handleGatewayError(error, userId, channelName, failedChannels);
      }
    }
  }

  private async createInAppNotification(userId: number, priceDropData: PriceDropDInfo): Promise<void> {
    const title = "🚨 Price Drop";
    const message = this.getNotifMessage(
      priceDropData.productName,
      priceDropData.oldPrice,
      priceDropData.newPrice,
    );
    await notifRepository.createUserNotification(
      userId,
      title,
      message,
      priceDropData.productId,
      priceDropData?.image,
    );
  }

  private async dispatchNotificationToGateways(
    userId: number,
    priceDropData: PriceDropDInfo,
    channelAccountIds: Partial<Record<ChannelName, number | null>>,
    failedChannels: Set<ChannelName>,
    batchId: string,
  ): Promise<void> {
    for (const [channelName, gateway] of gateways) {
      const accountId = channelAccountIds[channelName];
      if (!accountId || failedChannels.has(channelName)) continue;

      try {
        await gateway.sendPriceDropNotification(accountId, {
          name: priceDropData.productName,
          oldPrice: priceDropData.oldPrice,
          newPrice: priceDropData.newPrice,
          link: priceDropData.productLink,
          image: priceDropData.image,
          storeName: priceDropData.storeName,
        }, batchId);
      } catch (error) {
        await this.handleGatewayError(error, userId, channelName, failedChannels);
      }
    }
  }

  private async dispatchSummaryToGateways(
    userId: number,
    count: number,
    channelAccountIds: Partial<Record<ChannelName, number | null>>,
    failedChannels: Set<ChannelName>,
    batchId: string,
  ): Promise<void> {
    for (const [channelName, gateway] of gateways) {
      const accountId = channelAccountIds[channelName];
      if (!accountId || failedChannels.has(channelName)) continue;

      try {
        await gateway.sendPriceDropSummary(accountId, count, batchId);
      } catch (error) {
        await this.handleGatewayError(error, userId, channelName, failedChannels);
      }
    }
  }

  private async handleGatewayError(
    error: any,
    userId: number,
    channelName: ChannelName,
    failedChannels: Set<ChannelName>
  ): Promise<void> {
    if (error instanceof ChannelNotificationError) {
      failedChannels.add(channelName);
      await channelRepository.disconnectChannelAccount(userId, channelName);
      await notifRepository.createUserNotification(
        userId,
        "⚠️ Telegram Disconnected",
        "Your Telegram bot was disconnected. Reconnect anytime from your profile.",
      );
    }
    console.error(`Failed to send ${channelName} notification to user ${userId}:`, error);
  }

  private getNotifMessage(
    productName: string,
    oldPrice: number,
    newPrice: number,
  ): string {
    return `${productName}: ${oldPrice} -> ${newPrice}`;
  }

  async clearOldRecords(): Promise<void> {
    try {
      await notifRepository.clearOldRecords();
    } catch (error) {
      if (!(error instanceof AppError)) {
        console.log(
          "API Cron: Error clearing up old db records (price queue and notifications)",
        );
      }
    }
  }
}
