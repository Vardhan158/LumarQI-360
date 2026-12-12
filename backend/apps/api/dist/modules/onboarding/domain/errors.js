export class OnboardingDomainError extends Error {
    statusCode;
    code;
    details;
    constructor(message, statusCode = 400, code = 'ONBOARDING_ERROR', details) {
        super(message);
        this.name = 'OnboardingDomainError';
        this.statusCode = statusCode;
        this.code = code;
        this.details = details;
    }
}
