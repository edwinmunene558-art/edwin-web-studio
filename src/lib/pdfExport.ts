import { jsPDF } from 'jspdf';
import type {
  ChannelVideoRecord,
  GeneratedAssetRecord,
  ProjectMilestoneRecord,
  TrendForecastItem,
  YouTubeChannelRecord,
} from '../types';

export interface PdfExportPayload {
  channel: YouTubeChannelRecord | null;
  videos: ChannelVideoRecord[];
  generatedAssets: GeneratedAssetRecord[];
  trends: TrendForecastItem[];
  milestones: ProjectMilestoneRecord[];
  growthStrategy: string;
}

export function exportExecutivePdfSummary(payload: PdfExportPayload): void {
  const doc = new jsPDF({ unit: 'pt', format: 'a4' });
  const pageWidth = doc.internal.pageSize.getWidth();
  const margin = 44;
  let y = 52;

  const ensureSpace = (needed = 40) => {
    if (y + needed > 780) {
      doc.addPage();
      y = 52;
    }
  };

  // Header band
  doc.setFillColor(11, 15, 23);
  doc.rect(0, 0, pageWidth, 88, 'F');
  doc.setTextColor(248, 250, 252);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(18);
  doc.text('CreatorPulse Executive Analytics Summary', margin, 40);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(10);
  doc.setTextColor(148, 163, 184);
  doc.text(
    `Generated ${new Date().toLocaleDateString()} · ${payload.channel ? `${payload.channel.channelTitle} (${payload.channel.handle})` : 'Workspace Overview'}`,
    margin,
    60
  );

  y = 114;
  doc.setTextColor(15, 23, 42);

  if (payload.channel) {
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(13);
    doc.text('1. Channel Performance Snapshot', margin, y);
    y += 20;

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(10);
    const statsLine = [
      `Subscribers: ${payload.channel.subscriberCount.toLocaleString()}`,
      `Total Views: ${payload.channel.totalViews.toLocaleString()}`,
      `Videos: ${payload.channel.videoCount.toLocaleString()}`,
      `Engagement Rate: ${payload.channel.engagementRate.toFixed(1)}%`,
    ].join('   |   ');
    doc.text(statsLine, margin, y);
    y += 18;

    if (payload.growthStrategy) {
      const strategyLines = doc.splitTextToSize(`Growth Strategy: ${payload.growthStrategy}`, pageWidth - margin * 2);
      doc.text(strategyLines, margin, y);
      y += strategyLines.length * 14 + 10;
    }
  }

  ensureSpace(60);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(13);
  doc.text('2. Video Uploads & Optimization Reports', margin, y);
  y += 18;

  payload.videos.slice(0, 6).forEach((video, idx) => {
    ensureSpace(70);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(10.5);
    doc.text(`${idx + 1}. ${video.title} (${video.format.toUpperCase()})`, margin, y);
    y += 14;
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(9.5);
    doc.setTextColor(71, 85, 105);
    doc.text(
      `Views: ${video.views.toLocaleString()} · Likes: ${video.likes.toLocaleString()} · Retention: ${video.retentionScore}% · Est. CTR: ${video.ctrEstimate}%`,
      margin + 10,
      y
    );
    y += 14;
    doc.setTextColor(15, 23, 42);
    const summaryLines = doc.splitTextToSize(video.optimizationSummary, pageWidth - margin * 2 - 10);
    doc.text(summaryLines, margin + 10, y);
    y += summaryLines.length * 12 + 10;
  });

  if (payload.generatedAssets.length > 0) {
    ensureSpace(60);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(13);
    doc.text('3. AI-Generated Video & Shorts Pipeline', margin, y);
    y += 18;
    payload.generatedAssets.slice(0, 4).forEach((asset) => {
      ensureSpace(55);
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(10.5);
      doc.text(`[${asset.kind.toUpperCase()}] ${asset.title}`, margin, y);
      y += 14;
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(9.5);
      doc.text(
        `Projected Views: ${asset.projectedViews.toLocaleString()} · Projected New Subscribers: +${asset.projectedSubscribers.toLocaleString()}`,
        margin + 10,
        y
      );
      y += 14;
      const hookLines = doc.splitTextToSize(`Hook: ${asset.hook}`, pageWidth - margin * 2 - 10);
      doc.text(hookLines, margin + 10, y);
      y += hookLines.length * 12 + 8;
    });
  }

  if (payload.trends.length > 0) {
    ensureSpace(60);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(13);
    doc.text('4. AI Trend Forecasts', margin, y);
    y += 18;
    payload.trends.slice(0, 4).forEach((t) => {
      ensureSpace(40);
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(10);
      doc.text(`${t.topic} (Momentum ${t.momentumScore}/100 · ${t.predictedRetentionLift})`, margin, y);
      y += 13;
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(9.5);
      const angleLines = doc.splitTextToSize(t.recommendedAngle, pageWidth - margin * 2 - 10);
      doc.text(angleLines, margin + 10, y);
      y += angleLines.length * 12 + 8;
    });
  }

  if (payload.milestones.length > 0) {
    ensureSpace(60);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(13);
    doc.text('5. Project Roadmap, Budget & Risk Summary', margin, y);
    y += 18;
    const totalBudget = payload.milestones.reduce((s, m) => s + m.budgetUsd, 0);
    const totalSpent = payload.milestones.reduce((s, m) => s + m.spentUsd, 0);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(10);
    doc.text(`Total Allocated Budget: $${totalBudget.toLocaleString()} · Utilized: $${totalSpent.toLocaleString()}`, margin, y);
    y += 16;

    payload.milestones.forEach((m) => {
      ensureSpace(38);
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(9.5);
      doc.text(`${m.phase} — ${m.title} (${m.progressPct}% · $${m.budgetUsd.toLocaleString()})`, margin, y);
      y += 13;
      doc.setFont('helvetica', 'normal');
      const riskLines = doc.splitTextToSize(`Risk: ${m.riskSummary} | Mitigation: ${m.mitigationPlan}`, pageWidth - margin * 2 - 10);
      doc.text(riskLines, margin + 10, y);
      y += riskLines.length * 12 + 6;
    });
  }

  doc.save(`creatorpulse-report-${new Date().toISOString().slice(0, 10)}.pdf`);
}
