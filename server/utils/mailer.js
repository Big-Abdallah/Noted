import nodemailer from 'nodemailer'
import { mailConfigured } from '../config.js'

const mailer = mailConfigured
  ? nodemailer.createTransport({
      host: process.env.SMTP_HOST,
      port: Number(process.env.SMTP_PORT || 587),
      secure: process.env.SMTP_SECURE === 'true',
      auth: { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS },
    })
  : null

export async function sendOtp(email, code, purpose = 'verify-email') {
  if (!mailer) {
    const error = new Error('Email delivery is not configured. Add SMTP settings to .env.')
    error.status = 503
    throw error
  }

  const isPasswordReset = purpose === 'reset-password'
  await mailer.sendMail({
    from: process.env.MAIL_FROM,
    to: email,
    subject: isPasswordReset ? 'Your Noted password reset code' : 'Your Noted verification code',
    text: isPasswordReset
      ? `Your Noted password reset code is ${code}. It expires in 10 minutes. If you did not request this, ignore this email.`
      : `Your verification code is ${code}. It expires in 10 minutes.`,
    html: isPasswordReset
      ? `<p>Your Noted password reset code is:</p><p style="font-size:28px;font-weight:bold;letter-spacing:8px">${code}</p><p>It expires in 10 minutes. If you did not request this, ignore this email.</p>`
      : `<p>Your Noted verification code is:</p><p style="font-size:28px;font-weight:bold;letter-spacing:8px">${code}</p><p>It expires in 10 minutes. If you did not request this, you can ignore this email.</p>`,
  })
}
