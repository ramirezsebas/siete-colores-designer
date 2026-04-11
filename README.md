# Siete Colores Designer

Herramienta web para diseñar batas personalizadas. Los usuarios suben imágenes y texto sobre un mockup de bata, y descargan el diseño final para enviarlo por WhatsApp.

## Requisitos

- Node.js 18 o superior

## Instalación local

```bash
npm install
```

Copiá el archivo de ejemplo y configurá las variables:

```bash
cp .env.example .env
```

Editá `.env` con tus valores:

| Variable | Descripción |
|---|---|
| `SITE_PIN` | Código de acceso que reciben los clientes |
| `COOKIE_SECRET` | Cadena secreta larga para firmar las cookies (generá una con `openssl rand -hex 32`) |
| `PORT` | Puerto del servidor (opcional, por defecto `3000`) |

Iniciá el servidor:

```bash
npm start
```

Abrí `http://localhost:3000` en el navegador.

---

## Deploy en Railway

1. Crear un nuevo proyecto en [railway.app](https://railway.app) y conectar este repositorio.
2. En **Variables**, agregar `SITE_PIN`, `COOKIE_SECRET` y opcionalmente `PORT`.
3. Railway detecta el `package.json` y ejecuta `npm start` automáticamente.
4. El dominio público queda disponible en el panel de Railway.

## Deploy en Render

1. Crear un nuevo **Web Service** en [render.com](https://render.com) apuntando a este repositorio.
2. Build command: *(vacío)*
3. Start command: `npm start`
4. Agregar las variables de entorno `SITE_PIN` y `COOKIE_SECRET` en la sección **Environment**.

## Deploy en un VPS (Ubuntu/Debian)

```bash
# Clonar el repo
git clone <url-del-repo> /var/www/bata-max
cd /var/www/bata-max
npm install

# Configurar variables
cp .env.example .env
nano .env   # completar SITE_PIN y COOKIE_SECRET

# Correr con PM2 para que quede en background
npm install -g pm2
pm2 start server.js --name siete-colores
pm2 save
pm2 startup
```

---

## Funcionalidades

- **Subir imágenes** — JPG/PNG, hasta 10 MB, se centran automáticamente en el canvas
- **Recortar imágenes** — recorte interactivo con manijas arrastrables (táctil y mouse)
- **Agregar texto** — texto editable y reposicionable sobre el mockup
- **Arrastrar y redimensionar** todos los elementos; no pueden salirse del canvas
- **Deshacer** — historial de objetos agregados, con aviso si no hay nada para deshacer
- **Descargar diseño** — exporta el canvas como `diseno-bata.png` a 2× de resolución
- **Enviar por WhatsApp** — descarga el diseño y abre una conversación directa con Siete Colores
- **Acceso por PIN** — la app está protegida; los clientes necesitan el código que les envía Arasceli

## Estructura del proyecto

```
├── server.js       # Servidor Express: autenticación por PIN, protege todas las rutas
├── login.html      # Pantalla de acceso con formulario de PIN
├── index.html      # Diseñador (requiere sesión válida)
├── app.js          # Canvas con Fabric.js: upload, crop, texto, undo, download, WhatsApp
├── style.css       # Estilos: mobile-first, layout de dos columnas en desktop
├── Robe.png        # Mockup de la bata usado como fondo del canvas
└── .env.example    # Variables de entorno de ejemplo
```
