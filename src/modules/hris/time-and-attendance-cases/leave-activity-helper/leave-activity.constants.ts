export const LEAVE_ACTIVITY = {
  CREATED: 'leave_request_created',
  SUBMITTED: 'leave_request_submitted',
  VERIFIED: 'leave_request_verified',
  APPROVED: 'leave_request_approved',
  REJECTED: 'leave_request_rejected',
  PROCESSED: 'leave_request_processed',
  COMPUTED: 'leave_request_computed',
  EXTENDED_FILED: 'extended_leave_filed',
  EXTENDED_APPROVED: 'extended_leave_approved',
  EXTENDED_REJECTED: 'extended_leave_rejected',
  CASE_CLOSED: 'case_closed',
  CLOSED: 'closed',
} as const;

export type LeaveActivityAction =
  (typeof LEAVE_ACTIVITY)[keyof typeof LEAVE_ACTIVITY];
