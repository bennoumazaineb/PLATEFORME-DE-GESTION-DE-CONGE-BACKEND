const express = require('express');
const { requestConge, getPendingConges,uploadImages, updateCongeStatus, exportToPDF,getCongesApprouves,exportToCSV,exportToExcel,getEmployeeConges, deleteConge,getAcceptedLeavesByMonth,getRejectedLeavesByMonth } = require('../controller/congéCtrl');
const {authMiddleware, isAdmin} = require("../middlewares/authMiddleware");
const router = express.Router();
const { FormPage1ImgResize, uploadPhoto } = require("../middlewares/uploadImages");

router.post('/request', requestConge); // Demande de congé
router.get('/pending', getPendingConges); // Liste des demandes en attente
router.get("/conge/approuves", getCongesApprouves);
router.put('/update/:id', updateCongeStatus); // Mise à jour du statut du congé
router.get('/conge/:id', getEmployeeConges); // Récupérer un congé par ID
// Route pour récupérer les congés approuvés

router.delete('/delete/:id', deleteConge); // Suppression d'une demande de congé
// Route pour les demandes acceptées par mois
router.get("/accepted-leaves-by-month", getAcceptedLeavesByMonth);

// Route pour les demandes refusées par mois
router.get("/rejected-leaves-by-month", getRejectedLeavesByMonth);
// Routes pour l'exportation
router.get('/export/pdf', exportToPDF);
router.get('/export/excel', exportToExcel);
router.get('/export/csv', exportToCSV);
router.put(
    "/upload",
    uploadPhoto.array("images", 10),
    FormPage1ImgResize,
uploadImages
  );
module.exports = router;
