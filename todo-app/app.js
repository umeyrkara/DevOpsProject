const express = require("express");
const { Pool } = require("pg");
const fs = require("fs");
const path = require("path");

const app = express();

// Laad het losse HTML-sjabloon in
const htmlTemplate = fs.readFileSync(path.join(__dirname, "index.html"), "utf8");

// Middleware om formulierdata (POST requests) uit te lezen
app.use(express.urlencoded({ extended: true }));

// PostgreSQL verbinding via omgevingsvariabelen
const pool = new Pool({
  host: process.env.DB_HOST,
  database: process.env.DB_NAME,
  user: process.env.DB_USER,
  password: process.env.DB_PASSWORD,
});

// Wacht tot de database klaar is en maak de tabel aan (max. 10 pogingen)
async function initDb() {
  for (let i = 0; i < 10; i++) {
    try {
      await pool.query(`
        CREATE TABLE IF NOT EXISTS todos (
          id SERIAL PRIMARY KEY,
          title TEXT NOT NULL,
          done BOOLEAN DEFAULT FALSE
        );
      `);
      console.log("Database verbonden en tabel gecontroleerd.");
      return;
    } catch (err) {
      await new Promise((resolve) => setTimeout(resolve, 2000));
    }
  }
  throw new Error("Kon geen verbinding maken met de database.");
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
app.get("/index.css", (req, res) => {
  res.sendFile(path.join(__dirname, "index.css"));
});

// Routes
app.get("/", async (req, res) => {
  const user = req.get("Remote-User") || "Student";
  const result = await pool.query("SELECT id, title, done FROM todos ORDER BY id DESC;");
  res.send(renderHtml(result.rows, user));
});

app.post("/add", async (req, res) => {
  const title = (req.body.title || "").trim();
  if (title) {
    await pool.query("INSERT INTO todos (title) VALUES ($1);", [title]);
  }
  res.redirect("/");
});

app.get("/toggle/:id", async (req, res) => {
  const todoId = parseInt(req.params.id, 10);
  if (!Number.isNaN(todoId)) {
    await pool.query("UPDATE todos SET done = NOT done WHERE id = $1;", [todoId]);
  }
  res.redirect("/");
});

app.get("/delete/:id", async (req, res) => {
  const todoId = parseInt(req.params.id, 10);
  if (!Number.isNaN(todoId)) {
    await pool.query("DELETE FROM todos WHERE id = $1;", [todoId]);
  }
  res.redirect("/");
});

// Start de server pas nadat de database klaar is
initDb().then(() => {
  app.listen(5000, "0.0.0.0", () => {
    console.log("Server draait op http://0.0.0.0:5000");
  });
});