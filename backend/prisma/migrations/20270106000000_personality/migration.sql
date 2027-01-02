CREATE TABLE `personality_analyses` (
    `id` INTEGER UNSIGNED NOT NULL AUTO_INCREMENT,
    `user_id` INTEGER UNSIGNED NOT NULL,
    `mbti` CHAR(4) NOT NULL,
    `title` VARCHAR(50) NOT NULL,
    `scores` JSON NOT NULL,
    `description` TEXT NOT NULL,
    `traits` JSON NOT NULL,
    `vote_count` INTEGER UNSIGNED NOT NULL,
    `last_vote_id` INTEGER UNSIGNED NOT NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    UNIQUE INDEX `personality_analyses_user_id_vote_count_key`(`user_id`, `vote_count`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

CREATE TABLE `personality_profiles` (
    `user_id` INTEGER UNSIGNED NOT NULL,
    `analysis_id` INTEGER UNSIGNED NULL,
    `lock_token` CHAR(36) NULL,
    `locked_until` DATETIME(3) NULL,

    UNIQUE INDEX `personality_profiles_analysis_id_key`(`analysis_id`),
    PRIMARY KEY (`user_id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

ALTER TABLE `personality_analyses` ADD CONSTRAINT `personality_analyses_user_id_fkey` FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON DELETE CASCADE ON UPDATE RESTRICT;

ALTER TABLE `personality_profiles` ADD CONSTRAINT `personality_profiles_user_id_fkey` FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON DELETE CASCADE ON UPDATE RESTRICT;

ALTER TABLE `personality_profiles` ADD CONSTRAINT `personality_profiles_analysis_id_fkey` FOREIGN KEY (`analysis_id`) REFERENCES `personality_analyses`(`id`) ON DELETE SET NULL ON UPDATE RESTRICT;
