import dotenv from "dotenv";
dotenv.config();

import express from "express";
import { Client, LocalAuth } from "whatsapp-web.js";
import qrcode from "qrcode-terminal";
import Database from "better-sqlite3";

const db = new Database("./database/database.db");

db.exec(`
CREATE TABLE IF NOT EXISTS contactos (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  telefono TEXT UNIQUE,
  mensajesHoy INTEGER DEFAULT 0
);
`);

const app = express();
app.use(express.json());

const client = new Client({
  authStrategy: new LocalAuth({ dataPath: "./sessions" })
});

client.on("qr", qr => {
  console.log("Escanea el QR:");
  qrcode.generate(qr, { small: true });
});

client.on("ready", () => {
  console.log("WhatsApp conectado");
});

client.on("message", async msg => {
  const telefono = msg.from;
  const max = parseInt(process.env.MAX_MENSAJES_DIARIOS);

  let contacto = db.prepare(
    "SELECT * FROM contactos WHERE telefono=?"
  ).get(telefono);

  if (!contacto) {
    db.prepare("INSERT INTO contactos (telefono) VALUES (?)")
      .run(telefono);
    contacto = db.prepare(
      "SELECT * FROM contactos WHERE telefono=?"
    ).get(telefono);
  }

  if (contacto.mensajesHoy >= max) {
    return msg.reply("⚠️ Límite diario alcanzado.");
  }

  await msg.reply("Gracias por tu mensaje. Te responderemos pronto.");

  db.prepare(`
    UPDATE contactos
    SET mensajesHoy = mensajesHoy + 1
    WHERE telefono=?
  `).run(telefono);
});

client.initialize();

app.listen(process.env.PORT, () =>
  console.log("Servidor activo")
);