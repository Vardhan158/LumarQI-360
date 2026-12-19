import { Otp } from '../domain/Otp.js';
import { OtpResendLog } from '../domain/OtpResendLog.js';
import { User } from '../domain/User.js';
import { deliverOtpNotification, generateSecureOtp, hashOtp } from './authUtils.js';

type ActivationRecipient = { email: string; phone: string; name: string };

export async function sendAccountActivationInvitation(recipient: ActivationRecipient): Promise<void> {
  const email = recipient.email.trim().toLowerCase();
  await User.updateOne({ email, isVerified: false }, { $set: { requiresPasswordSetup: true } });
  await Otp.updateMany({ email, purpose: 'account_verification', consumed: false }, { consumed: true });
  const otpCode = generateSecureOtp();
  const otp = await Otp.create({ email, otpHash: hashOtp(otpCode), purpose: 'account_verification', attempts: 0, consumed: false, expiresAt: new Date(Date.now() + 10 * 60 * 1000), lastResentAt: new Date() });
  await OtpResendLog.create({ email, purpose: 'account_verification', expiresAt: new Date(Date.now() + 3600000) }).catch(() => {});
  try {
    await deliverOtpNotification({ email, phone: recipient.phone, name: recipient.name }, otpCode, 'account_verification');
  } catch (error) {
    await Otp.deleteOne({ _id: otp._id });
    throw error;
  }
}
