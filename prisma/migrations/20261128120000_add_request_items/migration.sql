CREATE TABLE `cake_request_items` (
 `id` VARCHAR(191) NOT NULL, `orderId` VARCHAR(191) NOT NULL,
 `cakeName` VARCHAR(191) NOT NULL, `size` VARCHAR(191) NOT NULL, `flavor` VARCHAR(191) NOT NULL,
 `quantity` INTEGER NOT NULL DEFAULT 1, `wording` VARCHAR(191) NOT NULL DEFAULT '', `position` INTEGER NOT NULL DEFAULT 0,
 PRIMARY KEY (`id`), INDEX `cake_request_items_orderId_idx` (`orderId`),
 CONSTRAINT `cake_request_items_orderId_fkey` FOREIGN KEY (`orderId`) REFERENCES `cake_orders` (`id`) ON DELETE CASCADE ON UPDATE CASCADE
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
