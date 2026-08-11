import { config } from './config';

export const sendOtpEmail = async (email: string, name: string, otp: string) => {
  const { serviceId, templateId, publicKey } = config.emailjs;

  if (!serviceId || !templateId || !publicKey) {
    console.error("[EMAIL] Missing Configuration: check your config.ts");
    throw new Error("Email configuration missing.");
  }

  const recipientEmail = email?.trim();
  if (!recipientEmail || !recipientEmail.includes('@')) {
      console.error("[EMAIL] Invalid or empty recipient address:", recipientEmail);
      throw new Error("A valid recipient email address is required.");
  }

  /**
   * Payload exactly matches the structure provided by the user to resolve 
   * the 'recipients address is empty' error.
   */
  const data = {
    service_id: serviceId,
    template_id: templateId,
    user_id: publicKey,
    template_params: {
      otp_code: otp,
      user_name: name || recipientEmail.split('@')[0],
      expiry_time: 5,
      to_email: recipientEmail,
    }
  };

  try {
    const response = await fetch('https://api.emailjs.com/api/v1.0/email/send', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(data),
    });

    if (response.ok) {
      console.log(`[EMAIL] OTP ${otp} transmitted to ${recipientEmail}`);
      return true;
    } else {
      const text = await response.text();
      console.error('EmailJS Error Response:', text);
      throw new Error(`EmailJS Error: ${text}`);
    }
  } catch (error) {
    console.error('Email Send Error:', error);
    throw error;
  }
};