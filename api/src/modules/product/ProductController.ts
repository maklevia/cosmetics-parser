import { ProductService } from "@api/modules/product/ProductService.js";
import { Request, Response } from "express";
import { getAuthUser } from "@api/middlewares/authMiddleware.js";
import { ValidationError } from "@api/errors/AppError.js";
import { StoreName } from "@api/types/Enums.js";

export class ProductController {
  private productService: ProductService;
  constructor() {
    this.productService = new ProductService();
  }

  getCollection = async (req: Request, res: Response) => {
    const userId: number = getAuthUser(res).userId;
    const page = Math.max(parseInt(req.query.page as string, 10) || 1, 1);
    const limit = Math.min(Math.max(parseInt(req.query.limit as string, 10) || 8, 1), 50);
    const offset = (page - 1) * limit;

    const { products, totalCount } = await this.productService.getCollection(
      userId,
      limit,
      offset,
    );

    res.status(200).json({ collection: products, totalCount });
  };

  getProductStoreRecords = async (req: Request, res: Response) => {
    const productId: number = parseInt(req.params.productId, 10);

    if (isNaN(productId)) {
        throw new ValidationError("Invalid product ID");
    }

    const userId: number = getAuthUser(res).userId;
    const { storeRecords, notificationSettings } =
      await this.productService.getProductStoreRecords(productId, userId);
    res
      .status(200)
      .json({
        message: `Got product details for product ${productId}`,
        storeRecords,
        notificationSettings,
      });
  };

  updateProductNotifications = async (req: Request, res: Response) => {
    const productId: number = parseInt(req.params.productId, 10);

    if (isNaN(productId)) {
      throw new ValidationError("Invalid product ID");
    }

    const userId: number = getAuthUser(res).userId;
    const { notifyPriceDrop, notifyBackInStock } = req.body;

    const settings: { notifyOnPriceDrop?: boolean; notifyBackInStock?: boolean } = {};
    if (typeof notifyPriceDrop === 'boolean') {
      settings.notifyOnPriceDrop = notifyPriceDrop;
    }
    if (typeof notifyBackInStock === 'boolean') {
      settings.notifyBackInStock = notifyBackInStock;
    }

    if (Object.keys(settings).length === 0) {
      throw new ValidationError('At least one notification setting is required');
    }

    await this.productService.updateProductNotificationSettings(
      userId,
      productId,
      settings,
    );

    res.status(200).json({ message: 'Product notification settings updated successfully' });
  };

  deleteProductFromCollection = async (req: Request, res: Response) => {
    const productId: number = parseInt(req.params.productId, 10);

    if (isNaN(productId)) {
      throw new ValidationError("Invalid product ID");
    }

    const userId: number = getAuthUser(res).userId;

    await this.productService.deleteProductFromCollection(userId, productId);
    res.status(204).json({ message: "Product deleted successfully" });
  };

  parse = async (req: Request, res: Response) => {
      const productLink: string = req.body.url;
      const variantId: string | undefined = req.body.variantId;

      if (!productLink || typeof productLink !== 'string') {
        throw new ValidationError("Product URL is required");
      }

      if (variantId !== undefined && typeof variantId !== 'string') {
        throw new ValidationError("Variant ID must be a string");
      }

      const userId: number = getAuthUser(res).userId;
      const result = await this.productService.parse(productLink, variantId, userId);

      return res.status(200).json(result);
  };

  addProduct = async (req: Request, res: Response) => {
      const userId: number = getAuthUser(res).userId;
      const productId: number = req.body.productId;
      
      await this.productService.addProductToUsersCollection(userId, productId);

      res.status(201).json({ message: "Product created successfully" });
  };

  replaceStoreRecord = async (req: Request, res: Response) => {
      const productId: number = parseInt(req.params.productId, 10);
      const recordId: number = parseInt(req.params.recordId, 10);

      if (isNaN(productId) || isNaN(recordId)) {
        throw new ValidationError("Invalid product or record ID");
      }

      const userId: number = getAuthUser(res).userId;
      const { customUrl, variantId } = req.body;

      if (!customUrl || typeof customUrl !== 'string') {
        throw new ValidationError("Custom URL is required");
      }

      if (variantId !== undefined && typeof variantId !== 'string') {
        throw new ValidationError("Variant ID must be a string");
      }

      const result = await this.productService.replaceStoreRecord(
        userId,
        productId,
        recordId,
        customUrl,
        variantId,
      );

      res.status(200).json(result);
  };

  removeStoreRecordOverride = async (req: Request, res: Response) => {
      const productId: number = parseInt(req.params.productId, 10);
      const recordId: number = parseInt(req.params.recordId, 10);

      if (isNaN(productId) || isNaN(recordId)) {
        throw new ValidationError("Invalid product or record ID");
      }

      const userId: number = getAuthUser(res).userId;

      await this.productService.removeStoreRecordOverride(userId, productId, recordId);

      res.status(200).json({ message: "Store record override removed" });
  };

  addCustomLinkRecord = async (req: Request, res: Response) => {
      const productId: number = parseInt(req.params.productId, 10);

      if (isNaN(productId)) {
        throw new ValidationError("Invalid product ID");
      }

      const userId: number = getAuthUser(res).userId;
      const { customUrl, variantId } = req.body;

      if (!customUrl || typeof customUrl !== 'string') {
        throw new ValidationError("Custom URL is required");
      }

      if (variantId !== undefined && typeof variantId !== 'string') {
        throw new ValidationError("Variant ID must be a string");
      }

      const result = await this.productService.addCustomLinkRecord(
        userId,
        productId,
        customUrl,
        variantId,
      );

      res.status(201).json(result);
  };

  removeCustomLinkRecord = async (req: Request, res: Response) => {
      const productId: number = parseInt(req.params.productId, 10);
      const storeName = req.params.storeName as StoreName;

      if (isNaN(productId) || !Object.values(StoreName).includes(storeName)) {
        throw new ValidationError("Invalid product ID or store name");
      }

      const userId: number = getAuthUser(res).userId;

      await this.productService.removeCustomLinkRecord(userId, productId, storeName);

      res.status(200).json({ message: "Custom store record removed" });
  };
}
