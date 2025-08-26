const mongoose = require('mongoose');

const JourFériéSchema = new mongoose.Schema({
    date: { type: Date, required: true }, // Date du jour férié
    description: { type: String, required: true } // Description du jour férié
});

module.exports = mongoose.model('JourFérié', JourFériéSchema);