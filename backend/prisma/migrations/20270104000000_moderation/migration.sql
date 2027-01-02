-- CreateTable
CREATE TABLE `reports` (
    `id` INTEGER UNSIGNED NOT NULL AUTO_INCREMENT,
    `reporter_id` INTEGER UNSIGNED NOT NULL,
    `decision_id` INTEGER UNSIGNED NOT NULL,
    `reason` ENUM('SPAM', 'ABUSE', 'SEXUAL', 'VIOLENCE', 'PRIVACY', 'OTHER') NOT NULL,
    `detail` VARCHAR(500) NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX `reports_decision_id_created_at_idx`(`decision_id`, `created_at`),
    UNIQUE INDEX `reports_reporter_id_decision_id_key`(`reporter_id`, `decision_id`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `author_blocks` (
    `id` INTEGER UNSIGNED NOT NULL AUTO_INCREMENT,
    `blocker_id` INTEGER UNSIGNED NOT NULL,
    `author_id` INTEGER UNSIGNED NOT NULL,
    `decision_id` INTEGER UNSIGNED NOT NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    UNIQUE INDEX `author_blocks_blocker_id_author_id_key`(`blocker_id`, `author_id`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- AddForeignKey
ALTER TABLE `reports` ADD CONSTRAINT `reports_reporter_id_fkey` FOREIGN KEY (`reporter_id`) REFERENCES `users`(`id`) ON DELETE CASCADE ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE `reports` ADD CONSTRAINT `reports_decision_id_fkey` FOREIGN KEY (`decision_id`) REFERENCES `decisions`(`id`) ON DELETE CASCADE ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE `author_blocks` ADD CONSTRAINT `author_blocks_blocker_id_fkey` FOREIGN KEY (`blocker_id`) REFERENCES `users`(`id`) ON DELETE CASCADE ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE `author_blocks` ADD CONSTRAINT `author_blocks_author_id_fkey` FOREIGN KEY (`author_id`) REFERENCES `users`(`id`) ON DELETE CASCADE ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE `author_blocks` ADD CONSTRAINT `author_blocks_decision_id_fkey` FOREIGN KEY (`decision_id`) REFERENCES `decisions`(`id`) ON DELETE CASCADE ON UPDATE RESTRICT;

