/**
 * Dirty Dozen Security Rule Verification Cases for SponsorKit.
 * Every payload below violates a data invariant and must evaluate to PERMISSION_DENIED.
 */

export interface SecurityTestCase {
  id: number;
  name: string;
  operation: 'create' | 'update' | 'get' | 'list' | 'delete';
  path: string;
  authUid: string | null;
  emailVerified?: boolean;
  payload?: Record<string, unknown>;
  expected: 'PERMISSION_DENIED';
}

export const dirtyDozenCases: SecurityTestCase[] = [
  {
    id: 1,
    name: 'Identity Spoof on MediaKit Create',
    operation: 'create',
    path: '/mediaKits/kit_spoof',
    authUid: 'creator_a',
    emailVerified: true,
    payload: { ownerId: 'creator_b', channelName: 'Spoofed' },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 2,
    name: 'Shadow Field Injection on MediaKit',
    operation: 'create',
    path: '/mediaKits/kit_shadow',
    authUid: 'creator_a',
    emailVerified: true,
    payload: { ownerId: 'creator_a', isStaffPick: true },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 3,
    name: 'Owner Mutation on MediaKit Update',
    operation: 'update',
    path: '/mediaKits/kit_owned_by_a',
    authUid: 'creator_a',
    emailVerified: true,
    payload: { ownerId: 'creator_b' },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 4,
    name: 'Client-Forged Timestamp on Create',
    operation: 'create',
    path: '/mediaKits/kit_time',
    authUid: 'creator_a',
    emailVerified: true,
    payload: { ownerId: 'creator_a', createdAt: '2020-01-01T00:00:00Z' },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 5,
    name: 'Oversized Bio String DoS (> 500 chars)',
    operation: 'create',
    path: '/mediaKits/kit_dos',
    authUid: 'creator_a',
    emailVerified: true,
    payload: { ownerId: 'creator_a', bio: 'x'.repeat(600) },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 6,
    name: 'Unbounded pastSponsors Array (> 6 items)',
    operation: 'create',
    path: '/mediaKits/kit_arr',
    authUid: 'creator_a',
    emailVerified: true,
    payload: {
      ownerId: 'creator_a',
      pastSponsors: new Array(8).fill({ brandName: 'Test', campaignType: '60s', viewsDelivered: 1000 }),
    },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 7,
    name: 'Invalid Document ID Poisoning',
    operation: 'create',
    path: '/mediaKits/invalid$id!chars',
    authUid: 'creator_a',
    emailVerified: true,
    payload: { ownerId: 'creator_a' },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 8,
    name: 'Private Unpublished MediaKit Read by Non-Owner',
    operation: 'get',
    path: '/mediaKits/kit_draft_a',
    authUid: 'creator_b',
    emailVerified: true,
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 9,
    name: 'Inquiry Created Against Unpublished MediaKit',
    operation: 'create',
    path: '/mediaKits/kit_draft_a/inquiries/inq_1',
    authUid: null,
    payload: { kitId: 'kit_draft_a', brandName: 'Acme', status: 'new' },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 10,
    name: 'Inquiry Created With Non-Initial Status',
    operation: 'create',
    path: '/mediaKits/kit_pub_a/inquiries/inq_2',
    authUid: null,
    payload: { kitId: 'kit_pub_a', brandName: 'Acme', status: 'booked' },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 11,
    name: 'Inquiry PII List Scraping by Non-Owner',
    operation: 'list',
    path: '/mediaKits/kit_pub_a/inquiries',
    authUid: 'creator_b',
    emailVerified: true,
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 12,
    name: 'Campaign Pitch Spoofing Kit Ownership or Pre-Shortlisted Status',
    operation: 'create',
    path: '/sponsorCampaigns/camp_1/applications/app_1',
    authUid: 'creator_b',
    emailVerified: true,
    payload: { campaignId: 'camp_1', creatorId: 'creator_b', kitId: 'kit_owned_by_a', status: 'shortlisted' },
    expected: 'PERMISSION_DENIED',
  },
];
