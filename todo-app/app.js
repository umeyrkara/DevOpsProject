const express = require("express");
const { Pool } = require("pg");

const app = express();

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

// Voorkomt HTML-injectie (vergelijkbaar met Jinja2 auto-escaping in Flask)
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
          <a href="/toggle/${todo.id}" style="color:#4ade80;">✓</a>
          <a href="/delete/${todo.id}">✕</a>
        </div>
      </li>`
    )
    .join("");

  return `
<!doctype html>
<html lang="nl">
<head>
  <meta charset="utf-8">
  <title>Mijn School Takenlijst</title>
  <style>
    body { font-family: system-ui, sans-serif; max-width: 600px; margin: 40px auto; padding: 0 20px; background: #0f172a; color: #f8fafc; }
    h1 { color: #38bdf8; }
    form.add { display: flex; gap: 10px; margin-bottom: 24px; }
    input[type="text"] { flex: 1; padding: 10px; border-radius: 6px; border: 1px solid #334155; background: #1e293b; color: white; }
    button { padding: 10px 16px; border-radius: 6px; border: none; background: #38bdf8; color: #0f172a; font-weight: bold; cursor: pointer; }
    ul { list-style: none; padding: 0; }
    li { display: flex; justify-content: space-between; align-items: center; background: #1e293b; padding: 12px; margin-bottom: 8px; border-radius: 6px; }
    .done { text-decoration: line-through; color: #94a3b8; }
    a { color: #f87171; text-decoration: none; margin-left: 12px; }
  </style>
</head>
<body>
  <h1>Takenlijst van ${escapeHtml(user)}</h1>
  <form class="add" method="POST" action="/add">
    <input type="text" name="title" placeholder="Nieuwe taak of deadline..." required>
    <button type="submit">Toevoegen</button>
  </form>
  <ul>
    ${todoItems}
  </ul>
</body>
</html>
  `;
}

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