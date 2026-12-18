# SponsorKit Security Specification (Phase 0 TDD)

## 1. Data Invariants
1. **MediaKit Ownership**: Every `mediaKits/{kitId}` document must have an `ownerId` equal to `request.auth.uid` on creation, and `ownerId` is immutable on update.
2. **Authenticated Creator Writes**: Creating, updating, or deleting a `MediaKit`, `SponsorCampaign`, or `CampaignApplication` requires an authenticated Firebase user (`request.auth != null && request.auth.uid is string`).
3. **Public Kit Isolation**: Unpublished kits (`isPublished == false`) are strictly readable only by their `ownerId`. Only published kits (`isPublished == true`) are publicly viewable.
4. **Inquiry Parent Integrity**: A `SponsorInquiry` in `/mediaKits/{kitId}/inquiries/{inquiryId}` can only be created if the parent `mediaKits/{kitId}` document exists and has `isPublished == true`, and `incoming().kitId == kitId`.
5. **PII Protection**: `UserProfile` (`notificationEmail`, `unlockedCreatorIds`) is readable and writable strictly by `request.auth.uid == userId`. `SponsorInquiry` documents contain brand contact emails and budgets; therefore `get`, `list`, `update`, and `delete` on inquiries are restricted exclusively to the parent `MediaKit`'s `ownerId`.
6. **Campaign & Pitch Integrity**: `sponsorCampaigns/{campaignId}` allows public reads only when `status == 'open'`, or owner reads. `applications/{applicationId}` requires `campaignId` to exist with `status == 'open'` and `kitId` to belong to `request.auth.uid`; only the applying creator or parent campaign `sponsorId` may read/list, and only the `sponsorId` may update `status`.
7. **Strict Timestamps & Schema**: All `createdAt` and `updatedAt` fields must equal `request.time` on creation; `createdAt` is immutable on update, and `updatedAt` must equal `request.time`. Unknown keys are blocked via `hasOnly()`.

## 2. The "Dirty Dozen" Payloads
1. **Identity Spoof on Kit Create**: Authenticated user A submits `ownerId: "user_B"`. -> `PERMISSION_DENIED`.
2. **Shadow Field Injection on Kit**: Creator includes an extra `isStaffPick: true` field on create/update. -> `PERMISSION_DENIED`.
3. **Owner Mutation on Update**: Creator tries to transfer `ownerId` on update. -> `PERMISSION_DENIED`.
4. **CreatedAt Backdating**: Creator submits a fake past ISO timestamp instead of `serverTimestamp()` (`request.time`). -> `PERMISSION_DENIED`.
5. **Oversized String DoS**: Creator submits a 5,000-character `bio` (> 500 max). -> `PERMISSION_DENIED`.
6. **Unbounded Array Injection**: Creator submits 15 items in `pastSponsors` (> 6 max) or > 4 `recentVideos`. -> `PERMISSION_DENIED`.
7. **ID Poisoning**: Write to `/mediaKits/bad$id!with*chars`. -> `PERMISSION_DENIED`.
8. **Private Draft Snooping**: Unauthenticated or non-owner user reads a `MediaKit` with `isPublished: false`. -> `PERMISSION_DENIED`.
9. **Inquiry on Unpublished Kit**: Brand submits an inquiry to a draft kit (`isPublished: false`) or non-existent `kitId`. -> `PERMISSION_DENIED`.
10. **Inquiry Status Tampering on Create**: Brand submits an inquiry with `status: "booked"` instead of `"new"`. -> `PERMISSION_DENIED`.
11. **Inquiry PII Scraping**: Non-owner authenticated user tries `list` or `get` on `/mediaKits/{kitId}/inquiries`. -> `PERMISSION_DENIED`.
12. **Campaign Pitch Spoof**: Creator submits an application under someone else's `kitId` or sets `status: "shortlisted"` on creation. -> `PERMISSION_DENIED`.
