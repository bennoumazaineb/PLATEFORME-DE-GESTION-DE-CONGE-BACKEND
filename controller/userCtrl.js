const { generateRefreshToken } = require("../config/refreshtoken");
const crypto = require("crypto");
const jwt = require("jsonwebtoken");
const sendEmail = require("./emailCtrl");
const { generateToken } = require("../config/jwtToken");
const User = require("../models/userModel");
const asyncHandler = require("express-async-handler");
const { validateMongoDbId } = require("../utils/validateMongodbId");

const PdfPrinter = require('pdfmake');
const ExcelJS = require('exceljs');
const { Parser } = require('json2csv');

// Créer un utilisateur
const createUser = asyncHandler(async (req, res) => {
  const { email, password, Nom_Prénom, Téléphone, role,département } = req.body;

  if (!email || !password || !Nom_Prénom || !Téléphone|| !département) {
    throw new Error("Tous les champs sont obligatoires: email, password, Nom_Prénom, Téléphone,département");
  }

  // Vérifier si un utilisateur existe déjà avec cet email
  const existingEmailUser = await User.findOne({ email });
  if (existingEmailUser) {
    throw new Error("Cet email est déjà utilisé.");
  }

  // Vérifier si un utilisateur existe déjà avec ce Nom_Prénom
  const existingNameUser = await User.findOne({ Nom_Prénom });
  if (existingNameUser) {
    throw new Error("Ce nom est déjà utilisé.");
  }

  // Vérifier si un utilisateur existe déjà avec ce Téléphone
  const existingPhoneUser = await User.findOne({ Téléphone });
  if (existingPhoneUser) {
    throw new Error("Ce numéro de téléphone est déjà utilisé.");
  }

  // Créer un nouvel utilisateur
  const newUser = await User.create({
    email,
    password,
    Nom_Prénom,
    Téléphone,
    role,
    département
  });

  // Envoyer un e-mail de bienvenue après la création de l'utilisateur
  await sendWelcomeEmail(email, password);

  res.json(newUser);
});

// Envoyer un e-mail de bienvenue
const sendWelcomeEmail = async (email, password) => {
  const loginURL = `http://localhost:3000/auth/login`;
  const data = {
    to: email,
    subject: "Bienvenue sur la plateforme de Gestion de Congés !",
    text: `Bonjour et bienvenue sur notre plateforme de Gestion de Congés !

Votre compte a été créé avec succès. Voici vos informations de connexion :
- Email : ${email}
- Mot de passe : ${password}

Pour accéder à votre compte, veuillez cliquer sur le lien suivant : ${loginURL}

Nous vous souhaitons une excellente expérience sur notre plateforme !

Cordialement,
L'équipe de Gestion de Congés
`,
    html: `<p>Bonjour et bienvenue sur notre plateforme de <strong>Gestion de Congés</strong> !</p>
<p>Votre compte a été créé avec succès. Voici vos informations de connexion :</p>
<ul>
  <li><strong>Email</strong> : ${email}</li>
  <li><strong>Mot de passe</strong> : ${password}</li>
</ul>
<p>Pour accéder à votre compte, veuillez cliquer sur le lien suivant : <a href="${loginURL}">Se connecter</a></p>
<p>Nous vous souhaitons une excellente expérience sur notre plateforme !</p>
<p>Cordialement,<br>L'équipe de <strong>Gestion de Congés</strong></p>`,
  };
  await sendEmail(data);
};

// Exporter en PDF

const fs = require("fs");



// Définir les polices
const fonts = {
  Helvetica: {
    normal: 'Helvetica',
    bold: 'Helvetica-Bold',
    italics: 'Helvetica-Oblique',
    bolditalics: 'Helvetica-BoldOblique',
  },
};

