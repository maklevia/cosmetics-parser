import express from "express";
import cors from "cors";
import helmet from "helmet";
import { authRoutes } from "@api/modules/auth/authRoutes.js";
import cookieParser from "cookie-parser";
import { authMiddleware } from "@api/middlewares/authMiddleware.js";
import { getEnvOrThrow } from "@api/utils/getEnvOrThrow.js";
import { productRoutes } from "@api/modules/product/productRoutes.js";
import { setupCronJobs } from "@api/cron/index.js";
import { notificationRoutes } from "@api/modules/notification/notificationRoutes.js";
import { channelRoutes } from "@api/modules/channel/channelRoutes.js";
import { userRoutes } from "@api/modules/user/userRoutes.js";
import "@api/config/index.js";
import { errorMiddleware } from "@api/middlewares/errorMiddleware.js";
import {
  budgetLimiter,
  perIpLimiter,
} from "@api/middlewares/rateLimiters.js";
import { AppDataSource } from "@api/config/data-source.js";

const app = express();
app.disable("x-powered-by");
app.set("trust proxy", 1);
const port = getEnvOrThrow('API_PORT');

setupCronJobs();

const corsOptions = {
  origin: [getEnvOrThrow('FE_ORIGIN'), getEnvOrThrow('LANDING_ORIGIN')],
  credentials: true,
};

app.use(helmet());
app.use(express.json());

// Health checks keep their own CORS policy and are exempt from the global
// limiter so monitoring probes cannot be throttled by real traffic.
app.use('/health', cors({ origin: '*', credentials: false }));
app.get('/health', async (_req, res) => {
  res.set('Cache-Control', 'no-store');

  try {
    if (!AppDataSource.isInitialized) {
      throw new Error('Database is not initialized');
    }

    await AppDataSource.query('SELECT 1');
    res.status(200).json({ status: 'ok' });
  } catch {
    res.status(503).json({ status: 'unavailable' });
  }
});

app.use(cors(corsOptions));
app.use(cookieParser());
app.use(perIpLimiter);
app.use(budgetLimiter);

app.use('/auth', authRoutes);
app.use('/product', productRoutes)
app.use('/notification', notificationRoutes);
app.use('/channel', channelRoutes)
app.use('/user', userRoutes);

app.use(errorMiddleware);

app.listen(port, () => {
  console.log(`Server is running at http://localhost:${port}`);
});

app.get("/", (req, res) => {
  res.send("API is running with TypeScript!");
});
