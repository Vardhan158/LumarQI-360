import { User } from '../../auth/domain/User.js';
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
            mobileNumber: user.phone,
            role: user.role,
            status: user.status || 'active',
        };
    }
    async findContractorCandidates(filter) {
        const userQuery = {
            role: 'contractor',
            status: 'active',
            isVerified: true,
        };
        if (filter?.search) {
            userQuery.$or = [
                { name: { $regex: filter.search, $options: 'i' } },
                { email: { $regex: filter.search, $options: 'i' } },
            ];
        }
        const contractorUsers = await User.find(userQuery).sort({ createdAt: -1 });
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
            const specializations = Array.isArray(profile?.specializations) ? profile.specializations : [];
            const serviceRegions = Array.isArray(profile?.serviceRegions) ? profile.serviceRegions : [];
            const isIncomplete = !profile?.companyName || !profile?.companyRegistrationNumber || specializations.length === 0 || serviceRegions.length === 0 || Number(profile?.yearsOfExperience || 0) <= 0 || Number(profile?.workforceCapacity || 0) <= 0 || userDocs.length === 0;
            const hasExpiredDoc = userDocs.some((d) => d.expiryDate && d.expiryDate.getTime() < Date.now());
            const hasLicense = userDocs.some((d) => d.category === 'license' && d.verified);
            const hasInsurance = !!profile?.insuranceVerified || userDocs.some((d) => d.category === 'insurance' && d.verified);
            const reasons = [];
            if (!u.isVerified)
                reasons.push('Account email/mobile verification pending');
            if (u.status === 'suspended')
                reasons.push('Contractor account is suspended');
            if (!profile || profile.credentialStatus !== 'verified')
                reasons.push('Provider credentials have not been approved');
            if (isIncomplete)
                reasons.push('Contractor profile is incomplete or missing mandatory fields / credential documents');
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
                verificationStatus: u.isVerified ? 'verified' : 'pending',
                completionPercentage: eligible ? 100 : 70,
                eligible,
                eligibilityReasons: reasons,
            };
        }).filter((candidate) => candidate.eligible);
    }
}