const exportToPDFForDRH = asyncHandler(async (req, res) => {
  try {
    const users = await User.find({ role: 'drh' }); // Récupérer uniquement les DRH

    // Définir le contenu du PDF avec un tableau stylisé
    const docDefinition = {
      content: [
        { text: "Liste des DRH", style: "header" },
        {
          table: {
            headerRows: 1,
            widths: ['auto', 'auto', 'auto', 'auto', 'auto', 'auto'],
            body: [
              [
                { text: "Nom", style: "tableHeader" },
                { text: "Email", style: "tableHeader" },
                { text: "Téléphone", style: "tableHeader" },
                { text: "Rôle", style: "tableHeader" },
                { text: "Congés Annuels", style: "tableHeader" },
                { text: "Congés Maladie", style: "tableHeader" },
              ],
              ...users.map((user) => [
                { text: user.Nom_Prénom, style: "tableCell" },
                { text: user.email, style: "tableCell" },
                { text: user.Téléphone, style: "tableCell" },
                { text: user.role, style: "tableCell" },
                { text: user.annualLeaveBalance.toString(), style: "tableCell" },
                { text: user.sickLeaveBalance.toString(), style: "tableCell" },
              ]),
            ],
          },
          layout: {
            hLineWidth: (i) => (i === 0 || i === 1 || i === users.length + 1) ? 2 : 1, // Lignes épaisses pour la première, deuxième et dernière ligne
            vLineWidth: () => 0, // Pas de lignes verticales
            hLineColor: (i) => (i === 0 || i === 1 || i === users.length + 1) ? '#007BFF' : '#DDDDDD', // Couleur des lignes
            paddingTop: () => 5,
            paddingBottom: () => 5,
          },
        },
      ],
      styles: {
        header: {
          fontSize: 24,
          bold: true,
          margin: [0, 0, 0, 20],
          alignment: 'center',
          color: '#007BFF', // Couleur bleue pour le titre
        },
        tableHeader: {
          bold: true,
          fontSize: 12,
          color: '#FFFFFF', // Texte blanc
          fillColor: '#007BFF', // Fond bleu pour les en-têtes
          alignment: 'center',
          margin: [0, 5, 0, 5],
        },
        tableCell: {
          fontSize: 11,
          color: '#333333', // Texte sombre
          margin: [0, 5, 0, 5],
        },
      },
      defaultStyle: {
        font: 'Helvetica', // Police par défaut
      },
    };

    // Créer le PDF
    const printer = new PdfPrinter(fonts);
    const pdfDoc = printer.createPdfKitDocument(docDefinition);

    // Configurer les en-têtes de la réponse
    res.setHeader("Content-Type", "application/pdf");
    res.setHeader("Content-Disposition", "attachment; filename=drh_list.pdf");

    // Envoyer le PDF en réponse
    pdfDoc.pipe(res);
    pdfDoc.end();
  } catch (error) {
    console.error("Erreur lors de la génération du PDF pour les DRH :", error);
    res.status(500).json({ message: "Erreur lors de la génération du PDF pour les DRH" });
  }
});

