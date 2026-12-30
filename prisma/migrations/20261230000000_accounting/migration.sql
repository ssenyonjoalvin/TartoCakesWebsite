-- AlterTable
ALTER TABLE `cake_orders` ADD COLUMN `agreedPrice` INTEGER NULL;

-- CreateTable
CREATE TABLE `payment_methods` (
    `id` VARCHAR(191) NOT NULL,
    `name` VARCHAR(191) NOT NULL,
    `heldByCashier` BOOLEAN NOT NULL DEFAULT false,
    `active` BOOLEAN NOT NULL DEFAULT true,
    `sortOrder` INTEGER NOT NULL DEFAULT 0,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    UNIQUE INDEX `payment_methods_name_key`(`name`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `business_days` (
    `id` VARCHAR(191) NOT NULL,
    `date` CHAR(10) NOT NULL,
    `openSlot` INTEGER NULL,
    `openingCash` INTEGER NOT NULL,
    `openedAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `openedByName` VARCHAR(191) NOT NULL,
    `reopenedAt` DATETIME(3) NULL,
    `reopenedByName` VARCHAR(191) NULL,
    `closedAt` DATETIME(3) NULL,
    `closedByName` VARCHAR(191) NULL,
    `sales` INTEGER NULL,
    `cashierExpenses` INTEGER NULL,
    `otherExpenses` INTEGER NULL,
    `salesNotHeld` INTEGER NULL,
    `expectedCash` INTEGER NULL,
    `countedCash` INTEGER NULL,
    `note` TEXT NULL,
    `salesByMethod` JSON NULL,

    UNIQUE INDEX `business_days_date_key`(`date`),
    UNIQUE INDEX `business_days_openSlot_key`(`openSlot`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `payments` (
    `id` VARCHAR(191) NOT NULL,
    `formId` VARCHAR(191) NOT NULL,
    `dayId` VARCHAR(191) NOT NULL,
    `methodId` VARCHAR(191) NOT NULL,
    `orderId` VARCHAR(191) NULL,
    `amount` INTEGER NOT NULL,
    `description` VARCHAR(255) NOT NULL,
    `recordedByName` VARCHAR(191) NOT NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `voidedAt` DATETIME(3) NULL,
    `voidedByName` VARCHAR(191) NULL,
    `voidReason` VARCHAR(255) NULL,

    UNIQUE INDEX `payments_formId_key`(`formId`),
    INDEX `payments_dayId_idx`(`dayId`),
    INDEX `payments_methodId_idx`(`methodId`),
    INDEX `payments_orderId_idx`(`orderId`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `expenses` (
    `id` VARCHAR(191) NOT NULL,
    `formId` VARCHAR(191) NOT NULL,
    `dayId` VARCHAR(191) NOT NULL,
    `methodId` VARCHAR(191) NOT NULL,
    `amount` INTEGER NOT NULL,
    `description` VARCHAR(255) NOT NULL,
    `recordedByName` VARCHAR(191) NOT NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `voidedAt` DATETIME(3) NULL,
    `voidedByName` VARCHAR(191) NULL,
    `voidReason` VARCHAR(255) NULL,

    UNIQUE INDEX `expenses_formId_key`(`formId`),
    INDEX `expenses_dayId_idx`(`dayId`),
    INDEX `expenses_methodId_idx`(`methodId`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- AddForeignKey
ALTER TABLE `payments` ADD CONSTRAINT `payments_dayId_fkey` FOREIGN KEY (`dayId`) REFERENCES `business_days`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `payments` ADD CONSTRAINT `payments_methodId_fkey` FOREIGN KEY (`methodId`) REFERENCES `payment_methods`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `payments` ADD CONSTRAINT `payments_orderId_fkey` FOREIGN KEY (`orderId`) REFERENCES `cake_orders`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `expenses` ADD CONSTRAINT `expenses_dayId_fkey` FOREIGN KEY (`dayId`) REFERENCES `business_days`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `expenses` ADD CONSTRAINT `expenses_methodId_fkey` FOREIGN KEY (`methodId`) REFERENCES `payment_methods`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;


-- Starting payment methods. Admins can rename, hide, switch or add to them.
INSERT INTO `payment_methods` (`id`, `name`, `heldByCashier`, `sortOrder`, `updatedAt`) VALUES
    ('method_cash', 'Cash', true, 1, CURRENT_TIMESTAMP(3)),
    ('method_mobile_money', 'Mobile Money', false, 2, CURRENT_TIMESTAMP(3)),
    ('method_mtn_merchant', 'MTN Merchant Code', false, 3, CURRENT_TIMESTAMP(3)),
    ('method_airtel_merchant', 'Airtel Merchant Code', false, 4, CURRENT_TIMESTAMP(3));
