export const dirtyDozenCases = [
  {name: 'Cross-user profile read', expected: 'PERMISSION_DENIED'},
  {name: 'Cross-user PII read', expected: 'PERMISSION_DENIED'},
  {name: 'Unverified email write', expected: 'PERMISSION_DENIED'},
  {name: 'Identity spoofing', expected: 'PERMISSION_DENIED'},
  {name: 'Shadow field injection (isAdmin)', expected: 'PERMISSION_DENIED'},
  {name: 'Invalid preferredCurrency enum', expected: 'PERMISSION_DENIED'},
  {name: 'Oversized displayName (>80 chars)', expected: 'PERMISSION_DENIED'},
  {name: 'Client-spoofed createdAt timestamp', expected: 'PERMISSION_DENIED'},
  {name: 'Immutable uid mutation on update', expected: 'PERMISSION_DENIED'},
  {name: 'Collection list scraping on /users', expected: 'PERMISSION_DENIED'},
  {name: 'Unverified admin email spoof on /public_config', expected: 'PERMISSION_DENIED'},
  {name: 'Malformed document ID injection', expected: 'PERMISSION_DENIED'},
];
