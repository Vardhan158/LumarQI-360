import { User } from '../../auth/domain/User.js';
import type { SelectionAccountPort } from '../domain/ports.js';
import type { SelectionAccountSummary } from '../domain/types.js';

export class AuthSelectionAccountAdapter implements SelectionAccountPort {
  async getAccountById(
    userId: string,
  ): Promise<SelectionAccountSummary | null> {
    const user = await User.findById(userId).select(
      'name email phone role status',
    );
    if (!user) return null;
    return {
      id: user._id.toString(),
      name: user.name,
      email: user.email,
      mobileNumber: user.phone,
      role: user.role,
      status: user.status,
    };
  }
}
