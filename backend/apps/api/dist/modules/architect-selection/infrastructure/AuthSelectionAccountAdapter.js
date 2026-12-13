export class AuthSelectionAccountAdapter {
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
        };
    }
}
