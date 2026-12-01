import { Entity, PrimaryGeneratedColumn, Column, CreateDateColumn, ManyToOne, JoinColumn, Relation } from "typeorm";
import { StoreRecord } from "@api/modules/product/StoreRecord.js";
import { Product } from "@api/modules/product/Product.js";
import { PriceDropQueueStatus } from "@api/modules/notification/PriceDropQueue.js";

@Entity("Back_In_Stock_Queue")
export class BackInStockQueue {
    @PrimaryGeneratedColumn()
    id: number;

    @ManyToOne(() => StoreRecord, { onDelete: "CASCADE" })
    @JoinColumn({ name: "store_record_id" })
    storeRecord: Relation<StoreRecord>;

    @ManyToOne(() => Product, { onDelete: "CASCADE" })
    @JoinColumn({ name: "product_id" })
    product: Relation<Product>;

    @Column({
        type: "enum",
        enum: PriceDropQueueStatus,
        default: PriceDropQueueStatus.PENDING
    })
    status: PriceDropQueueStatus;

    @Column({ name: "batch_id", type: "varchar", length: 16, nullable: true })
    batchId: string | null;

    @CreateDateColumn({ name: "created_at", type: "timestamptz" })
    createdAt: Date;
}
