const express = require("express");
// const { Pool } = require("pg");
const mysql = require("mysql2/promise");
const fs = require("fs");
const path = require("path");

const app = express();
// Laad het losse HTML-sjabloon in
const htmlTemplate = fs.readFileSync(path.join(__dirname, "index.html"), "utf8");

// Middleware om formulierdata (POST requests) uit te lezen
app.use(express.urlencoded({ extended: true }));

// MySQL verbinding via omgevingsvariabelen
const pool = mysql.createPool({
  host: process.env.DB_HOST,
  database: process.env.DB_NAME,
  user: process.env.DB_USER,
  password: process.env.DB_PASSWORD,
  waitForConnections: true,
  connectionLimit: 10,
  allowPublicKeyRetrieval: true, // MySQL 8.4 zonder TLS: sleutel ophalen toestaan
});

// Wacht tot de database klaar is en maak de tabel aan (max. 10 pogingen)
async function initDb() {
  for (let i = 0; i < 15; i++) {
    try {
      await pool.query(`
        CREATE TABLE IF NOT EXISTS todos (
          id INT AUTO_INCREMENT PRIMARY KEY,
          title TEXT NOT NULL,
          done BOOLEAN DEFAULT FALSE
        );
      `);
      console.log("MySQL verbonden en tabel gecontroleerd.");
      return;
    } catch (err) {
      console.error(`Poging ${i + 1} mislukt:`, err.code, err.message);
      await new Promise((resolve) => setTimeout(resolve, 2000));
    }
  }
  throw new Error("Kon geen verbinding maken met de MySQL.");
}

// Voorkomt HTML-injectie (XSS-beveiliging)
function escapeHtml(text) {
  return String(text)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#039;");
}

function renderHtml(todos, user) {
  const todoItems = todos
    .map(
      (todo) => `
      <li>
        <span class="${todo.done ? "done" : ""}">${escapeHtml(todo.title)}</span>
        <div>
          <a class="toggle" href="/toggle/${todo.id}">✓</a>
          <a href="/delete/${todo.id}">✕</a>
        </div>
      </li>`
    )
    .join("");

  return htmlTemplate
    .replace("{{USER}}", () => escapeHtml(user))
    .replace("{{TODOS}}", () => todoItems);
}

// Stuur het losse CSS-bestand mee wanneer de browser erom vraagt
app.get("/style.css", (req, res) => {
  res.sendFile(path.join(__dirname, "style.css"));
});

// Routes
app.get("/", async (req, res) => {
  try {
    const user = req.get("Remote-User") || "Student";
    const [rows] = await pool.query("SELECT id, title, done FROM todos ORDER BY id DESC;");
    res.send(renderHtml(rows, user));
  } catch (err) {
    console.error(err);
    res.status(500).send("Databasefout");
  }
});

app.post("/add", async (req, res) => {
  const title = (req.body.title || "").trim();
  if (title) {
    await pool.query("INSERT INTO todos (title) VALUES (?);", [title]);
  }
  res.redirect("/");
});

app.get("/toggle/:id", async (req, res) => {
  const todoId = parseInt(req.params.id, 10);
  if (!Number.isNaN(todoId)) {
    await pool.query("UPDATE todos SET done = NOT done WHERE id = ?;", [todoId]);
  }
  res.redirect("/");
});

app.get("/delete/:id", async (req, res) => {
  const todoId = parseInt(req.params.id, 10);
  if (!Number.isNaN(todoId)) {
    await pool.query("DELETE FROM todos WHERE id = ?;", [todoId]);
  }
  res.redirect("/");
});

// Start de server pas nadat de database klaar is
initDb().then(() => {
  app.listen(5000, "0.0.0.0", () => {
    console.log("Server draait op http://0.0.0.0:5000");
  });
});