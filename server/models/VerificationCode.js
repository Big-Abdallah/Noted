import mongoose from 'mongoose'

const verificationCodeSchema = new mongoose.Schema({
  userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, unique: true },
  codeHash: { type: String, required: true },
  purpose: { type: String, enum: ['verify-email', 'reset-password'], default: 'verify-email' },
  expiresAt: { type: Date, required: true, expires: 0 },
  attempts: { type: Number, required: true, default: 0 },
  lastSentAt: { type: Date, required: true },
})

const VerificationCode = mongoose.model('VerificationCode', verificationCodeSchema)

export default VerificationCode
