import "reflect-metadata";
import { AppDataSource } from "@api/config/data-source.js";

AppDataSource.initialize().catch((error) => {
    console.error('API: error connecting to TypeORM', error);
    process.exit(1);
});
