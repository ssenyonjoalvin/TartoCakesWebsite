-- AlterTable
ALTER TABLE `cake_orders` ADD COLUMN `atCounter` BOOLEAN NOT NULL DEFAULT false;

-- AlterTable
ALTER TABLE `Customer` ADD COLUMN `phoneKey` VARCHAR(20) NULL;

-- CreateIndex
CREATE INDEX `Customer_phoneKey_idx` ON `Customer`(`phoneKey`);


-- Give existing customers the same searchable phone that the app now saves.
UPDATE `Customer` SET `phoneKey` = LEFT(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(`phone`, ' ', ''), '-', ''), '+', ''), '(', ''), ')', ''), '.', ''), 20)
WHERE `phone` IS NOT NULL;
UPDATE `Customer` SET `phoneKey` = CONCAT('256', SUBSTRING(`phoneKey`, 2)) WHERE `phoneKey` REGEXP '^0[1-9][0-9]{8}$';
UPDATE `Customer` SET `phoneKey` = NULL WHERE `phoneKey` NOT REGEXP '^[1-9][0-9]{9,14}$';
