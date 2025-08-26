const express = require('express');
const router = express.Router();
const {
  createUser,
  loginUserCtrl,
  getallUser,
  getaUser,
  updateUser,
  deleteaUser,
  logout,
  exportToPDFForDRH,
  exportToPDFForEmployees,
  exportToExcelForEmployees,
  exportToExcelForDRH,
  exportToCSVForDRH,
  exportToCSVForEmployees,
  getAllUsersRoleDRH,
  getAllUsersRoleEmployees,
  handleRefreshToken,
  resetPassword,
  forgotPasswordToken,
  getEmpCountByMonth,
  getAdmin,
  getallUsersExceptAdminAndEmployees,
  getallUsersaufemployees,
} = require('../controller/userCtrl');

// Routes pour l'authentification
router.post('/register', createUser);
router.post('/login', loginUserCtrl);
router.post('/logout', logout);
router.get('/refresh', handleRefreshToken);

// Routes pour la gestion des mots de passe
router.post('/forgot-password-token', forgotPasswordToken);
router.put('/reset-password/:token', resetPassword);

// Routes pour les utilisateurs
router.get('/all-users', getallUser);
router.get('/admin', getAdmin);
router.get('/all-user-saufemployeeAdmin', getallUsersExceptAdminAndEmployees);
router.get('/all-user-saufemployee', getallUsersaufemployees);

// Routes pour les rôles spécifiques
router.get('/role/drh', getAllUsersRoleDRH); // Récupérer tous les DRH
router.get('/role/employees', getAllUsersRoleEmployees); // Récupérer tous les employés

// Route pour le comptage des employés par mois
router.get('/employee/count-by-month', getEmpCountByMonth);

// Routes pour les exportations spécifiques
router.get('/export/drh/pdf', exportToPDFForDRH); // Exporter les DRH en PDF
router.get('/export/employees/pdf', exportToPDFForEmployees); // Exporter les employés en PDF
router.get('/export/drh/excel', exportToExcelForDRH); // Exporter les DRH en Excel
router.get('/export/employees/excel', exportToExcelForEmployees); // Exporter les employés en Excel
router.get('/export/drh/csv', exportToCSVForDRH); // Exporter les DRH en CSV
router.get('/export/employees/csv', exportToCSVForEmployees); // Exporter les employés en CSV

// Routes pour les opérations CRUD sur un utilisateur spécifique
router.get('/:id', getaUser); // Doit être placée après les routes spécifiques
router.put('/:id', updateUser); // Doit être placée après les routes spécifiques
router.delete('/:id', deleteaUser); // Doit être placée après les routes spécifiques

module.exports = router;