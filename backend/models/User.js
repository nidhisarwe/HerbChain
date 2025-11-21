import mongoose from 'mongoose';
import bcrypt from 'bcryptjs';
 
const userSchema = new mongoose.Schema({
  name: { type: String, required: true },
  email: { type: String, required: true, unique: true },
  password: { type: String, required: true },
  role: {
    type: String,
    enum: ['admin', 'producer', 'processor', 'analyst', 'customer'],
    default: 'producer', 
    required: true
  }
}, { timestamps: true });

// Hash password before saving ONLY IF it has been modified (or is new)
userSchema.pre('save', async function(next) {
  try {
    // Only hash the password if it has been modified (or is new)
    if (!this.isModified('password')) {
      return next();
    }

    // Generate a salt with a cost factor of 12
    const salt = await bcrypt.genSalt(12);
    
    // Hash the password using the generated salt
    const hashedPassword = await bcrypt.hash(this.password, salt);
    
    // Replace the plaintext password with the hashed one
    this.password = hashedPassword;
    next();
  } catch (error) {
    next(error);
  }
});

// Method to check if entered password is correct
userSchema.methods.matchPassword = async function(enteredPassword) {
  try {
    // Use bcrypt's compare function to compare entered password with stored hash
    return await bcrypt.compare(enteredPassword, this.password);
  } catch (error) {
    console.error('Password comparison failed:', error);
    return false;
  }
};

// Add a static method to hash a password (useful for password resets, etc.)
userSchema.statics.hashPassword = async function(password) {
  const salt = await bcrypt.genSalt(12);
  return await bcrypt.hash(password, salt);
};

// Method to safely return user data without sensitive information
userSchema.methods.toJSON = function() {
  const userObject = this.toObject();
  delete userObject.password; // Remove password before sending
  return userObject;
};

const User = mongoose.model('User', userSchema);

export default User;
