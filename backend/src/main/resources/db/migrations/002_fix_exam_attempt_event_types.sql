-- Allow all supported exam monitoring event types.
-- Existing exam attempts and monitoring records are preserved.

ALTER TABLE public.exam_attempt_events
DROP CONSTRAINT IF EXISTS exam_attempt_events_event_type_check;

ALTER TABLE public.exam_attempt_events
ADD CONSTRAINT exam_attempt_events_event_type_check
CHECK (
    event_type IN (
        'TAB_HIDDEN',
        'WINDOW_BLUR',
        'FULLSCREEN_EXIT'
    )
);
