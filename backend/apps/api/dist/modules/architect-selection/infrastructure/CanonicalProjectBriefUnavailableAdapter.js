/**
 * Honest anti-corruption adapter while the R01 `project-requirements` module
 * remains an unimplemented scaffold. Never fabricates canonical project briefs,
 * plot dimensions, or ownership verification states, and never substitutes
 * temporary Checkpoint 4 ProjectRequest fields as canonical R01 requirements.
 */
export class CanonicalProjectBriefUnavailableAdapter {
    async getProjectBriefByScope(input) {
        void input;
        return {
            available: false,
            blockerCode: 'R01_PROJECT_REQUIREMENTS_UNAVAILABLE',
            moduleStatus: 'not-implemented',
            reason: 'Canonical R01 Project Requirements module (modules/project-requirements) is currently an unimplemented scaffold with no persisted Project/ProjectBrief records or public read service. Connect ProjectRequirementsBriefAdapter once R01 is implemented.',
        };
    }
}
