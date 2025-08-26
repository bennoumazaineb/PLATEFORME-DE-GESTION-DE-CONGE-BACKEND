const Congé = require('../models/conge');
const sendEmail = require('./emailCtrl');
const axios = require('axios');
const PdfPrinter = require('pdfmake');
const { cloudinaryUploadImg, cloudinaryDeleteImg } = require("../utils/cloudinary");
// 📌 Demande de congé par l'employé
// 📌 Demande de congé par l'employé
exports.requestConge = async (req, res) => {
  try {
      const { affecte_par, type, startDate, endDate, reason, département,images} = req.body;

      // Convertir les dates en objets Date
      const start = new Date(startDate);
      const end = new Date(endDate);

      // Vérifier que les dates sont valides
      if (isNaN(start.getTime())) {
          return res.status(400).json({ message: 'La date de début est invalide.' });
      }
      if (isNaN(end.getTime())) {
          return res.status(400).json({ message: 'La date de fin est invalide.' });
      }

      // Vérifier que la date de début est avant la date de fin
      if (start > end) {
          return res.status(400).json({ message: 'La date de début doit être avant la date de fin.' });
      }

      // Récupérer les jours fériés pour l'année en cours
      const année = start.getFullYear(); // Année de la date de début
      const pays = 'TN'; // Code du pays (TN pour la Tunisie)
      const url = `https://date.nager.at/api/v3/PublicHolidays/${année}/${pays}`;

      const response = await axios.get(url);
      let joursFériés = response.data.map(holiday => holiday.date); // Extraire les dates des jours fériés

      // Ajouter les jours fériés fixes manquants pour la Tunisie
      const joursFériésFixes = [
          `${année}-01-01`, // Nouvel An
          `${année}-03-20`, // Fête de l'Indépendance
          `${année}-04-09`, // Jour des Martyrs
          `${année}-05-01`, // Fête du Travail
          `${année}-07-25`, // Fête de la République
          `${année}-08-13`, // Fête de la Femme et de la Famille
          `${année}-10-15`, // Fête de l'Évacuation
          `${année}-12-17`, // Fête de la Révolution
      ];

      // Ajouter les Aïds (Aïd el-Fitr et Aïd el-Adha)
      const aïdDates = await getAidDates(année); // Fonction pour récupérer les dates des Aïds
      joursFériés = [...new Set([...joursFériés, ...joursFériésFixes, ...aïdDates])];

      // Fonction pour calculer les jours de congé en excluant les weekends et les jours fériés
      function calculerJoursCongé(start, end, joursFériés) {
          let joursCongé = 0;
          let currentDate = new Date(start);

          while (currentDate <= end) {
              const dayOfWeek = currentDate.getDay(); // 0 (dimanche) à 6 (samedi)
              const isWeekend = dayOfWeek === 0 || dayOfWeek === 6; // Vérifier si c'est un weekend
              const dateString = currentDate.toISOString().split('T')[0]; // Convertir la date en format YYYY-MM-DD
              const isHoliday = joursFériés.includes(dateString); // Vérifier si c'est un jour férié

              if (!isWeekend && !isHoliday) {
                  joursCongé++;
              }

              currentDate.setDate(currentDate.getDate() + 1);
          }

          return joursCongé;
      }

      // Calculer le nombre de jours de congé
      const joursCongé = calculerJoursCongé(start, end, joursFériés);

      // Récupérer l'employé concerné
      const employé = await User.findOne({ role: 'employee', Nom_Prénom: affecte_par });
      if (!employé) {
          return res.status(404).json({ message: 'Employé non trouvé.' });
      }

      // Vérifier les soldes de congés en fonction du type de congé
      if (type === 'Annuel' && employé.annualLeaveBalance < joursCongé) {
          return res.status(400).json({ message: 'Solde de congés annuels insuffisant.' });
      } else if (type === 'Maladie' && employé.sickLeaveBalance < joursCongé) {
          return res.status(400).json({ message: 'Solde de congés maladie insuffisant.' });
      }
      const formattedImages = images.map((url) => ({
        url,
        public_id: url.split("/").pop().split(".")[0], // Exemple de génération de public_id
      }));
      // Création d'une nouvelle demande de congé
      const conge = new Congé({
          affecte_par,
          type,
          startDate,
          endDate,
          reason,
          département,
          joursCongé,
          images:formattedImages // Ajouter le nombre de jours de congé calculé
      });

      // Sauvegarder la demande de congé dans la base de données
      await conge.save();

      // Récupérer le DRH du même département que l'employé
      const drh = await User.findOne({ role: 'drh', département: employé.département });
      if (!drh) {
          console.log('Aucun DRH trouvé pour le département:', employé.département);
      } else {
          console.log('DRH trouvé:', drh.email);

          const emailSubject = 'Nouvelle demande de congé';
          const emailText = `Une nouvelle demande de congé a été créée par ${employé.Nom_Prénom} (${employé.département}).\n\nDétails du congé:\n- Type: ${type}\n- Date de début: ${startDate}\n- Date de fin: ${endDate}\n- Raison: ${reason}\n- Jours de congé: ${joursCongé}`;

          const emailData = {
              to: drh.email,
              subject: emailSubject,
              text: emailText,
              html: `<p>Une nouvelle demande de congé a été créée par <strong>${employé.Nom_Prénom}</strong> (${employé.département}).</p>
                     <p>Détails du congé:</p>
                     <ul>
                         <li><strong>Type:</strong> ${type}</li>
                         <li><strong>Date de début:</strong> ${startDate}</li>
                         <li><strong>Date de fin:</strong> ${endDate}</li>
                         <li><strong>Raison:</strong> ${reason}</li>
                         <li><strong>Jours de congé:</strong> ${joursCongé}</li>
                     </ul>`
          };
          await sendEmail(emailData);
      }

      // Réponse de succès
      res.status(201).json({ message: 'Demande de congé soumise avec succès.', conge });
  } catch (error) {
      console.error('Erreur détaillée :', error); // Afficher l'erreur dans la console
      res.status(500).json({ message: 'Erreur lors de la soumission du congé.', error: error.message });
  }
};
const fonts = {
  Helvetica: {
    normal: 'Helvetica',
    bold: 'Helvetica-Bold',
    italics: 'Helvetica-Oblique',
    bolditalics: 'Helvetica-BoldOblique',
  },
};
// Fonction pour récupérer les dates des Aïds (Aïd el-Fitr et Aïd el-Adha)
function getAidDates(année) {
  // Dates approximatives pour les Aïds (à adapter selon les années)
  const aïdFitr = `${année}-05-13`; // Aïd el-Fitr (exemple pour 2023)
  const aïdAdha = `${année}-07-20`; // Aïd el-Adha (exemple pour 2023)

  // Ajouter 3 jours pour Aïd el-Fitr et 2 jours pour Aïd el-Adha
  const aïdFitrDates = [
      aïdFitr, // Jour de l'Aïd el-Fitr
      new Date(new Date(aïdFitr).getTime() + 24 * 60 * 60 * 1000).toISOString().split('T')[0], // Jour suivant
      new Date(new Date(aïdFitr).getTime() + 2 * 24 * 60 * 60 * 1000).toISOString().split('T')[0], // Deux jours après
  ];

  const aïdAdhaDates = [
      aïdAdha, // Jour de l'Aïd el-Adha
      new Date(new Date(aïdAdha).getTime() + 24 * 60 * 60 * 1000).toISOString().split('T')[0], // Jour suivant
  ];

  // Combiner les dates des deux Aïds
  return [...aïdFitrDates, ...aïdAdhaDates];
}
// 📌 Consultation des demandes en attente (pour le DRH)
exports.getPendingConges = async (req, res) => {
    try {
        const conges = await Congé.find();
        res.json(conges);
    } catch (error) {
        res.status(500).json({ message: 'Erreur lors de la récupération des demandes', error });
    }
};