const exportToPDFForEmployees = asyncHandler(async (req, res) => {
  try {
    const users = await User.find({ role: 'employee' }); // Récupérer uniquement les employés

    // Définir le contenu du PDF avec un tableau stylisé
    const docDefinition = {
      content: [
        { text: "Liste des Employés", style: "header" },
        {
          table: {
            headerRows: 1,
            widths: ['auto', 'auto', 'auto', 'auto', 'auto', 'auto'],
            body: [
              [
                { text: "Nom", style: "tableHeader" },
                { text: "Email", style: "tableHeader" },
                { text: "Téléphone", style: "tableHeader" },
                { text: "Rôle", style: "tableHeader" },
                { text: "Congés Annuels", style: "tableHeader" },
                { text: "Congés Maladie", style: "tableHeader" },
              ],
              ...users.map((user) => [
                { text: user.Nom_Prénom, style: "tableCell" },
                { text: user.email, style: "tableCell" },
                { text: user.Téléphone, style: "tableCell" },
                { text: user.role, style: "tableCell" },
                { text: user.annualLeaveBalance.toString(), style: "tableCell" },
                { text: user.sickLeaveBalance.toString(), style: "tableCell" },
              ]),
            ],
          },
          layout: {
            hLineWidth: (i) => (i === 0 || i === 1 || i === users.length + 1) ? 2 : 1, // Lignes épaisses pour la première, deuxième et dernière ligne
            vLineWidth: () => 0, // Pas de lignes verticales
            hLineColor: (i) => (i === 0 || i === 1 || i === users.length + 1) ? '#007BFF' : '#DDDDDD', // Couleur des lignes
            paddingTop: () => 5,
            paddingBottom: () => 5,
          },
        },
      ],
      styles: {
        header: {
          fontSize: 24,
          bold: true,
          margin: [0, 0, 0, 20],
          alignment: 'center',
          color: '#007BFF', // Couleur bleue pour le titre
        },
        tableHeader: {
          bold: true,
          fontSize: 12,
          color: '#FFFFFF', // Texte blanc
          fillColor: '#007BFF', // Fond bleu pour les en-têtes
          alignment: 'center',
          margin: [0, 5, 0, 5],
        },
        tableCell: {
          fontSize: 11,
          color: '#333333', // Texte sombre
          margin: [0, 5, 0, 5],
        },
      },
      defaultStyle: {
        font: 'Helvetica', // Police par défaut
      },
    };

    // Créer le PDF
    const printer = new PdfPrinter(fonts);
    const pdfDoc = printer.createPdfKitDocument(docDefinition);

    // Configurer les en-têtes de la réponse
    res.setHeader("Content-Type", "application/pdf");
    res.setHeader("Content-Disposition", "attachment; filename=employees_list.pdf");

    // Envoyer le PDF en réponse
    pdfDoc.pipe(res);
    pdfDoc.end();
  } catch (error) {
    console.error("Erreur lors de la génération du PDF pour les employés :", error);
    res.status(500).json({ message: "Erreur lors de la génération du PDF pour les employés" });
  }
});
const exportToExcelForEmployees = asyncHandler(async (req, res) => {
  try {
    const users = await User.find({ role: 'employee' }); // Récupérer uniquement les employés

    // Créer un nouveau classeur Excel
    const workbook = new ExcelJS.Workbook();
    const worksheet = workbook.addWorksheet('Employés');

    // Ajouter les en-têtes de colonnes avec style
    worksheet.columns = [
      { header: 'Nom', key: 'Nom_Prénom', width: 30 },
      { header: 'Email', key: 'email', width: 30 },
      { header: 'Téléphone', key: 'Téléphone', width: 15 },
      { header: 'Rôle', key: 'role', width: 15 },
      { header: 'Congés Annuels', key: 'annualLeaveBalance', width: 15 },
      { header: 'Congés Maladie', key: 'sickLeaveBalance', width: 15 },
    ];

    // Style pour les en-têtes
    worksheet.getRow(1).eachCell((cell) => {
      cell.fill = {
        type: 'pattern',
        pattern: 'solid',
        fgColor: { argb: '007BFF' }, // Fond bleu
      };
      cell.font = {
        bold: true,
        color: { argb: 'FFFFFF' }, // Texte blanc
      };
      cell.alignment = { vertical: 'middle', horizontal: 'center' };
    });

    // Ajouter les données des employés
    users.forEach((user) => {
      worksheet.addRow({
        Nom_Prénom: user.Nom_Prénom,
        email: user.email,
        Téléphone: user.Téléphone,
        role: user.role,
        annualLeaveBalance: user.annualLeaveBalance,
        sickLeaveBalance: user.sickLeaveBalance,
      });
    });

    // Envoyer le fichier Excel en réponse
    res.setHeader(
      'Content-Type',
      'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
    );
    res.setHeader('Content-Disposition', 'attachment; filename=employees_list.xlsx');
    await workbook.xlsx.write(res);
    res.end();
  } catch (error) {
    console.error("Erreur lors de l'exportation des employés en Excel :", error);
    res.status(500).json({ message: "Erreur lors de l'exportation des employés en Excel" });
  }
});
// Exporter en Excel
const exportToExcelForDRH = asyncHandler(async (req, res) => {
  try {
    const users = await User.find({ role: 'drh' }); // Récupérer uniquement les DRH

    // Créer un nouveau classeur Excel
    const workbook = new ExcelJS.Workbook();
    const worksheet = workbook.addWorksheet('DRH');

    // Ajouter les en-têtes de colonnes avec style
    worksheet.columns = [
      { header: 'Nom', key: 'Nom_Prénom', width: 30 },
      { header: 'Email', key: 'email', width: 30 },
      { header: 'Téléphone', key: 'Téléphone', width: 15 },
      { header: 'Rôle', key: 'role', width: 15 },
      { header: 'Congés Annuels', key: 'annualLeaveBalance', width: 15 },
      { header: 'Congés Maladie', key: 'sickLeaveBalance', width: 15 },
    ];

    // Style pour les en-têtes
    worksheet.getRow(1).eachCell((cell) => {
      cell.fill = {
        type: 'pattern',
        pattern: 'solid',
        fgColor: { argb: '007BFF' }, // Fond bleu
      };
      cell.font = {
        bold: true,
        color: { argb: 'FFFFFF' }, // Texte blanc
      };
      cell.alignment = { vertical: 'middle', horizontal: 'center' };
    });

    // Ajouter les données des DRH
    users.forEach((user) => {
      worksheet.addRow({
        Nom_Prénom: user.Nom_Prénom,
        email: user.email,
        Téléphone: user.Téléphone,
        role: user.role,
        annualLeaveBalance: user.annualLeaveBalance,
        sickLeaveBalance: user.sickLeaveBalance,
      });
    });

    // Envoyer le fichier Excel en réponse
    res.setHeader(
      'Content-Type',
      'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
    );
    res.setHeader('Content-Disposition', 'attachment; filename=drh_list.xlsx');
    await workbook.xlsx.write(res);
    res.end();
  } catch (error) {
    console.error("Erreur lors de l'exportation des DRH en Excel :", error);
    res.status(500).json({ message: "Erreur lors de l'exportation des DRH en Excel" });
  }
});
const exportToCSVForDRH = asyncHandler(async (req, res) => {
  try {
    const users = await User.find({ role: 'drh' }); // Récupérer uniquement les DRH

    // Définir les champs du CSV
    const fields = [
      { label: 'Nom', value: 'Nom_Prénom' },
      { label: 'Email', value: 'email' },
      { label: 'Téléphone', value: 'Téléphone' },
      { label: 'Rôle', value: 'role' },
      { label: 'Congés Annuels', value: 'annualLeaveBalance' },
      { label: 'Congés Maladie', value: 'sickLeaveBalance' },
    ];

    // Convertir les données en CSV
    const parser = new Parser({ fields });
    const csv = parser.parse(users);

    // Envoyer le fichier CSV en réponse
    res.setHeader('Content-Type', 'text/csv');
    res.setHeader('Content-Disposition', 'attachment; filename=drh_list.csv');
    res.status(200).send(csv);
  } catch (error) {
    console.error("Erreur lors de l'exportation des DRH en CSV :", error);
    res.status(500).json({ message: "Erreur lors de l'exportation des DRH en CSV" });
  }
});
// Exporter en CSV
const exportToCSVForEmployees = asyncHandler(async (req, res) => {
  try {
    const users = await User.find({ role: 'employee' }); // Récupérer uniquement les employés

    // Définir les champs du CSV
    const fields = [
      { label: 'Nom', value: 'Nom_Prénom' },
      { label: 'Email', value: 'email' },
      { label: 'Téléphone', value: 'Téléphone' },
      { label: 'Rôle', value: 'role' },
      { label: 'Congés Annuels', value: 'annualLeaveBalance' },
      { label: 'Congés Maladie', value: 'sickLeaveBalance' },
    ];

    // Convertir les données en CSV
    const parser = new Parser({ fields });
    const csv = parser.parse(users);

    // Envoyer le fichier CSV en réponse
    res.setHeader('Content-Type', 'text/csv');
    res.setHeader('Content-Disposition', 'attachment; filename=employees_list.csv');
    res.status(200).send(csv);
  } catch (error) {
    console.error("Erreur lors de l'exportation des employés en CSV :", error);
    res.status(500).json({ message: "Erreur lors de l'exportation des employés en CSV" });
  }
});

