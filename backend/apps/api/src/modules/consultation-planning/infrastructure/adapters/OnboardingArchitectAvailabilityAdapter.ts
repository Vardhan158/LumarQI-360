import { ArchitectProfileModel } from '../../../onboarding/index.js';
import { ConsultationPlanningDomainError } from '../../domain/errors.js';
import type { ArchitectAvailabilityPort } from '../../domain/ports.js';
import type { ConsultationMode } from '../../domain/types.js';

const MODE_COMPATIBILITY_MAP: Record<ConsultationMode, Set<string>> = {
  online: new Set(['online', 'video', 'phone']),
  video: new Set(['video', 'online']),
  phone: new Set(['phone', 'online']),
  office_meeting: new Set(['office_meeting', 'in_person']),
  site_visit: new Set(['site_visit', 'in_person']),
  in_person: new Set(['in_person', 'office_meeting', 'site_visit']),
};

export class OnboardingArchitectAvailabilityAdapter implements ArchitectAvailabilityPort {
  async assertArchitectAvailable(input: {
    architectUserId: string;
    consultationDate: string;
    meetingMode: ConsultationMode;
  }): Promise<void> {
    const profile = await ArchitectProfileModel.findOne({
      userId: input.architectUserId,
    }).lean();

    if (!profile) {
      return;
    }

    if (profile.credentialStatus === 'rejected' || profile.credentialStatus === 'expired') {
      throw new ConsultationPlanningDomainError(
        `Architect cannot accept consultations while credential status is ${profile.credentialStatus}.`,
        409,
        'ARCHITECT_UNAVAILABLE'
      );
    }

    const availability = profile.availability;
    if (!availability) {
      return;
    }

    if (availability.status === 'unavailable') {
      throw new ConsultationPlanningDomainError(
        'Architect is currently marked unavailable for consultations.',
        409,
        'ARCHITECT_UNAVAILABLE'
      );
    }

    if (availability.availableFrom && /^\d{4}-\d{2}-\d{2}/.test(availability.availableFrom)) {
      const availableFromDate = availability.availableFrom.slice(0, 10);
      if (input.consultationDate < availableFromDate) {
        throw new ConsultationPlanningDomainError(
          `Architect is only available for consultations starting ${availableFromDate}.`,
          409,
          'ARCHITECT_NOT_AVAILABLE_ON_DATE',
          { availableFrom: availableFromDate }
        );
      }
    }

    const configuredModes = Array.isArray(availability.consultationModes)
      ? availability.consultationModes.map((m) => String(m).trim().toLowerCase()).filter(Boolean)
      : [];

    if (configuredModes.length > 0) {
      const compatibleSet = MODE_COMPATIBILITY_MAP[input.meetingMode] ?? new Set([input.meetingMode]);
      const supportsMode = configuredModes.some((mode) => compatibleSet.has(mode));
      if (!supportsMode) {
        throw new ConsultationPlanningDomainError(
          `Architect does not support "${input.meetingMode}" consultation mode. Supported modes: ${configuredModes.join(', ')}.`,
          409,
          'CONSULTATION_MODE_NOT_SUPPORTED',
          { supportedModes: configuredModes }
        );
      }
    }
  }
}
