export class ArchitectSelectionSummaryAdapter {
    selectionService;
    constructor(selectionService) {
        this.selectionService = selectionService;
    }
    async getSummaryForArchitect(architectUserId, now = new Date()) {
        return this.selectionService.getDashboardSummaryForArchitect(architectUserId, now);
    }
}
