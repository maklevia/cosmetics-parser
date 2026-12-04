import { ProductController } from "@api/modules/product/ProductController.js";
import { authMiddleware } from "@api/middlewares/authMiddleware.js";
import { parseLimiter } from "@api/middlewares/rateLimiters.js";
import { Router } from "express";

export const productRoutes = Router();

const productController = new ProductController();

productRoutes.get('/collection', authMiddleware, productController.getCollection);
productRoutes.post('/parse', authMiddleware, parseLimiter, productController.parse);
productRoutes.post('/add-product-to-collection', authMiddleware, productController.addProduct);
productRoutes.get('/:productId/details', authMiddleware, productController.getProductStoreRecords);
productRoutes.patch('/:productId/notifications', authMiddleware, productController.updateProductNotifications);
productRoutes.delete('/:productId/delete', authMiddleware, productController.deleteProductFromCollection);
productRoutes.put('/:productId/records/:recordId/custom-link', authMiddleware, parseLimiter, productController.replaceStoreRecord);
productRoutes.delete('/:productId/records/:recordId/custom-link', authMiddleware, productController.removeCustomLinkRecord);
productRoutes.post('/:productId/custom-link', authMiddleware, parseLimiter, productController.addCustomLinkRecord);
