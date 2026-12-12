/**
 * Security Rules Specification Verification Cases (Dirty Dozen)
 * Run against Firebase Rules Emulator if available, or inspect invariants.
 */
export const dirtyDozenCases = [
  { name: '01_privilege_escalation_user_create', collection: 'users', operation: 'create', expected: 'PERMISSION_DENIED' },
  { name: '02_role_tampering_user_update', collection: 'users', operation: 'update', expected: 'PERMISSION_DENIED' },
  { name: '03_email_spoof_unverified_admin', collection: 'books', operation: 'create', expected: 'PERMISSION_DENIED' },
  { name: '04_shadow_field_injection_book', collection: 'books', operation: 'create', expected: 'PERMISSION_DENIED' },
  { name: '05_non_admin_book_upload', collection: 'books', operation: 'create', expected: 'PERMISSION_DENIED' },
  { name: '06_arbitrary_book_copy_tampering', collection: 'books', operation: 'update', expected: 'PERMISSION_DENIED' },
  { name: '07_loan_identity_spoofing', collection: 'loans', operation: 'create', expected: 'PERMISSION_DENIED' },
  { name: '08_orphaned_loan_creation', collection: 'loans', operation: 'create', expected: 'PERMISSION_DENIED' },
  { name: '09_terminal_state_bypass_returned_loan', collection: 'loans', operation: 'update', expected: 'PERMISSION_DENIED' },
  { name: '10_client_timestamp_forgery', collection: 'loans', operation: 'create', expected: 'PERMISSION_DENIED' },
  { name: '11_pii_blanket_read_loans', collection: 'loans', operation: 'list', expected: 'PERMISSION_DENIED' },
  { name: '12_oversized_id_poisoning', collection: 'books', operation: 'create', expected: 'PERMISSION_DENIED' },
];
