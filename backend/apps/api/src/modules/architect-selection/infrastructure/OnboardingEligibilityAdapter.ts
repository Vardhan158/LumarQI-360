import type { OnboardingService } from '../../onboarding/index.js';
import type { ArchitectEligibilityPort } from '../domain/ports.js';
import type {
  ArchitectEligibilityCheckSnapshot,
  EligibleArchitectCandidate,
} from '../domain/types.js';

export class OnboardingEligibilityAdapter implements ArchitectEligibilityPort {
  constructor(private readonly onboardingService: OnboardingService) {}

  async checkArchitectEligibility(
    architectUserId: string,
    now: Date = new Date(),
  ): Promise<ArchitectEligibilityCheckSnapshot> {
    return this.onboardingService.checkArchitectSelectionEligibility(
      architectUserId,
      now,
    );
  }

  async listEligibleArchitects(
    now: Date = new Date(),
  ): Promise<EligibleArchitectCandidate[]> {
    return this.onboardingService.listArchitectCandidatesForSelection(now);
  }
}
