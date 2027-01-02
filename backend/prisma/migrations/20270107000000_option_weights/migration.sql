ALTER TABLE options
    ADD weight_e TINYINT NULL,
    ADD weight_s TINYINT NULL,
    ADD weight_t TINYINT NULL,
    ADD weight_j TINYINT NULL;

ALTER TABLE decisions
    ADD weight_due_at DATETIME(3) NULL,
    ADD INDEX decisions_weight_due_at_idx (weight_due_at);
