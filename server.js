require('dotenv').config();
const express      = require('express');
const cookieParser = require('cookie-parser');
const rateLimit    = require('express-rate-limit');
const path         = require('path');
const postgres     = require('postgres');

const app           = express();
app.set('trust proxy', 1);
const COOKIE_SECRET = process.env.COOKIE_SECRET;
const ADMIN_PASSWORD = process.env.ADMIN_PASSWORD;
const PORT          = process.env.PORT || 3000;

if (!COOKIE_SECRET || !ADMIN_PASSWORD || !process.env.DATABASE_URL) {
  console.error('ERROR: COOKIE_SECRET, ADMIN_PASSWORD y DATABASE_URL son requeridos como variables de entorno.');
  process.exit(1);
}
if (COOKIE_SECRET.length < 32) {
  console.error('ERROR: COOKIE_SECRET debe tener al menos 32 caracteres. Generá uno con: openssl rand -hex 32');
  process.exit(1);
}

const sql = postgres(process.env.DATABASE_URL, {
  ssl: process.env.NODE_ENV === 'production' ? 'require' : false,
});

let currentPin = null;

async function initDb() {
  const [row] = await sql`SELECT value FROM config WHERE key = 'pin'`;
  if (row) currentPin = row.value;
}

async function savePin(newPin) {
  await sql`
    INSERT INTO config (key, value, updated_at)
    VALUES ('pin', ${newPin}, NOW())
    ON CONFLICT (key) DO UPDATE SET value = ${newPin}, updated_at = NOW()
  `;
}

app.use(express.urlencoded({ extended: false }));

// Cookie parser dinamico — cambiar el PIN invalida todas las sesiones activas
app.use((req, res, next) => cookieParser(COOKIE_SECRET + (currentPin || ''))(req, res, next));

const loginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 5,
  skipSuccessfulRequests: true,
  message: 'Demasiados intentos. Intentá de nuevo en 15 minutos.',
});

const adminLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 5,
  skipSuccessfulRequests: true,
  message: 'Demasiados intentos. Intentá de nuevo en 15 minutos.',
});

function requireAuth(req, res, next) {
  if (req.signedCookies.session === 'ok') return next();
  res.redirect('/');
}

// Login page
app.get('/', (req, res) => {
  if (req.signedCookies.session === 'ok') return res.redirect('/designer');
  if (!currentPin) {
    return res.status(503).sendFile(path.join(__dirname, 'unavailable.html'));
  }
  res.sendFile(path.join(__dirname, 'login.html'));
});

// PIN submit
app.post('/login', loginLimiter, (req, res) => {
  if (!currentPin) return res.redirect('/');
  if (req.body.pin === currentPin) {
    console.log(`[login] acceso correcto desde ${req.ip}`);
    res.cookie('session', 'ok', {
      signed: true,
      httpOnly: true,
      sameSite: 'strict',
      maxAge: 24 * 60 * 60 * 1000, // 1 día
    });
    return res.redirect('/designer');
  }
  console.warn(`[login] PIN incorrecto desde ${req.ip}`);
  res.redirect('/?error=1');
});

// Designer — protected
app.get('/designer', requireAuth, (_req, res) => {
  res.sendFile(path.join(__dirname, 'index.html'));
});

// Admin — cambiar PIN
app.get('/admin', (_req, res) => {
  res.sendFile(path.join(__dirname, 'admin.html'));
});

app.post('/admin', adminLimiter, async (req, res) => {
  if (req.body.password !== ADMIN_PASSWORD) {
    console.warn(`[admin] contraseña incorrecta desde ${req.ip}`);
    return res.redirect('/admin?error=1');
  }
  const newPin = (req.body.newPin || '').trim();
  if (!newPin || newPin.length < 4) return res.redirect('/admin?error=tooshort');
  if (newPin.length > 64) return res.redirect('/admin?error=toolong');
  try {
    await savePin(newPin);
    currentPin = newPin;
    console.log(`[admin] PIN actualizado desde ${req.ip}`);
    res.redirect('/admin?success=1');
  } catch (err) {
    console.error('[admin] Error guardando PIN:', err.message);
    res.redirect('/admin?error=db');
  }
});

// Bloquear acceso directo a admin.html via static
app.get('/admin.html', (_req, res) => res.status(404).send('Not found'));

// Static assets — auto-protected by extension
const STATIC_EXTS = new Set(['.css', '.js', '.png', '.jpg', '.jpeg', '.ico', '.svg', '.webp']);

app.use(function (req, res, next) {
  if (STATIC_EXTS.has(path.extname(req.path))) return requireAuth(req, res, next);
  next();
});
app.use(express.static(__dirname));

// Logout
app.get('/logout', (_req, res) => {
  res.clearCookie('session');
  res.redirect('/');
});

initDb()
  .then(() => {
    app.listen(PORT, () => {
      console.log('Siete Colores Designer corriendo en puerto ' + PORT);
      if (!currentPin) console.warn('[admin] PIN no configurado — visitá /admin para configurarlo.');
    });
  })
  .catch(err => {
    console.error('Error conectando a la base de datos:', err.message);
    process.exit(1);
  });
