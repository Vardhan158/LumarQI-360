import type { ArchitectSelectionService } from '../../architect-selection/index.js';
import type { ArchitectEngagementSummaryPort } from '../domain/ports.js';
import type { ArchitectEngagementSummary } from '../domain/types.js';

export class ArchitectSelectionSummaryAdapter implements ArchitectEngagementSummaryPort {
  constructor(private readonly selectionService: ArchitectSelectionService) {}

  async getSummaryForArchitect(
    architectUserId: string,
    now: Date = new Date()
  ): Promise<ArchitectEngagementSummary> {
    return this.selectionService.getDashboardSummaryForArchitect(architectUserId, now);
  }
}
