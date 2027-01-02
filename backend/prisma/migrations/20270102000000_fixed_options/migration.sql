UPDATE decisions SET status = 'VOTING' WHERE status = 'WAITING';
ALTER TABLE decisions
    DROP CHECK decisions_verdict_state,
    DROP COLUMN allow_suggestion,
    MODIFY COLUMN status ENUM('VOTING', 'CLOSED') NOT NULL,
    ADD CONSTRAINT decisions_verdict_state CHECK (
        (status = 'CLOSED' AND closed_at IS NOT NULL AND verdict IS NOT NULL)
        OR (status = 'VOTING' AND closed_at IS NULL AND verdict IS NULL)
    );

ALTER TABLE options
    DROP FOREIGN KEY options_decision_id_proposed_by_matching_id_fkey,
    DROP INDEX options_decision_id_proposed_by_matching_id_key,
    DROP INDEX options_proposed_by_matching_id_key,
    DROP COLUMN proposed_by_matching_id;

ALTER TABLE matchings
    DROP COLUMN suggestion_decision_id,
    DROP COLUMN suggestion_status;

DELETE FROM notifications WHERE type = 'suggestion:won';
ALTER TABLE notifications
    MODIFY COLUMN type ENUM('decision:completed', 'vote:completed') NOT NULL;