// Connexion d'un utilisateur
const loginUserCtrl = asyncHandler(async (req, res) => {
  const { email, password } = req.body;

  // Rechercher l'utilisateur par email
  const findUser = await User.findOne({ email });

  // Vérifier si l'utilisateur existe et si le mot de passe correspond
  if (findUser && (await findUser.isPasswordMatched(password))) {
    const refreshToken = await generateRefreshToken(findUser._id);
    const updatedUser = await User.findByIdAndUpdate(
      findUser._id,
      { refreshToken },
      { new: true }
    );

    // Définir le cookie de rafraîchissement
    res.cookie("refreshToken", refreshToken, {
      httpOnly: true,
      maxAge: 72 * 60 * 60 * 1000, // 72 heures
    });

    // Répondre avec les informations de l'utilisateur et le token
    res.json({
      _id: updatedUser._id,
      Nom_Prénom: updatedUser.Nom_Prénom,
      email: updatedUser.email,
      Téléphone: updatedUser.Téléphone,
      département: updatedUser.département,
      role: updatedUser.role,
      token: generateToken(updatedUser._id),
    });
  } else {
    throw new Error("Identifiants invalides");
  }
});
const logout = async (req, res) => {
  try {
    const cookie = req.cookies;
    if (!cookie?.refreshToken) {
      res.clearCookie("refreshToken", {
        httpOnly: true,
        secure: true,
      });
      return res.sendStatus(204); // Pas de token de rafraîchissement dans les cookies, retourne une réponse "No Content"
    }

    const refreshToken = cookie.refreshToken;

    // Trouver l'utilisateur par le token de rafraîchissement
    const user = await User.findOne({ refreshToken });

    if (!user) {
      // Si aucun utilisateur n'est trouvé avec le token de rafraîchissement, nettoyer le cookie et renvoyer une réponse "No Content"
      res.clearCookie("refreshToken", {
        httpOnly: true,
        secure: true,
      });
      return res.sendStatus(204);
    }

    // Mettre à jour le champ refreshToken de l'utilisateur à une chaîne vide
    await User.findOneAndUpdate({ refreshToken }, { refreshToken: "" });

    // Nettoyer le cookie de rafraîchissement et renvoyer une réponse "No Content"
    res.clearCookie("refreshToken", {
      httpOnly: true,
      secure: true,
    });
    res.sendStatus(204);
  } catch (error) {
    console.error('Error during logout:', error);
    res.status(500).send('Internal Server Error');
  }
};
// Déconnexion d'un utilisateur


