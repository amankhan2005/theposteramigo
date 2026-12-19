import mongoose from 'mongoose';
import bcrypt from 'bcryptjs';

export const addressFields = {
  name: { type: String, required: true, trim: true },
  phone: { type: String, required: true },
  email: { type: String, trim: true, lowercase: true },
  address: { type: String, required: true, trim: true },
  landmark: { type: String, trim: true },
  city: { type: String, required: true, trim: true },
  state: { type: String, required: true },
  pincode: { type: String, required: true },
};

const userSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true },
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },
    phone: { type: String },
    // Accounts made with Google have no password: they sign in with Google.
    password: { type: String, required() { return !this.googleId; }, select: false },
    // Google's permanent ID for the person ("sub"). Set when they first continue with Google.
    googleId: { type: String, unique: true, sparse: true, select: false },
    role: { type: String, enum: ['user', 'admin'], default: 'user' },
    // Goes up by one when the password changes: every session made before then stops working (see middleware/auth.js)
    tokenVersion: { type: Number, default: 0 },
    passwordChangedAt: Date,
    addresses: [new mongoose.Schema(addressFields)],
  },
  { timestamps: true }
);

userSchema.pre('save', async function hashPassword() {
  if (this.isModified('password')) this.password = await bcrypt.hash(this.password, 12);
});

userSchema.methods.checkPassword = function checkPassword(plain) {
  return this.password ? bcrypt.compare(plain, this.password) : Promise.resolve(false);
};

userSchema.methods.toPublic = function toPublic() {
  const { _id, name, email, phone, role, addresses } = this;
  return { _id, name, email, phone, role, addresses };
};

export default mongoose.model('User', userSchema);
