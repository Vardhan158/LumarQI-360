import type { AuthService } from '../../auth/index.js';
import type { SelectionAccountPort } from '../domain/ports.js';
import type { SelectionAccountSummary } from '../domain/types.js';

export class AuthSelectionAccountAdapter implements SelectionAccountPort {
  constructor(private readonly authService: AuthService) {}

  async getAccountById(userId: string): Promise<SelectionAccountSummary | null> {
    const user = await this.authService.getAccountSummary(userId);
    if (!user) return null;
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
