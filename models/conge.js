const mongoose = require('mongoose');
const { Schema } = mongoose;

const congéschema = new Schema({
    affecte_par: {
        type: String,
        required: true,
        

    },
    type: {
        type: String,
        enum: ['Annuel', 'Maladie', 'Exceptionnel'],
        required: true
    },
    startDate: {
        type: Date,
        required: true
    },
    endDate: {
        type: Date,
        required: true
    },
    reason: {
        type: String
    },
    département: {
        type: String
    },
    joursCongé: { type: Number },
    status: {
        type: String,
        enum: ['En attente', 'Approuvé', 'Refusé'],
        default: 'En attente'
    },
    
    images: [
        {
          public_id: String,
          url: String,
        },
      ],
    rejectionReason: {
        type: String
    },
},
    { timestamps: true });

module.exports = mongoose.model('congé', congéschema);
