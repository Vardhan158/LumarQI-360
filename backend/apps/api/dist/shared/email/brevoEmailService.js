import { config } from '../../config.js';
export async function sendBrevoEmail(params) {
    const apiKey = config.BREVO_API_KEY || process.env.BREVO_API_KEY;
    if (!apiKey) {
        console.log(`[BREVO EMAIL SERVICE] Notice: BREVO_API_KEY not provided. Simulated delivery to ${params.toEmail}.`);
        return { success: true, messageId: `simulated-brevo-${Date.now()}` };
    }
    try {
        const response = await fetch('https://api.brevo.com/v3/smtp/email', {
            method: 'POST',
            headers: {
                'accept': 'application/json',
                'api-key': apiKey,
                'content-type': 'application/json',
            },
            body: JSON.stringify({
                sender: {
                    name: config.BREVO_SENDER_NAME,
                    email: config.BREVO_SENDER_EMAIL,
                },
                to: [
                    {
                        email: params.toEmail,
                        name: params.toName || params.toEmail,
                    },
                ],
                subject: params.subject,
                htmlContent: params.htmlContent,
                ...(params.textContent ? { textContent: params.textContent } : {}),
            }),
        });
        const data = await response.json();
        if (!response.ok) {
            const errMsg = (data && (data.message || data.error)) || `HTTP ${response.status}`;
            console.error(`[BREVO API ERROR] Delivery to ${params.toEmail} failed: ${errMsg}`);
            throw new Error(`Brevo email delivery failed: ${errMsg}`);
        }
        console.log(`[BREVO API SUCCESS] Email dispatched to ${params.toEmail}. Message ID: ${data.messageId}`);
        return { success: true, messageId: data.messageId };
    }
    catch (error) {
        const msg = error instanceof Error ? error.message : 'Brevo email service error';
        console.error(`[BREVO API FAILURE] ${msg}`);
        throw new Error(msg);
    }
}
export async function sendOtpEmailViaBrevo(toEmail, name, otpCode) {
    const activationUrl = `${config.WEB_ORIGIN.split(',')[0].trim().replace(/\/$/, '')}/verify?email=${encodeURIComponent(toEmail)}`;
    const htmlContent = `
    <div style="font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif; max-width: 600px; margin: 0 auto; padding: 24px; border: 1px solid #e2e8f0; border-radius: 12px; background-color: #ffffff;">
      <div style="text-align: center; padding-bottom: 20px; border-bottom: 1px solid #f1f5f9;">
        <h1 style="color: #2563eb; margin: 0; font-size: 24px; font-weight: 800;">🏗️ LumarQI Build360</h1>
        <p style="color: #64748b; font-size: 13px; margin-top: 4px; font-weight: 600;">Enterprise Construction Management Platform</p>
      </div>

      <div style="padding: 24px 0;">
        <h2 style="color: #0f172a; margin-top: 0; font-size: 18px; font-weight: 700;">Account Verification Required</h2>
        <p style="color: #334155; font-size: 14px; line-height: 1.6;">Hello <strong>${name}</strong>,</p>
        <p style="color: #334155; font-size: 14px; line-height: 1.6;">Use the following 6-digit verification code to activate your LumarQI Build360 account. If an administrator invited you, you can set your sign-in password on the activation page:</p>

        <p style="text-align: center; margin: 18px 0;"><a href="${activationUrl}" style="display: inline-block; background: #2563eb; color: #ffffff; text-decoration: none; font-weight: 700; font-size: 13px; padding: 11px 18px; border-radius: 8px;">Activate your account</a></p>

        <div style="text-align: center; margin: 28px 0;">
          <span style="font-size: 32px; font-weight: 800; letter-spacing: 8px; color: #2563eb; background-color: #eff6ff; padding: 14px 28px; border-radius: 10px; border: 1px dashed #60a5fa; display: inline-block;">${otpCode}</span>
        </div>

        <p style="color: #64748b; font-size: 12px; line-height: 1.5;">This code is valid for <strong>10 minutes</strong>. Do not share this code with anyone for security purposes.</p>
      </div>

      <div style="text-align: center; color: #94a3b8; font-size: 12px; border-top: 1px solid #f1f5f9; padding-top: 16px;">
        <p style="margin: 0;">&copy; ${new Date().getFullYear()} LumarQI Enterprise Construction Platform. All rights reserved.</p>
      </div>
    </div>
  `;
    const res = await sendBrevoEmail({
        toEmail,
        toName: name,
        subject: 'LumarQI Build360 - Account Verification Code',
        htmlContent,
    });
    return res.success;
}
export async function sendPasswordResetEmailViaBrevo(toEmail, name, otpCode) {
    const htmlContent = `
    <div style="font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif; max-width: 600px; margin: 0 auto; padding: 24px; border: 1px solid #e2e8f0; border-radius: 12px; background-color: #ffffff;">
      <div style="text-align: center; padding-bottom: 20px; border-bottom: 1px solid #f1f5f9;">
        <h1 style="color: #2563eb; margin: 0; font-size: 24px; font-weight: 800;">🏗️ LumarQI Build360</h1>
        <p style="color: #64748b; font-size: 13px; margin-top: 4px; font-weight: 600;">Enterprise Construction Management Platform</p>
      </div>

      <div style="padding: 24px 0;">
        <h2 style="color: #0f172a; margin-top: 0; font-size: 18px; font-weight: 700;">Password Reset Verification</h2>
        <p style="color: #334155; font-size: 14px; line-height: 1.6;">Hello <strong>${name}</strong>,</p>
        <p style="color: #334155; font-size: 14px; line-height: 1.6;">We received a request to reset your password for your LumarQI Build360 account. Please use the following 6-digit OTP code to authorize your password reset:</p>

        <div style="text-align: center; margin: 28px 0;">
          <span style="font-size: 32px; font-weight: 800; letter-spacing: 8px; color: #dc2626; background-color: #fef2f2; padding: 14px 28px; border-radius: 10px; border: 1px dashed #fca5a5; display: inline-block;">${otpCode}</span>
        </div>

        <p style="color: #64748b; font-size: 12px; line-height: 1.5;">This OTP code is valid for <strong>10 minutes</strong>. If you did not request a password reset, please ignore this email or contact support immediately.</p>
      </div>

      <div style="text-align: center; color: #94a3b8; font-size: 12px; border-top: 1px solid #f1f5f9; padding-top: 16px;">
        <p style="margin: 0;">&copy; ${new Date().getFullYear()} LumarQI Enterprise Construction Platform. All rights reserved.</p>
      </div>
    </div>
  `;
    const res = await sendBrevoEmail({
        toEmail,
        toName: name,
        subject: 'LumarQI Build360 - Password Reset Verification Code',
        htmlContent,
    });
    return res.success;
}
export async function sendBrevoSms(toPhone, content) {
    const apiKey = config.BREVO_API_KEY || process.env.BREVO_API_KEY;
    if (!apiKey) {
        console.log(`[BREVO SMS SERVICE] Notice: BREVO_API_KEY not configured. Simulated SMS delivery to Mobile: ${toPhone}.`);
        return { success: true, messageId: `simulated-sms-${Date.now()}` };
    }
    try {
        const response = await fetch('https://api.brevo.com/v3/transactionalSMS/sms', {
            method: 'POST',
            headers: {
                'accept': 'application/json',
                'api-key': apiKey,
                'content-type': 'application/json',
            },
            body: JSON.stringify({
                sender: 'LumarQI',
                recipient: toPhone.replace(/[\s\-\(\)]/g, ''),
                content,
                type: 'transactional',
            }),
        });
        const data = await response.json();
        if (!response.ok) {
            const errMsg = (data && (data.message || data.error)) || `HTTP ${response.status}`;
            console.error(`[BREVO SMS ERROR] Delivery to ${toPhone} failed: ${errMsg}`);
            throw new Error(`SMS delivery failed: ${errMsg}`);
        }
        console.log(`[BREVO SMS SUCCESS] Transactional SMS dispatched to Mobile: ${toPhone}. Message ID: ${data.messageId}`);
        return { success: true, messageId: data.messageId };
    }
    catch (error) {
        const msg = error instanceof Error ? error.message : 'SMS delivery service failure';
        console.error(`[BREVO SMS FAILURE] ${msg}`);
        throw new Error(msg);
    }
}
