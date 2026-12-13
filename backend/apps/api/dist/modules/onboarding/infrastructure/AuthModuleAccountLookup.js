export class AuthModuleAccountLookup {
    authService;
    constructor(authService) {
        this.authService = authService;
    }
    async getAccountById(userId) {
        const user = await this.authService.getAccountSummary(userId);
        if (!user)
            return null;
        return {
            id: user.id,
            name: user.name,
            email: user.email,
            mobileNumber: user.mobileNumber,
            role: user.role,
            status: user.status,
            emailVerified: user.emailVerified,
            mobileVerified: user.mobileVerified,
            architectProfileSeed: user.architectProfile
                ? {
                    licenseNumber: user.architectProfile.licenseNumber,
                    firmName: user.architectProfile.firmName,
                    specialization: user.architectProfile.specialization,
                    yearsOfExperience: user.architectProfile.yearsOfExperience,
                }
                : undefined,
        };
    }
}
