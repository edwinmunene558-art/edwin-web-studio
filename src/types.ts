export type WidgetId =
  | 'kpis'
  | 'uploads'
  | 'ai_studio'
  | 'trends'
  | 'scheduler'
  | 'crm'
  | 'roadmap';

export interface YouTubeChannelRecord {
  id: string;
  ownerId: string;
  youtubeUrl: string;
  handle: string;
  channelTitle: string;
  subscriberCount: number;
  totalViews: number;
  videoCount: number;
  engagementRate: number;
  collaboratorIds: string[];
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface ChannelVideoRecord {
  id: string;
  channelId: string;
  ownerId: string;
  youtubeVideoId: string;
  title: string;
  publishedAt: string;
  thumbnailUrl: string;
  format: 'long' | 'short';
  views: number;
  likes: number;
  comments: number;
  retentionScore: number;
  ctrEstimate: number;
  optimizationSummary: string;
  recommendedTitles: string[];
  growthActions: string[];
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface GeneratedAssetRecord {
  id: string;
  channelId: string;
  ownerId: string;
  kind: 'video' | 'short';
  title: string;
  hook: string;
  script: string;
  projectedViews: number;
  projectedSubscribers: number;
  storyboardSummary: string;
  createdAt?: unknown;
}

export interface ContentScheduleRecord {
  id: string;
  ownerId: string;
  channelId: string;
  title: string;
  format: 'video' | 'short';
  scheduledFor: string;
  optimalWindow: string;
  status: 'queued' | 'scheduled' | 'published';
  notes: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface CrmLeadRecord {
  id: string;
  ownerId: string;
  company: string;
  contactName: string;
  crmPlatform: 'HubSpot' | 'Salesforce' | 'Pipedrive' | 'Webhook';
  dealValueUsd: number;
  aiPriorityScore: number;
  priorityTier: 'high' | 'medium' | 'low';
  stage: 'new' | 'qualified' | 'negotiation' | 'closed';
  encryptedNotes: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface ProjectMilestoneRecord {
  id: string;
  ownerId: string;
  phase: 'Design' | 'Alpha' | 'Beta' | 'Deployment';
  title: string;
  progressPct: number;
  budgetUsd: number;
  spentUsd: number;
  status: 'planned' | 'active' | 'blocked' | 'completed';
  riskSummary: string;
  mitigationPlan: string;
  targetDate: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface EncryptedBackupRecord {
  id: string;
  ownerId: string;
  label: string;
  payloadHash: string;
  itemCount: number;
  encryptedBundle: string;
  createdAt?: unknown;
}

export interface TrendForecastItem {
  topic: string;
  momentumScore: number;
  formatFit: string;
  predictedRetentionLift: string;
  recommendedAngle: string;
  optimalPublishWindow: string;
}

export interface UserAccountDoc {
  uid: string;
  displayName: string;
  email: string;
  photoUrl: string;
  mfaEnabled: boolean;
  e2eeKeyFingerprint: string;
  dashboardLayout: WidgetId[];
  createdAt?: unknown;
  updatedAt?: unknown;
}
