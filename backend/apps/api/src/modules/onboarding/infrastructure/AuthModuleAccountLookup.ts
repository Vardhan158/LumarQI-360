import { User } from '../../auth/domain/User.js';
import type { AccountLookupPort } from '../domain/ports.js';
import type { AccountSummary } from '../domain/types.js';

export class AuthModuleAccountLookup implements AccountLookupPort {
  async getAccountById(userId: string): Promise<AccountSummary | null> {
    const user = await User.findById(userId).select('name email phone role status isVerified');
    if (!user) return null;

    return {
      id: user._id.toString(),
      name: user.name,
      email: user.email,
      mobileNumber: user.phone,
      role: user.role,
      status: user.status === 'pending' ? 'pending_verification' : user.status,
      emailVerified: user.isVerified,
      mobileVerified: user.isVerified,
    };
  }
}