// 📌 Mise à jour du statut de la demande de congé
const User = require('../models/userModel'); // Assurez-vous d'importer le modèle User

// 📌 Mise à jour du statut de la demande de congé et des soldes de l'employé
// 📌 Mise à jour du statut de la demande de congé et des soldes de l'employé
exports.updateCongeStatus = async (req, res) => {
  try {
      const { status, rejectionReason } = req.body;
      const { id } = req.params;

      // Vérifier si la demande de congé existe
      const conge = await Congé.findById(id);
      if (!conge) {
          return res.status(404).json({ message: 'Demande de congé non trouvée' });
      }

      // Récupérer l'employé concerné
      const employé = await User.findOne({ Nom_Prénom: conge.affecte_par });
      if (!employé) {
          return res.status(404).json({ message: 'Employé non trouvé' });
      }

      // Mettre à jour le statut de la demande de congé
      conge.status = status;
      if (status === "Refusé" && rejectionReason) {
          conge.rejectionReason = rejectionReason;
      }

      // Mettre à jour les soldes de congés de l'employé en fonction de la décision
      if (status === "Approuvé") {
          if (conge.type === 'Annuel') {
              employé.annualLeaveBalance -= conge.joursCongé;
          } else if (conge.type === 'Maladie') {
              employé.sickLeaveBalance -= conge.joursCongé;
          }
      } else if (status === "Refusé" && conge.status === "Approuvé") {
          // Si la demande était précédemment approuvée et est maintenant refusée, rétablir les soldes
          if (conge.type === 'Annuel') {
              employé.annualLeaveBalance += conge.joursCongé;
          } else if (conge.type === 'Maladie') {
              employé.sickLeaveBalance += conge.joursCongé;
          }
      }

      // Sauvegarder les modifications
      await conge.save();
      await employé.save();

      // Envoyer un email à l'employé pour l'informer du statut de sa demande
      const emailSubject = `Statut de votre demande de congé : ${status}`;
      const emailText = `Votre demande de congé du ${conge.startDate} au ${conge.endDate} a été ${status.toLowerCase()}.`;
      if (status === "Refusé" && rejectionReason) {
          emailText += ` Raison du refus : ${rejectionReason}`;
      }

      const emailData = {
          to: employé.email,
          subject: emailSubject,
          text: emailText,
          html: `<p>Votre demande de congé du <strong>${conge.startDate}</strong> au <strong>${conge.endDate}</strong> a été <strong>${status.toLowerCase()}</strong>.</p>
                 ${status === "Refusé" && rejectionReason ? `<p>Raison du refus : <strong>${rejectionReason}</strong></p>` : ''}`
      };

      await sendEmail(emailData);

      // Retourner la réponse
      res.json({ message: `Demande de congé ${status}`, conge });
  } catch (error) {
      console.error('Erreur:', error);
      res.status(500).json({ message: 'Erreur lors de la mise à jour du congé', error });
  }
};

