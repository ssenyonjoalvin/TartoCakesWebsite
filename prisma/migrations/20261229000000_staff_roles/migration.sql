-- AlterTable
ALTER TABLE `AdminUser` ADD COLUMN `staffRoleId` VARCHAR(191) NULL;

-- CreateTable
CREATE TABLE `staff_roles` (
    `id` VARCHAR(191) NOT NULL,
    `name` VARCHAR(191) NOT NULL,
    `permissions` JSON NOT NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    UNIQUE INDEX `staff_roles_name_key`(`name`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateIndex
CREATE INDEX `AdminUser_staffRoleId_idx` ON `AdminUser`(`staffRoleId`);

-- AddForeignKey
ALTER TABLE `AdminUser` ADD CONSTRAINT `AdminUser_staffRoleId_fkey` FOREIGN KEY (`staffRoleId`) REFERENCES `staff_roles`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;


-- A starting role for the person at the till. Admins can change or delete it.
INSERT INTO `staff_roles` (`id`, `name`, `permissions`, `updatedAt`)
VALUES ('role_cashier', 'Cashier', '["accounting.record","accounting.close","accounting.reports"]', CURRENT_TIMESTAMP(3));
