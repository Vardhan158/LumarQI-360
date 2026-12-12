export class OnboardingEligibilityAdapter {
    onboardingService;
    constructor(onboardingService) {
        this.onboardingService = onboardingService;
    }
    async checkArchitectEligibility(architectUserId, now = new Date()) {
        return this.onboardingService.checkArchitectSelectionEligibility(architectUserId, now);
    }
    async listEligibleArchitects(now = new Date()) {
        return this.onboardingService.listArchitectCandidatesForSelection(now);
    }
}
