require('dotenv').config();
const express      = require('express');
const cookieParser = require('cookie-parser');
const rateLimit    = require('express-rate-limit');
const path         = require('path');

const app           = express();
const PIN           = process.env.SITE_PIN;
const COOKIE_SECRET = process.env.COOKIE_SECRET;
const PORT          = process.env.PORT || 3000;

if (!PIN || !COOKIE_SECRET) {
  console.error('ERROR: SITE_PIN y COOKIE_SECRET son requeridos como variables de entorno.');
  process.exit(1);
}

app.use(cookieParser(COOKIE_SECRET)); // firma todas las cookies con el secreto
app.use(express.urlencoded({ extended: false }));

const loginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutos
  max: 5,                    // 5 intentos por IP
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
  res.sendFile(path.join(__dirname, 'login.html'));
});

// PIN submit
app.post('/login', loginLimiter, (req, res) => {
  if (req.body.pin === PIN) {
    res.cookie('session', 'ok', {
      signed: true,
      httpOnly: true,
      sameSite: 'strict',
      maxAge: 7 * 24 * 60 * 60 * 1000, // 7 días
    });
    return res.redirect('/designer');
  }
  res.redirect('/?error=1');
});

// Designer — protected
app.get('/designer', requireAuth, (_req, res) => {
  res.sendFile(path.join(__dirname, 'index.html'));
});

// Static assets — protected individually
['/style.css', '/app.js', '/Robe.png'].forEach(function (file) {
  app.get(file, requireAuth, function (_req, res) {
    res.sendFile(path.join(__dirname, file));
  });
});

// Logout
app.get('/logout', (_req, res) => {
  res.clearCookie('session');
  res.redirect('/');
});

app.listen(PORT, () => {
  console.log('Siete Colores Designer corriendo en puerto ' + PORT);
});
