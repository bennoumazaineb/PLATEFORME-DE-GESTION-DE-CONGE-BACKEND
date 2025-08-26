const mongoose = require('mongoose');
const bcrypt = require('bcrypt');
const crypto = require('crypto');
const { Schema } = mongoose;

const userSchema = new Schema({
  Nom_Prénom: {
    type: String,
    required: true,
    unique: true,
  },
  email: {
    type: String,
    required: true,
    unique: true,
  },
  département: {
    type: String,
  },
  Téléphone: {
    unique: true,
    type: Number,
    required: true,
    validate: {
      validator: function (v) {
        return /^\d{8}$/.test(v); // Vérifie si le numéro de téléphone contient exactement 8 chiffres
      },
      message: (props) => `${props.value} n'est pas un numéro de téléphone valide, veuillez saisir exactement 8 chiffres.`,
    },
  },
  annualLeaveBalance: { type: Number, default: 30 }, // Solde de congés annuels
  sickLeaveBalance: { type: Number, default: 60 }, // Solde de congés maladie

  password: {
    type: String,
    required: true,
  },
  role: {
    type: String,
    default: 'admin',
    enum: ["admin", "employee", "drh"]
  },
  refreshToken: {
    type: String,
  },
  isBlocked: {
    type: Boolean,
    default: false,
  },
  passwordChangedAt: Date,
  passwordResetToken: String,
  passwordResetExpires: Date,
}, { timestamps: true });

// Middleware pour hacher le mot de passe avant de sauvegarder
userSchema.pre('save', async function (next) {
  if (!this.isModified('password')) return next();
  const salt = await bcrypt.genSalt(10);
  this.password = await bcrypt.hash(this.password, salt);
  next();
});

// Méthode pour vérifier le mot de passe
userSchema.methods.isPasswordMatched = async function (enteredPassword) {
  return await bcrypt.compare(enteredPassword, this.password);
};

// Méthode pour créer un token de réinitialisation de mot de passe
userSchema.methods.createPasswordResetToken = async function () {
  const resettoken = crypto.randomBytes(32).toString('hex');
  this.passwordResetToken = crypto.createHash('sha256').update(resettoken).digest('hex');
  this.passwordResetExpires = Date.now() + 30 * 60 * 1000; // 30 minutes
  return resettoken;
};

module.exports = mongoose.model('User', userSchema);