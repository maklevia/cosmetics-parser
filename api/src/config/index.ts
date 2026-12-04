import "reflect-metadata";
import { AppDataSource } from "@api/config/data-source.js";

// Fail fast: a process that cannot reach the database must not keep serving.
AppDataSource.initialize().catch((error) => {
    console.error('API: error connecting to TypeORM', error);
    process.exit(1);
});
