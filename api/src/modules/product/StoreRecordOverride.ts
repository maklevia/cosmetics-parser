import { Entity, PrimaryGeneratedColumn, Column, CreateDateColumn, UpdateDateColumn, ManyToOne, JoinColumn, Unique, Relation } from "typeorm";
import { VariantOptions } from "@api/types/ProductTypes.js";
import { StoreName } from "@api/types/Enums.js";
import { User } from "@api/modules/user/User.js";
import { StoreRecord } from "@api/modules/product/StoreRecord.js";
import { Product } from "@api/modules/product/Product.js";

@Entity("Store_Records_Overrides")
@Unique(["user", "storeRecord"])
export class StoreRecordOverride {
    @PrimaryGeneratedColumn()
    id: number;

    @ManyToOne(() => User, user => user.storeRecordOverrides, { onDelete: "CASCADE" })
    @JoinColumn({ name: "user_id" })
    user: Relation<User>;

    @ManyToOne(() => StoreRecord, record => record.overrides, { onDelete: "CASCADE", nullable: true })
    @JoinColumn({ name: "store_record_id" })
    storeRecord: Relation<StoreRecord> | null;

    @ManyToOne(() => Product, { onDelete: "CASCADE", nullable: true })
    @JoinColumn({ name: "product_id" })
    product: Relation<Product> | null;

    @Column({ name: "store_name", type: "enum", enum: StoreName, enumName: "store_name_enum", nullable: true })
    storeName: StoreName | null;

    @Column({ name: "latest_price", type: "int", nullable: true })
    latestPrice: number | null;

    @Column({ name: "in_stock", type: "boolean", default: false })
    inStock: boolean;

    @Column({ type: "boolean", default: false })
    hidden: boolean;

    @Column({ name: "custom_url", type: "varchar", length: 500, nullable: true })
    customUrl: string | null;

    @Column({ name: "product_store_name", type: "varchar", length: 255, nullable: true })
    productStoreName: string | null;

    @Column({ type: "text", nullable: true })
    image: string | null;

    @Column({ name: "variant_id", type: "varchar", length: 255, nullable: true })
    variantId: string | null;

    @Column({ type: "jsonb", nullable: true })
    options: VariantOptions | null;

    @CreateDateColumn({ name: "parsed_at", type: "timestamptz", default: () => "CURRENT_TIMESTAMP" })
    parsedAt: Date;

    @UpdateDateColumn({ name: "updated_at", type: "timestamptz", nullable: true })
    updatedAt: Date | null;
}
