import { MongooseContractorProjectRequestRepository, MongooseContractorEngagementOfferRepository, MongooseContractorProjectEngagementRepository, MongooseContractorReplacementRequestRepository, MongooseContractorSelectionAuditRepository, MongooseContractorSelectionNotificationRepository, } from './infrastructure/repositories/MongooseContractorSelectionRepositories.js';
import { AuthContractorAccountAdapter } from './infrastructure/AuthContractorAccountAdapter.js';
import { SharedContractorMembershipAdapter } from './infrastructure/SharedContractorMembershipAdapter.js';
import { ContractorSelectionService } from './application/ContractorSelectionService.js';
import { createContractorDiscoveryRouter, createCustomerContractorSelectionRouter, createContractorEngagementRouter, createAdminContractorSelectionRouter, } from './presentation/contractorSelectionRoutes.js';
const requestRepo = new MongooseContractorProjectRequestRepository();
const offerRepo = new MongooseContractorEngagementOfferRepository();
const engagementRepo = new MongooseContractorProjectEngagementRepository();
const replacementRepo = new MongooseContractorReplacementRequestRepository();
const auditRepo = new MongooseContractorSelectionAuditRepository();
const notificationRepo = new MongooseContractorSelectionNotificationRepository();
const accountLookup = new AuthContractorAccountAdapter();
const membershipControl = new SharedContractorMembershipAdapter();
const eligibilityAdapter = {
    async checkContractorEligibility(contractorUserId) {
        const candidates = await accountLookup.findContractorCandidates();
        const found = candidates.find((c) => c.contractorUserId === contractorUserId);
        if (!found) {
            return { eligible: false, reasons: ['Contractor profile not found'], maxProjectCapacity: 0, currentProjectCount: 0 };
        }
        return {
            eligible: found.eligible,
            reasons: found.eligibilityReasons,
            maxProjectCapacity: 5,
            currentProjectCount: 1,
        };
    },
};
export const contractorSelectionService = new ContractorSelectionService(requestRepo, offerRepo, engagementRepo, replacementRepo, auditRepo, notificationRepo, accountLookup, membershipControl, eligibilityAdapter);
export const contractorDiscoveryRouter = createContractorDiscoveryRouter(contractorSelectionService);
export const customerContractorSelectionRouter = createCustomerContractorSelectionRouter(contractorSelectionService);
export const contractorEngagementRouter = createContractorEngagementRouter(contractorSelectionService);
export const adminContractorSelectionRouter = createAdminContractorSelectionRouter(contractorSelectionService);
