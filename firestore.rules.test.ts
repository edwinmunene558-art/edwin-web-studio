/**
 * Verification matrix for Firestore security rules invariants.
 * Evaluated against the 12 adversarial Dirty Dozen payloads in security_spec.md.
 */
export interface AdversarialPayloadCase {
  id: number;
  name: string;
  collection: string;
  expectedOutcome: 'PERMISSION_DENIED';
  enforcedBy: string;
}

export const DIRTY_DOZEN_CASES: AdversarialPayloadCase[] = [
  { id: 1, name: 'Shadow field isAdmin injection', collection: 'users', expectedOutcome: 'PERMISSION_DENIED', enforcedBy: 'isValidUser + affectedKeys().hasOnly' },
  { id: 2, name: 'Unverified email write attempt', collection: 'channels', expectedOutcome: 'PERMISSION_DENIED', enforcedBy: 'isVerifiedUser()' },
  { id: 3, name: 'Owner UID spoofing on create', collection: 'channels', expectedOutcome: 'PERMISSION_DENIED', enforcedBy: 'incoming().ownerId == request.auth.uid' },
  { id: 4, name: 'Oversized document ID poisoning', collection: 'channels', expectedOutcome: 'PERMISSION_DENIED', enforcedBy: 'isValidId(channelId)' },
  { id: 5, name: 'Unbounded collaboratorIds array', collection: 'channels', expectedOutcome: 'PERMISSION_DENIED', enforcedBy: 'collaboratorIds.size() <= 20' },
  { id: 6, name: 'Client-forged createdAt timestamp', collection: 'schedules', expectedOutcome: 'PERMISSION_DENIED', enforcedBy: 'incoming().createdAt == request.time' },
  { id: 7, name: 'Orphan or cross-tenant video write', collection: 'channels/videos', expectedOutcome: 'PERMISSION_DENIED', enforcedBy: 'isChannelMember(channelId)' },
  { id: 8, name: 'Completed milestone mutation', collection: 'milestones', expectedOutcome: 'PERMISSION_DENIED', enforcedBy: 'existing().status != "completed"' },
  { id: 9, name: 'Published schedule mutation', collection: 'schedules', expectedOutcome: 'PERMISSION_DENIED', enforcedBy: 'existing().status != "published"' },
  { id: 10, name: 'Non-owner PII get on /users', collection: 'users', expectedOutcome: 'PERMISSION_DENIED', enforcedBy: 'isOwner(userId)' },
  { id: 11, name: 'Unfiltered list query on crmLeads', collection: 'crmLeads', expectedOutcome: 'PERMISSION_DENIED', enforcedBy: 'existing().ownerId == request.auth.uid' },
  { id: 12, name: 'Type-poisoned dealValueUsd update', collection: 'crmLeads', expectedOutcome: 'PERMISSION_DENIED', enforcedBy: 'isValidCrmLead(incoming())' },
];