// Récupérer tous les utilisateurs
const getallUser = asyncHandler(async (req, res) => {
  try {
    const users = await User.find();
    res.json(users);
  } catch (error) {
    throw new Error(error);
  }
});
const getAdmin = asyncHandler(async (req, res, next) => {
  try {
    const getAdmin = await User.find({ role: "admin" }); // Recherche tous les partenaires
    res.json(getAdmin);
  } catch (error) {
    throw new Error(error);
  }
});
// Récupérer un utilisateur par ID
const getaUser = asyncHandler(async (req, res) => {
  const { id } = req.params;
  validateMongoDbId(id); // Valider l'ID
  try {
    const user = await User.findById(id);
    res.json(user);
  } catch (error) {
    throw new Error(error);
  }
});

// Mettre à jour un utilisateur
const updateUser = asyncHandler(async (req, res) => {
  const { id } = req.params;
  validateMongoDbId(id);
  try {
    const updatedUser = await User.findByIdAndUpdate(id, req.body, { new: true });
    res.json(updatedUser);
  } catch (error) {
    throw new Error(error);
  }
});

// Supprimer un utilisateur
const deleteaUser = asyncHandler(async (req, res) => {
  const { id } = req.params;
  validateMongoDbId(id);
  try {
    const deletedUser = await User.findByIdAndDelete(id);
    res.json(deletedUser);
  } catch (error) {
    throw new Error(error);
  }
});
const getAllUsersRoleDRH = asyncHandler(async (req, res) => {
  try {
    const users = await User.find({ role: 'drh' }); // Récupérer les utilisateurs avec le rôle DRH
    res.json(users);
  } catch (error) {
    throw new Error(error);
  }
});

// Récupérer tous les utilisateurs avec le rôle employé
const getAllUsersRoleEmployees = asyncHandler(async (req, res) => {
  try {
    const users = await User.find({ role: 'employee' }); // Récupérer les utilisateurs avec le rôle employé
    res.json(users);
  } catch (error) {
    throw new Error(error);
  }
});
const resetPassword = asyncHandler(async (req, res) => {
  const { password } = req.body;
  const { token } = req.params;

  try {
    const hashedToken = crypto.createHash("sha256").update(token).digest("hex");
    const user = await User.findOne({
      passwordResetToken: hashedToken,
      passwordResetExpires: { $gt: Date.now() }
    });

    if (!user) {
      throw new Error("Token Expired or Invalid");
    }

    // Mise à jour du mot de passe de l'utilisateur
    user.password = password;
    user.passwordResetToken = undefined;
    user.passwordResetExpires = undefined;

    // Sauvegarde des modifications dans la base de données
    await user.save();

    res.json({ message: "Password reset successfully" });
  } catch (error) {
    console.error("Error in resetPassword:", error);
    res.status(500).json({ message: "Internal Server Error" });
  }
});

