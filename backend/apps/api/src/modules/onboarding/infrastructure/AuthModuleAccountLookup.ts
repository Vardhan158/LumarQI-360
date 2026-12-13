import type { AuthService } from '../../auth/index.js';
import type { AccountLookupPort } from '../domain/ports.js';
import type { AccountSummary } from '../domain/types.js';

export class AuthModuleAccountLookup implements AccountLookupPort {
  constructor(private readonly authService: AuthService) {}

  async getAccountById(userId: string): Promise<AccountSummary | null> {
    const user = await this.authService.getAccountSummary(userId);
    if (!user) return null;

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
