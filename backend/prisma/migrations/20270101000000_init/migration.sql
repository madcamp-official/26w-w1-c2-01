-- CreateTable
CREATE TABLE `users` (
    `id` INTEGER UNSIGNED NOT NULL AUTO_INCREMENT,
    `google_sub` VARCHAR(255) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
    `username` VARCHAR(20) CHARACTER SET ascii COLLATE ascii_general_ci NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    UNIQUE INDEX `users_google_sub_key`(`google_sub`),
    UNIQUE INDEX `users_username_key`(`username`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `sessions` (
    `id` INTEGER UNSIGNED NOT NULL AUTO_INCREMENT,
    `user_id` INTEGER UNSIGNED NOT NULL,
    `access_token_hash` BINARY(32) NOT NULL,
    `refresh_token_hash` BINARY(32) NULL,
    `expires_at` DATETIME(3) NOT NULL,
    `refresh_expires_at` DATETIME(3) NULL,
    `revoked_at` DATETIME(3) NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    UNIQUE INDEX `sessions_access_token_hash_key`(`access_token_hash`),
    UNIQUE INDEX `sessions_refresh_token_hash_key`(`refresh_token_hash`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `decisions` (
    `id` INTEGER UNSIGNED NOT NULL AUTO_INCREMENT,
    `author_id` INTEGER UNSIGNED NOT NULL,
    `title` VARCHAR(100) NOT NULL,
    `description` TEXT NOT NULL,
    `allow_suggestion` BOOLEAN NOT NULL,
    `jury_size` SMALLINT UNSIGNED NOT NULL DEFAULT 3,
    `status` ENUM('WAITING', 'VOTING', 'CLOSED') NOT NULL,
    `closes_at` DATETIME(3) NOT NULL,
    `closed_at` DATETIME(3) NULL,
    `verdict` ENUM('WINNER', 'JOINT', 'CONSENSUS', 'SINGLE', 'NO_VOTES') NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    CONSTRAINT `decisions_positive_jury` CHECK (`jury_size` >= 1),
    CONSTRAINT `decisions_verdict_state` CHECK (
        (`status` = 'CLOSED' AND `closed_at` IS NOT NULL AND `verdict` IS NOT NULL)
        OR (`status` <> 'CLOSED' AND `closed_at` IS NULL AND `verdict` IS NULL)
    ),
    INDEX `decisions_status_closes_at_idx`(`status`, `closes_at`),
    INDEX `decisions_author_id_id_idx`(`author_id`, `id`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `images` (
    `id` INTEGER UNSIGNED NOT NULL AUTO_INCREMENT,
    `uploader_id` INTEGER UNSIGNED NOT NULL,
    `decision_id` INTEGER UNSIGNED NULL,
    `storage_key` VARCHAR(512) COLLATE utf8mb4_bin NOT NULL,
    `position` SMALLINT UNSIGNED NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    UNIQUE INDEX `images_storage_key_key`(`storage_key`),
    UNIQUE INDEX `images_decision_id_position_key`(`decision_id`, `position`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `matchings` (
    `id` INTEGER UNSIGNED NOT NULL AUTO_INCREMENT,
    `decision_id` INTEGER UNSIGNED NOT NULL,
    `user_id` INTEGER UNSIGNED NOT NULL,
    `status` ENUM('ACTIVE', 'SKIPPED', 'EXPIRED', 'VOTED') NOT NULL,
    `suggestion_status` ENUM('PENDING', 'PROPOSED', 'PASSED', 'EXPIRED') NULL,
    `expires_at` DATETIME(3) NOT NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `active_user_id` INTEGER UNSIGNED GENERATED ALWAYS AS
        (CASE WHEN `status` = 'ACTIVE' THEN `user_id` END) STORED,
    `suggestion_decision_id` INTEGER UNSIGNED GENERATED ALWAYS AS
        (CASE WHEN `suggestion_status` IS NOT NULL THEN `decision_id` END) STORED,

    UNIQUE INDEX `matchings_active_user_id_key`(`active_user_id`),
    UNIQUE INDEX `matchings_suggestion_decision_id_key`(`suggestion_decision_id`),
    INDEX `matchings_decision_id_status_expires_at_idx`(`decision_id`, `status`, `expires_at`),
    INDEX `matchings_user_id_status_decision_id_idx`(`user_id`, `status`, `decision_id`),
    UNIQUE INDEX `matchings_decision_id_id_key`(`decision_id`, `id`),
    UNIQUE INDEX `matchings_decision_id_id_user_id_key`(`decision_id`, `id`, `user_id`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `options` (
    `id` INTEGER UNSIGNED NOT NULL AUTO_INCREMENT,
    `decision_id` INTEGER UNSIGNED NOT NULL,
    `text` VARCHAR(255) NOT NULL,
    `position` SMALLINT UNSIGNED NOT NULL,
    `proposed_by_matching_id` INTEGER UNSIGNED NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    UNIQUE INDEX `options_proposed_by_matching_id_key`(`proposed_by_matching_id`),
    UNIQUE INDEX `options_decision_id_text_key`(`decision_id`, `text`),
    UNIQUE INDEX `options_decision_id_proposed_by_matching_id_key`(`decision_id`, `proposed_by_matching_id`),
    UNIQUE INDEX `options_decision_id_position_key`(`decision_id`, `position`),
    UNIQUE INDEX `options_decision_id_id_key`(`decision_id`, `id`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `votes` (
    `id` INTEGER UNSIGNED NOT NULL AUTO_INCREMENT,
    `decision_id` INTEGER UNSIGNED NOT NULL,
    `user_id` INTEGER UNSIGNED NOT NULL,
    `matching_id` INTEGER UNSIGNED NOT NULL,
    `option_id` INTEGER UNSIGNED NOT NULL,
    `reason` VARCHAR(500) NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    UNIQUE INDEX `votes_matching_id_key`(`matching_id`),
    INDEX `votes_decision_id_option_id_idx`(`decision_id`, `option_id`),
    INDEX `votes_user_id_id_idx`(`user_id`, `id`),
    UNIQUE INDEX `votes_decision_id_user_id_key`(`decision_id`, `user_id`),
    UNIQUE INDEX `votes_decision_id_matching_id_user_id_key`(`decision_id`, `matching_id`, `user_id`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `notifications` (
    `id` INTEGER UNSIGNED NOT NULL AUTO_INCREMENT,
    `user_id` INTEGER UNSIGNED NOT NULL,
    `decision_id` INTEGER UNSIGNED NOT NULL,
    `type` ENUM('decision:completed', 'vote:completed', 'suggestion:won') NOT NULL,
    `read_at` DATETIME(3) NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX `notifications_user_id_id_idx`(`user_id`, `id`),
    INDEX `notifications_user_id_read_at_idx`(`user_id`, `read_at`),
    UNIQUE INDEX `notifications_user_id_decision_id_type_key`(`user_id`, `decision_id`, `type`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- AddForeignKey
ALTER TABLE `sessions` ADD CONSTRAINT `sessions_user_id_fkey` FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE `decisions` ADD CONSTRAINT `decisions_author_id_fkey` FOREIGN KEY (`author_id`) REFERENCES `users`(`id`) ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE `images` ADD CONSTRAINT `images_uploader_id_fkey` FOREIGN KEY (`uploader_id`) REFERENCES `users`(`id`) ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE `images` ADD CONSTRAINT `images_decision_id_fkey` FOREIGN KEY (`decision_id`) REFERENCES `decisions`(`id`) ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE `matchings` ADD CONSTRAINT `matchings_decision_id_fkey` FOREIGN KEY (`decision_id`) REFERENCES `decisions`(`id`) ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE `matchings` ADD CONSTRAINT `matchings_user_id_fkey` FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE `options` ADD CONSTRAINT `options_decision_id_fkey` FOREIGN KEY (`decision_id`) REFERENCES `decisions`(`id`) ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE `options` ADD CONSTRAINT `options_decision_id_proposed_by_matching_id_fkey` FOREIGN KEY (`decision_id`, `proposed_by_matching_id`) REFERENCES `matchings`(`decision_id`, `id`) ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE `votes` ADD CONSTRAINT `votes_decision_id_matching_id_user_id_fkey` FOREIGN KEY (`decision_id`, `matching_id`, `user_id`) REFERENCES `matchings`(`decision_id`, `id`, `user_id`) ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE `votes` ADD CONSTRAINT `votes_decision_id_option_id_fkey` FOREIGN KEY (`decision_id`, `option_id`) REFERENCES `options`(`decision_id`, `id`) ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE `notifications` ADD CONSTRAINT `notifications_user_id_fkey` FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE `notifications` ADD CONSTRAINT `notifications_decision_id_fkey` FOREIGN KEY (`decision_id`) REFERENCES `decisions`(`id`) ON DELETE RESTRICT ON UPDATE RESTRICT;