const handleRefreshToken = asyncHandler(async (req, res) => {
  const cookie = req.cookies;
  if (!cookie?.refreshToken) throw new Error("No Refresh Token in Cookies");
  const refreshToken = cookie.refreshToken;
  const user = await User.findOne({ refreshToken });
  if (!user) throw new Error(" No Refresh token present in db or not matched");
  jwt.verify(refreshToken, process.env.JWT_SECRET, (err, decoded) => {
    if (err || user.id !== decoded.id) {
      throw new Error("There is something wrong with refresh token");
    }
    const accessToken = generateToken(user?._id);
    res.json({ accessToken });
  });
});
const forgotPasswordToken = asyncHandler(async (req, res) => {
  const { email } = req.body;
  const user = await User.findOne({ email });
  if (!user) throw new Error("User not found with this email");
  try {
      const token = await user.createPasswordResetToken();
      await user.save();
      const resetURL = `Hi, Please follow this link to reset Your Password. This link is valid till 10 minutes from now. <a href='http://localhost:3000/auth/reset-password/${token}/${email}''>Click Here</>`;
      const data = {
          to: email,
          text: "Hey User",
          subject: "Forgot Password Link",
          htm: resetURL,
      };
      sendEmail(data);
      res.json(token);
  } catch (error) {
      throw new Error(error);
  }
});

const getEmpCountByMonth = asyncHandler(async (req, res) => {
  try {
    const EmpCountByMonth = await User.aggregate([
      {
        $match: { role: 'employee' }
      },
      {
        $group: {
          _id: { $month: '$createdAt' },
          count: { $sum: 1 }
        }
      },
      {
        $project: {
          _id: 0,
          month: {
            $switch: {
              branches: [
                { case: { $eq: ['$_id', 1] }, then: 'Jan' },
                { case: { $eq: ['$_id', 2] }, then: 'Feb' },
                { case: { $eq: ['$_id', 3] }, then: 'Mar' },
                { case: { $eq: ['$_id', 4] }, then: 'Apr' },
                { case: { $eq: ['$_id', 5] }, then: 'May' },
                { case: { $eq: ['$_id', 6] }, then: 'Jun' },
                { case: { $eq: ['$_id', 7] }, then: 'Jul' },
                { case: { $eq: ['$_id', 8] }, then: 'Aug' },
                { case: { $eq: ['$_id', 9] }, then: 'Sep' },
                { case: { $eq: ['$_id', 10] }, then: 'Oct' },
                { case: { $eq: ['$_id', 11] }, then: 'Nov' },
                { case: { $eq: ['$_id', 12] }, then: 'Dec' }
              ],
              default: 'Unknown'
            }
          },
          count: 1
        }
      },
      {
        $sort: { '_id': 1 } // Tri par l'identifiant de mois pour obtenir l'ordre correct
      }
    ]);
    
    // Maintenant, triez les résultats par le numéro de mois (_id) pour obtenir l'ordre correct
    res.json(EmpCountByMonth);
    
  } catch (error) {
    console.error('Error fetching employee counts by month:', error);
    res.status(500).json({ message: 'Internal Server Error' });
  }
});






const getallUsersExceptAdminAndEmployees = asyncHandler(async (req, res, next) => {
  try {
    // Rechercher tous les utilisateurs sauf les administrateurs et les employés
    const getUsers = await User.find({
      role: { $nin: ["admin", "employee"] } // Récupérer les utilisateurs dont le rôle n'est pas 'admin' ni 'employee'
    });

    res.status(200).json(getUsers);
  } catch (error) {
    next(error);
  }
});
const getallUsersaufemployees = asyncHandler(async (req, res, next) => {
  try {
    const getUsers = await User.find({ $or: [{ role: "drh" }, { role: "admin" }] });
    res.status(200).json(getUsers);
  } catch (error) {
    next(error);
  }
});

module.exports = {
  getallUsersExceptAdminAndEmployees,
  getallUsersaufemployees,
  getAdmin,
  getEmpCountByMonth,
  resetPassword,
  forgotPasswordToken,
  handleRefreshToken,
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
  getAllUsersRoleEmployees
};