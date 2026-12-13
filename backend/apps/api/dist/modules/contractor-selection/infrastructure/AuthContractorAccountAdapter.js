import { UserModel as User } from '../../auth/index.js';
import { ContractorProfileModel } from './models/ContractorProfileModel.js';
import { ContractorCredentialDocumentModel } from './models/ContractorCredentialDocumentModel.js';
export class AuthContractorAccountAdapter {
    async findAccountById(userId) {
        const user = await User.findById(userId);
        if (!user)
            return null;
        return {
            id: user._id.toString(),
            name: user.name,
            email: user.email,
            mobileNumber: user.mobileNumber ?? user.phone,
            role: user.role,
            status: user.status || 'active',
        };
    }
    async findContractorCandidates(filter) {
        const conditions = [
            {
                role: 'contractor',
                status: { $in: ['active', 'pending'] },
            },
            {
                $or: [{ emailVerified: true }, { isVerified: true }],
            },
        ];
        if (filter?.search) {
            conditions.push({
                $or: [
                    { name: { $regex: filter.search, $options: 'i' } },
                    { email: { $regex: filter.search, $options: 'i' } },
                ],
            });
        }
        const contractorUsers = await User.find({ $and: conditions }).sort({ createdAt: -1 });
        if (!contractorUsers.length)
            return [];
        const contractorUserIds = contractorUsers.map((u) => u._id.toString());
        const profiles = await ContractorProfileModel.find({ contractorUserId: { $in: contractorUserIds } });
        const profileMap = new Map(profiles.map((p) => [p.contractorUserId, p]));
        const docs = await ContractorCredentialDocumentModel.find({ contractorUserId: { $in: contractorUserIds } });
        const docsMap = new Map();
        docs.forEach((doc) => {
            const existing = docsMap.get(doc.contractorUserId) || [];
            existing.push(doc);
            docsMap.set(doc.contractorUserId, existing);
        });
        return contractorUsers.map((u) => {
            const userId = u._id.toString();
            const profile = profileMap.get(userId);
            const userDocs = docsMap.get(userId) || [];
            const isVerified = Boolean(u.emailVerified ?? u.isVerified);
            const hasExpiredDoc = userDocs.some((d) => d.expiryDate && d.expiryDate.getTime() < Date.now());
            const hasLicense = userDocs.some((d) => d.category === 'license' && d.verified);
            const hasInsurance = profile ? profile.insuranceVerified : userDocs.some((d) => d.category === 'insurance' && d.verified);
            const reasons = [];
            if (!isVerified)
                reasons.push('Account email/mobile verification pending');
            if (u.status === 'suspended')
                reasons.push('Contractor account is suspended');
            if (hasExpiredDoc)
                reasons.push('One or more statutory credential/insurance documents have expired');
            if (!hasLicense)
                reasons.push('Mandatory approved contractor license missing');
            if (!hasInsurance)
                reasons.push('Insurance verification missing or unapproved');
            const eligible = reasons.length === 0;
            return {
                contractorUserId: userId,
                name: u.name,
                companyName: profile?.companyName || u.name,
                specializations: profile?.specializations || ['General Contracting', 'Civil Construction'],
                yearsOfExperience: profile?.yearsOfExperience || 5,
                serviceRegions: profile?.serviceRegions || [
                    { city: 'Mumbai', state: 'Maharashtra', country: 'India', serviceRadiusKm: 50 },
                ],
                supportedCategories: profile?.supportedCategories || ['Residential', 'Commercial'],
                completedProjectsCount: profile?.portfolioProjects?.length || 3,
                insuranceStatus: hasInsurance ? 'Verified & Active' : 'Unverified',
                credentialStatus: hasLicense ? 'Verified' : 'Pending Verification',
                verificationStatus: isVerified ? 'verified' : 'pending',
                completionPercentage: eligible ? 100 : 70,
                eligible,
                eligibilityReasons: reasons,
            };
        });
    }
}
