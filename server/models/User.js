import mongoose from 'mongoose'

const userSchema = new mongoose.Schema({
  name: { type: String, trim: true, minlength: 3, maxlength: 60 },
  email: { type: String, required: true, unique: true, trim: true, lowercase: true },
  googleId: { type: String, unique: true, sparse: true },
  age: { type: Number, min: 18, max: 120 },
  phone: { type: String, trim: true, match: /^[0-9]{10,15}$/ },
  passwordHash: { type: String },
  passwordSalt: { type: String },
  verifiedAt: { type: Date, default: null },
}, { timestamps: true })

const User = mongoose.model('User', userSchema)

export default User
