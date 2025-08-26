const bodyParser = require("body-parser");
const express = require("express");
const dbConnect = require("./config/dbConnect");
const { notFound, errorHandler } = require("./middlewares/errorHandler");
const dotenv = require("dotenv").config();
const authRouter = require("./routes/authRoute");

const cookieParser = require("cookie-parser");

const recRoute = require("./routes/recRoute");

const ReuRoute = require("./routes/ReuRouter");

const Reunion1Router=require("./routes/reu1Route")
const app = express();
const PORT = process.env.PORT || 5000;
const morgan = require("morgan");
const cors = require("cors");
const uploadRouter = require("./routes/uploadRoute");

const avisRoute=require("./routes/avisRoute")

const congeRoute = require ("./routes/congeRoutes")
// Connexion à la base de données
dbConnect();

// Middleware pour parser le corps des requêtes
app.use(morgan("dev"));
app.use(cors());
app.use(bodyParser.json());
app.use(bodyParser.urlencoded({ extended: false }));
app.use(cookieParser());
app.use("/api/avis", avisRoute);
app.use("/api/reu1", Reunion1Router);

app.use("/api/user", authRouter);

app.use("/api/rec", recRoute);
app.use("/api/reu", ReuRoute);

app.use("/api/upload", uploadRouter);

app.use("/api/conge", congeRoute);
// Middleware pour gérer les erreurs 404 Not Found
app.use(notFound);

// Middleware pour gérer les autres erreurs
app.use(errorHandler);

// Démarrage du serveur
app.listen(PORT, () => {
    console.log(`Server is running at PORT ${PORT}`);
});