// 📌 Récupération des congés d'un employé spécifique
exports.getEmployeeConges = async (req, res) => {
    const { id } = req.params; // Récupérer l'ID du congé à partir des paramètres

    try {
        // Recherche du congé avec l'ID spécifié
        const conge = await Congé.findById(id);

        // Vérifier si le congé existe
        if (!conge) {
            return res.status(404).json({ message: 'Demande de congé non trouvée' });
        }

        // Retourner le congé trouvé
        res.json(conge);
    } catch (error) {
        console.error('Erreur lors de la récupération du congé:', error);
        res.status(500).json({ message: 'Erreur lors de la récupération du congé', error });
    }
};
// 📌 Suppression d'une demande de congé
exports.deleteConge = async (req, res) => {
    try {
        const { id } = req.params;
        console.log('ID reçu pour la suppression:', id);  // Vérifier l'ID reçu

        // Vérifier si la demande de congé existe
        const conge = await Congé.findById(id);
        if (!conge) {
            console.log('Demande de congé non trouvée avec ID:', id);
            return res.status(404).json({ message: 'Demande de congé non trouvée' });
        }

        // Supprimer la demande de congé
        await Congé.findByIdAndDelete(id);
        console.log('Demande de congé supprimée avec succès');  // Vérifier que le congé a été supprimé

        res.json({ message: 'Demande de congé supprimée avec succès' });
    } catch (error) {
        console.error('Erreur lors de la suppression du congé:', error);  // Log de l'erreur
        res.status(500).json({ message: 'Erreur lors de la suppression du congé', error });
    }
};
exports.getAcceptedLeavesByMonth = async (req, res) => {
    try {
      const acceptedLeavesByMonth = await Congé.aggregate([
        {
          $match: { status: "Approuvé" } // Filtrer uniquement les demandes acceptées
        },
        {
          $group: {
            _id: { $month: "$createdAt" }, // Grouper par mois
            count: { $sum: 1 } // Compter le nombre de demandes
          }
        },
        {
          $project: {
            _id: 0,
            month: {
              $switch: {
                branches: [
                  { case: { $eq: ["$_id", 1] }, then: "Jan" },
                  { case: { $eq: ["$_id", 2] }, then: "Feb" },
                  { case: { $eq: ["$_id", 3] }, then: "Mar" },
                  { case: { $eq: ["$_id", 4] }, then: "Apr" },
                  { case: { $eq: ["$_id", 5] }, then: "May" },
                  { case: { $eq: ["$_id", 6] }, then: "Jun" },
                  { case: { $eq: ["$_id", 7] }, then: "Jul" },
                  { case: { $eq: ["$_id", 8] }, then: "Aug" },
                  { case: { $eq: ["$_id", 9] }, then: "Sep" },
                  { case: { $eq: ["$_id", 10] }, then: "Oct" },
                  { case: { $eq: ["$_id", 11] }, then: "Nov" },
                  { case: { $eq: ["$_id", 12] }, then: "Dec" }
                ],
                default: "Unknown"
              }
            },
            count: 1 // Conserver le nombre de demandes
          }
        },
        {
          $sort: { month: 1 } // Trier par mois
        }
      ]);
  
      // Réponse avec les résultats
      res.json(acceptedLeavesByMonth);
    } catch (error) {
      console.error("Erreur lors de la récupération des demandes acceptées par mois :", error);
      res.status(500).json({ message: "Erreur interne du serveur" });
    }
  };

  exports.getRejectedLeavesByMonth = async (req, res) => {
    try {
      const rejectedLeavesByMonth = await Congé.aggregate([
        {
          $match: { status: "Refusé" } // Filtrer uniquement les demandes refusées
        },
        {
          $group: {
            _id: { $month: "$createdAt" }, // Grouper par mois
            count: { $sum: 1 } // Compter le nombre de demandes
          }
        },
        {
          $project: {
            _id: 0,
            month: {
              $switch: {
                branches: [
                  { case: { $eq: ["$_id", 1] }, then: "Jan" },
                  { case: { $eq: ["$_id", 2] }, then: "Feb" },
                  { case: { $eq: ["$_id", 3] }, then: "Mar" },
                  { case: { $eq: ["$_id", 4] }, then: "Apr" },
                  { case: { $eq: ["$_id", 5] }, then: "May" },
                  { case: { $eq: ["$_id", 6] }, then: "Jun" },
                  { case: { $eq: ["$_id", 7] }, then: "Jul" },
                  { case: { $eq: ["$_id", 8] }, then: "Aug" },
                  { case: { $eq: ["$_id", 9] }, then: "Sep" },
                  { case: { $eq: ["$_id", 10] }, then: "Oct" },
                  { case: { $eq: ["$_id", 11] }, then: "Nov" },
                  { case: { $eq: ["$_id", 12] }, then: "Dec" }
                ],
                default: "Unknown"
              }
            },
            count: 1 // Conserver le nombre de demandes
          }
        },
        {
          $sort: { month: 1 } // Trier par mois
        }
      ]);
  
      // Réponse avec les résultats
      res.json(rejectedLeavesByMonth);
    } catch (error) {
      console.error("Erreur lors de la récupération des demandes refusées par mois :", error);
      res.status(500).json({ message: "Erreur interne du serveur" });
    }
  };
  const PDFDocument = require('pdfkit');
  const ExcelJS = require('exceljs');
  const { Parser } = require('json2csv'); // Import correct de json2csv

  
  // Fonction pour exporter en PDF
  exports.exportToPDF = async (req, res) => {
    try {
      const conges = await Congé.find(); // Récupérer toutes les demandes de congé
  
      // Définir le contenu du PDF avec un tableau stylisé
      const docDefinition = {
        content: [
          { text: "Liste des Demandes de Congé", style: "header" },
          {
            table: {
              headerRows: 1,
              widths: ['auto', 'auto', 'auto', 'auto', 'auto', 'auto', 'auto', 'auto'],
              body: [
                [
                  { text: "N°", style: "tableHeader" },
                  { text: "Employé", style: "tableHeader" },
                  { text: "Type", style: "tableHeader" },
                  { text: "Département", style: "tableHeader" },
                  { text: "Statut", style: "tableHeader" },
                  { text: "Dates", style: "tableHeader" },
                  { text: "Jours de congé", style: "tableHeader" },
                  { text: "Raison", style: "tableHeader" },
                ],
                ...conges.map((conge, index) => [
                  { text: (index + 1).toString(), style: "tableCell" },
                  { text: conge.affecte_par, style: "tableCell" },
                  { text: conge.type, style: "tableCell" },
                  { text: conge.département, style: "tableCell" },
                  { text: conge.status, style: "tableCell" },
                  { text: `${conge.startDate} à ${conge.endDate}`, style: "tableCell" },
                  { text: conge.joursCongé.toString(), style: "tableCell" },
                  { text: conge.reason || 'Non spécifiée', style: "tableCell" },
                ]),
              ],
            },
            layout: {
              hLineWidth: (i) => (i === 0 || i === 1 || i === conges.length + 1) ? 2 : 1, // Lignes épaisses pour la première, deuxième et dernière ligne
              vLineWidth: () => 0, // Pas de lignes verticales
              hLineColor: (i) => (i === 0 || i === 1 || i === conges.length + 1) ? '#007BFF' : '#DDDDDD', // Couleur des lignes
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
      res.setHeader("Content-Disposition", "attachment; filename=conges_list.pdf");
  
      // Envoyer le PDF en réponse
      pdfDoc.pipe(res);
      pdfDoc.end();
    } catch (error) {
      console.error("Erreur lors de la génération du PDF :", error);
      res.status(500).json({ message: "Erreur lors de la génération du PDF" });
    }
  };
  const XLSX = require('xlsx'); // Bibliothèque pour manipuler les fichiers Excel

  exports.exportToExcel = async (req, res) => {
    try {
      const conges = await Congé.find(); // Récupérer toutes les demandes de congé
  
      // Préparer les données pour Excel
      const data = conges.map((conge, index) => ({
        'N°': index + 1,
        'Employé': conge.affecte_par,
        'Type': conge.type,
        'Département': conge.département,
        'Statut': conge.status,
        'Dates': `${conge.startDate} à ${conge.endDate}`,
        'Jours de congé': conge.joursCongé,
        'Raison': conge.reason || 'Non spécifiée',
      }));
  
      // Créer une feuille de calcul
      const worksheet = XLSX.utils.json_to_sheet(data);
  
      // Ajouter des styles de base (couleurs, bordures, etc.)
      const headerStyle = {
        font: { bold: true, color: { rgb: 'FFFFFF' } }, // Texte blanc
        fill: { fgColor: { rgb: '007BFF' } }, // Fond bleu
        alignment: { horizontal: 'center' }, // Centrer le texte
        border: {
          top: { style: 'thin', color: { rgb: '000000' } },
          bottom: { style: 'thin', color: { rgb: '000000' } },
          left: { style: 'thin', color: { rgb: '000000' } },
          right: { style: 'thin', color: { rgb: '000000' } },
        },
      };
  
      // Appliquer le style aux en-têtes
      const range = XLSX.utils.decode_range(worksheet['!ref']);
      for (let C = range.s.c; C <= range.e.c; ++C) {
        const cellAddress = XLSX.utils.encode_cell({ r: range.s.r, c: C });
        if (worksheet[cellAddress]) {
          worksheet[cellAddress].s = headerStyle;
        }
      }
  
      // Créer un classeur et ajouter la feuille de calcul
      const workbook = XLSX.utils.book_new();
      XLSX.utils.book_append_sheet(workbook, worksheet, 'Demandes de Congé');
  
      // Générer le fichier Excel
      const excelBuffer = XLSX.write(workbook, { type: 'buffer', bookType: 'xlsx' });
  
      // Configurer les en-têtes de la réponse
      res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
      res.setHeader('Content-Disposition', 'attachment; filename=conges_list.xlsx');
  
      // Envoyer le fichier Excel en réponse
      res.send(excelBuffer);
    } catch (error) {
      console.error('Erreur lors de la génération du fichier Excel :', error);
      res.status(500).json({ message: 'Erreur lors de la génération du fichier Excel' });
    }
  };
  exports.exportToCSV = async (req, res) => {
    try {
      const conges = await Congé.find(); // Récupérer toutes les demandes de congé
  
      // Définir les champs pour le CSV
      const fields = [
        { label: 'N°', value: 'index' },
        { label: 'Employé', value: 'affecte_par' },
        { label: 'Type', value: 'type' },
        { label: 'Département', value: 'département' },
        { label: 'Statut', value: 'status' },
        { label: 'Dates', value: 'dates' },
        { label: 'Jours de congé', value: 'joursCongé' },
        { label: 'Raison', value: 'reason' },
      ];
  
      // Préparer les données pour le CSV
      const data = conges.map((conge, index) => ({
        index: index + 1,
        affecte_par: conge.affecte_par,
        type: conge.type,
        département: conge.département,
        status: conge.status,
        dates: `${conge.startDate} à ${conge.endDate}`,
        joursCongé: conge.joursCongé,
        reason: conge.reason || 'Non spécifiée',
      }));
  
      // Convertir les données en CSV
      const json2csvParser = new Parser({ fields });
      const csv = json2csvParser.parse(data);
  
      // Configurer les en-têtes de la réponse
      res.setHeader('Content-Type', 'text/csv');
      res.setHeader('Content-Disposition', 'attachment; filename=conges_list.csv');
  
      // Envoyer le CSV en réponse
      res.send(csv);
    } catch (error) {
      console.error('Erreur lors de la génération du CSV :', error);
      res.status(500).json({ message: 'Erreur lors de la génération du CSV' });
    }
  };
  exports.uploadImages = async (req, res) => {
    try {
      const uploader = (path) => cloudinaryUploadImg(path, "file");
      const urls = [];
      const files = req.files;
      for (const file of files) {
        const { path } = file;
        const newpath = await uploader(path);
        console.log("Chemin de l'image téléversée :", newpath);
        urls.push(newpath);
        fs.unlinkSync(path);
      }
      const file = urls.map((file) => {
        return file;
      });
      console.log("Images téléversées avec succès :", file);
      res.json(file);
    } catch (error) {
      console.error("Erreur lors du téléversement des images :", error);
      throw new Error(error);
    }
  };
 
  exports.getCongesApprouves = async (req, res) => {
    try {
        // Récupérer uniquement les congés approuvés
        const conges = await Congé.find({ status: "Approuvé" });
        res.status(200).json(conges);
    } catch (error) {
        console.error("Erreur lors de la récupération des congés approuvés :", error);
        res.status(500).json({ message: "Erreur lors de la récupération des congés approuvés", error });
    }
};
