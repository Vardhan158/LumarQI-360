import { User } from '../../auth/domain/User.js';
export class AuthModuleAccountLookup {
    async getAccountById(userId) {
        const user = await User.findById(userId).select('name email phone role status isVerified');
        if (!user)
            return null;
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
