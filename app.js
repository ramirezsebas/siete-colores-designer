// ─── CONFIG ───────────────────────────────────────────────────────────────────
const ROBE_SRC        = '/Robe.png';
const WHATSAPP_NUMBER = '595986939971';
const MIN_ZOOM        = 1;
const MAX_ZOOM        = 3;

// Canvas sizing: fits in viewport without scrolling
const isDesktop = window.innerWidth >= 700;
let CANVAS_W;
if (isDesktop) {
  // Width-first: fill available column, sidebar sticky so scroll is fine
  const byWidth = window.innerWidth - 340;  // main-pad(64)+sidebar(220)+gap(32)+card-pad(24)
  CANVAS_W = Math.min(byWidth, 760);
} else {
  // Fit vertically: top fixed (86px) + bottom nav (~90px) + padding+chip (~80px) = 256px overhead
  const byHeight = Math.round((window.innerHeight - 256) * 0.75);
  const byWidth  = window.innerWidth - 56;
  CANVAS_W = Math.min(byHeight, byWidth);
}
const CANVAS_H = Math.round(CANVAS_W * (4 / 3));

// ─── INIT CANVAS ──────────────────────────────────────────────────────────────
const canvas = new fabric.Canvas('canvas', {
  width: CANVAS_W,
  height: CANVAS_H,
  backgroundColor: null,
});

// ─── BACKGROUND IMAGE ─────────────────────────────────────────────────────────
fabric.Image.fromURL(ROBE_SRC, function (img) {
  const scale = Math.min(CANVAS_W / img.width, CANVAS_H / img.height);
  img.set({
    scaleX: scale,
    scaleY: scale,
    left: (CANVAS_W - img.width * scale) / 2,
    top:  (CANVAS_H - img.height * scale) / 2,
    selectable: false,
    evented: false,
  });
  canvas.setBackgroundImage(img, canvas.renderAll.bind(canvas));
});

// ─── UNDO HISTORY ─────────────────────────────────────────────────────────────
const history   = [];
const redoStack = [];

function addToCanvas(obj) {
  canvas.add(obj);
  canvas.setActiveObject(obj);
  canvas.renderAll();
  history.push(obj);
  redoStack.length = 0;
}

function doUndo() {
  if (!history.length) { showToast('Nada para deshacer.'); return; }
  const obj = history.pop();
  redoStack.push(obj);
  canvas.remove(obj);
  canvas.discardActiveObject();
  canvas.renderAll();
}

function doRedo() {
  if (!redoStack.length) { showToast('Nada para restaurar.'); return; }
  const obj = redoStack.pop();
  canvas.add(obj);
  canvas.setActiveObject(obj);
  canvas.renderAll();
  history.push(obj);
}

document.getElementById('undoBtn').addEventListener('click', doUndo);
document.getElementById('redoBtn').addEventListener('click', doRedo);

// ─── IMAGE UPLOAD ─────────────────────────────────────────────────────────────
const imageUploadEl = document.getElementById('imageUpload');
const MAX_FILE_MB   = 10;
let isUploading     = false;

function showToast(msg) {
  const t = document.createElement('div');
  t.textContent = msg;
  const toastBottom = window.innerWidth >= 700 ? '32px' : '140px';
  t.style.cssText = 'position:fixed;bottom:' + toastBottom + ';left:50%;transform:translateX(-50%);background:#1a1728;color:#fff;padding:10px 20px;border-radius:9999px;font-size:0.85rem;font-family:Inter,sans-serif;z-index:200;pointer-events:none;opacity:1;transition:opacity 0.4s';
  document.body.appendChild(t);
  setTimeout(function () { t.style.opacity = '0'; }, 2000);
  setTimeout(function () { document.body.removeChild(t); }, 2400);
}

document.getElementById('uploadBtn').addEventListener('click', function () {
  imageUploadEl.click();
});

imageUploadEl.addEventListener('change', function () {
  const file = this.files[0];
  if (!file || isUploading) return;

  if (file.size > MAX_FILE_MB * 1024 * 1024) {
    showToast('La imagen no puede superar ' + MAX_FILE_MB + ' MB.');
    this.value = '';
    return;
  }

  isUploading = true;
  const reader = new FileReader();
  reader.onerror = function () {
    showToast('No se pudo leer la imagen.');
    isUploading = false;
  };
  reader.onload = function (e) {
    fabric.Image.fromURL(e.target.result, function (img) {
      if (!img || !img.width) {
        showToast('Imagen inválida.');
        isUploading = false;
        return;
      }
      const maxW = CANVAS_W * 0.4;
      if (img.width > maxW) img.scaleToWidth(maxW);
      img.set({
        left: (CANVAS_W - img.getScaledWidth()) / 2,
        top:  (CANVAS_H - img.getScaledHeight()) / 2,
      });
      addToCanvas(img);
      isUploading = false;
    });
  };
  reader.readAsDataURL(file);
  this.value = '';
});

// ─── TEXT MODAL ───────────────────────────────────────────────────────────────
const textModal  = document.getElementById('textModal');
const textInput  = document.getElementById('textInput');

function openTextModal() {
  textModal.classList.add('is-open');
  setTimeout(function () { textInput.focus(); }, 100);
}

document.getElementById('textBtn').addEventListener('click', openTextModal);

function closeModal() {
  textModal.classList.remove('is-open');
  textInput.value = '';
}

function confirmText() {
  const text = textInput.value.trim();
  if (!text) return;
  const itext = new fabric.IText(text, {
    fontSize: Math.round(CANVAS_W * 0.06),
    fill: '#191c1e',
    fontFamily: 'Inter, sans-serif',
    originX: 'center',
    originY: 'center',
    left: CANVAS_W / 2,
    top:  CANVAS_H / 2,
  });
  addToCanvas(itext);
  closeModal();
}

document.getElementById('textConfirm').addEventListener('click', confirmText);
document.getElementById('textCancel').addEventListener('click', closeModal);
textInput.addEventListener('keydown', function (e) {
  if (e.key === 'Enter') confirmText();
  if (e.key === 'Escape') closeModal();
});

// Close modal if clicking outside
textModal.addEventListener('click', function (e) {
  if (e.target === textModal) closeModal();
});

// ─── DELETE SELECTED ──────────────────────────────────────────────────────────
function deleteSelected() {
  const obj = canvas.getActiveObject();
  if (!obj || !obj.selectable) return;
  const idx = history.indexOf(obj);
  if (idx !== -1) history.splice(idx, 1);
  canvas.remove(obj);
  canvas.discardActiveObject();
  canvas.renderAll();
}

document.getElementById('deleteBtn').addEventListener('click', deleteSelected);

document.addEventListener('keydown', function (e) {
  const tag = document.activeElement.tagName;
  if (tag === 'INPUT' || tag === 'TEXTAREA') return;
  if (e.key === 'Delete' || e.key === 'Backspace') deleteSelected();
});

// ─── KEEP OBJECTS IN BOUNDS ───────────────────────────────────────────────────
canvas.on('object:moving', function (e) {
  const obj = e.target;
  const w = obj.getScaledWidth();
  const h = obj.getScaledHeight();
  obj.left = Math.max(0, Math.min(obj.left, CANVAS_W - w));
  obj.top  = Math.max(0, Math.min(obj.top,  CANVAS_H - h));
});

// ─── ZOOM ─────────────────────────────────────────────────────────────────────
function updateZoomIndicator() {
  const z         = canvas.getZoom();
  const indicator = document.getElementById('zoomIndicator');
  const resetBtnD = document.getElementById('resetZoomBtnD');
  if (z > 1.01) {
    indicator.textContent = Math.round(z * 100) + '%';
    indicator.classList.add('is-visible');
    if (resetBtnD) resetBtnD.style.display = 'flex';
  } else {
    indicator.classList.remove('is-visible');
    if (resetBtnD) resetBtnD.style.display = 'none';
  }
}

function resetZoom() {
  canvas.setViewportTransform([1, 0, 0, 1, 0, 0]);
  canvas.renderAll();
  updateZoomIndicator();
}

// Scroll wheel zoom (desktop)
canvas.on('mouse:wheel', function (opt) {
  const delta = opt.e.deltaY;
  let zoom = canvas.getZoom() * (0.999 ** delta);
  zoom = Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, zoom));
  canvas.zoomToPoint(new fabric.Point(opt.e.offsetX, opt.e.offsetY), zoom);
  opt.e.preventDefault();
  opt.e.stopPropagation();
  updateZoomIndicator();
});

// Pinch-to-zoom + two-finger pan (mobile)
let lastPinchDist   = null;
let lastPinchCenter = null;

function getPinchDist(e) {
  const dx = e.touches[0].clientX - e.touches[1].clientX;
  const dy = e.touches[0].clientY - e.touches[1].clientY;
  return Math.hypot(dx, dy);
}

function getPinchCenter(e) {
  const rect = canvas.upperCanvasEl.getBoundingClientRect();
  return {
    x: ((e.touches[0].clientX + e.touches[1].clientX) / 2) - rect.left,
    y: ((e.touches[0].clientY + e.touches[1].clientY) / 2) - rect.top,
  };
}

canvas.upperCanvasEl.addEventListener('touchstart', function (e) {
  if (e.touches.length === 2) {
    lastPinchDist   = getPinchDist(e);
    lastPinchCenter = getPinchCenter(e);
    canvas.discardActiveObject();
  }
}, { passive: true });

canvas.upperCanvasEl.addEventListener('touchmove', function (e) {
  if (e.touches.length !== 2 || lastPinchDist === null) return;
  e.preventDefault();
  const newDist   = getPinchDist(e);
  const newCenter = getPinchCenter(e);
  const zoom = Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, canvas.getZoom() * (newDist / lastPinchDist)));
  canvas.zoomToPoint(new fabric.Point(newCenter.x, newCenter.y), zoom);
  canvas.relativePan(new fabric.Point(newCenter.x - lastPinchCenter.x, newCenter.y - lastPinchCenter.y));
  lastPinchDist   = newDist;
  lastPinchCenter = newCenter;
  updateZoomIndicator();
}, { passive: false });

canvas.upperCanvasEl.addEventListener('touchend', function (e) {
  if (e.touches.length < 2) { lastPinchDist = null; lastPinchCenter = null; }
});

// ─── DOWNLOAD ─────────────────────────────────────────────────────────────────
function downloadDesign() {
  canvas.discardActiveObject();
  canvas.renderAll();

  const dlBtns = [document.getElementById('downloadBtn'), document.getElementById('downloadBtnD')];
  dlBtns.forEach(function (b) { if (b) { b.disabled = true; b.style.opacity = '0.6'; } });

  // Reset viewport so export is always the full canvas at 100%
  const vpt = canvas.viewportTransform.slice();
  canvas.setViewportTransform([1, 0, 0, 1, 0, 0]);

  try {
    const dataURL = canvas.toDataURL({ format: 'png', multiplier: 2 });
    const a = document.createElement('a');
    a.href = dataURL;
    a.download = 'diseno-bata.png';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
  } catch (err) {
    showToast('No se pudo exportar. Verificá las imágenes usadas.');
  } finally {
    canvas.setViewportTransform(vpt);
    canvas.renderAll();
    dlBtns.forEach(function (b) { if (b) { b.disabled = false; b.style.opacity = ''; } });
  }
}

document.getElementById('downloadBtn').addEventListener('click', downloadDesign);

// ─── WHATSAPP ─────────────────────────────────────────────────────────────────
function sendWhatsApp() {
  downloadDesign();
  const msg = encodeURIComponent('Hola, ya hice mi diseño de bata 🎉');
  window.open('https://wa.me/' + WHATSAPP_NUMBER + '?text=' + msg, '_blank');
}

document.getElementById('whatsappBtn').addEventListener('click', sendWhatsApp);

// ─── CROP ─────────────────────────────────────────────────────────────────────
let activeCropImg = null;
let cropRect      = {};
let cropScale     = 1;
let dragState     = null;

const cropModal  = document.getElementById('cropModal');
const cropCanvas = document.getElementById('cropCanvas');
const cropBtn    = document.getElementById('cropBtn');
const cropBtnD   = document.getElementById('cropBtnD');

function updateCropBtn() {
  const obj = canvas.getActiveObject();
  const isImg = !!(obj && obj.type === 'image');
  cropBtn.classList.toggle('is-visible', isImg);
  cropBtnD.classList.toggle('is-visible', isImg);
}
canvas.on('selection:created', updateCropBtn);
canvas.on('selection:updated', updateCropBtn);
canvas.on('selection:cleared', updateCropBtn);

function openCropModal() {
  const obj = canvas.getActiveObject();
  if (!obj || obj.type !== 'image') return;
  activeCropImg = obj;

  const imgEl = obj._element;
  if (!imgEl.naturalWidth || !imgEl.naturalHeight) {
    showToast('No se puede recortar esta imagen.');
    return;
  }
  const maxW = Math.min(window.innerWidth - 80, 400);
  cropScale = Math.min(maxW / imgEl.naturalWidth, 340 / imgEl.naturalHeight);
  cropCanvas.width  = Math.round(imgEl.naturalWidth  * cropScale);
  cropCanvas.height = Math.round(imgEl.naturalHeight * cropScale);

  cropRect = {
    x: Math.round(cropCanvas.width  * 0.15),
    y: Math.round(cropCanvas.height * 0.15),
    w: Math.round(cropCanvas.width  * 0.70),
    h: Math.round(cropCanvas.height * 0.70),
  };

  drawCrop();
  cropModal.classList.add('is-open');
}

function drawCrop() {
  const ctx = cropCanvas.getContext('2d');
  const imgEl = activeCropImg._element;
  const { x, y, w, h } = cropRect;

  ctx.clearRect(0, 0, cropCanvas.width, cropCanvas.height);
  ctx.drawImage(imgEl, 0, 0, cropCanvas.width, cropCanvas.height);

  // Dark overlay
  ctx.fillStyle = 'rgba(0,0,0,0.55)';
  ctx.fillRect(0, 0, cropCanvas.width, cropCanvas.height);

  // Clear crop area to show original image
  ctx.save();
  ctx.beginPath();
  ctx.rect(x, y, w, h);
  ctx.clip();
  ctx.drawImage(imgEl, 0, 0, cropCanvas.width, cropCanvas.height);
  ctx.restore();

  // Border
  ctx.strokeStyle = '#fff';
  ctx.lineWidth = 2;
  ctx.strokeRect(x, y, w, h);

  // Corner handles
  const hs = 9;
  [[0, 0], [1, 0], [0, 1], [1, 1]].forEach(function ([hx, hy]) {
    ctx.fillStyle = '#fff';
    ctx.fillRect(x + hx * w - hs / 2, y + hy * h - hs / 2, hs, hs);
  });
}

function getCropPos(e) {
  const rect = cropCanvas.getBoundingClientRect();
  const scaleX = cropCanvas.width  / rect.width;
  const scaleY = cropCanvas.height / rect.height;
  const src = e.touches ? e.touches[0] : e;
  return {
    x: (src.clientX - rect.left) * scaleX,
    y: (src.clientY - rect.top)  * scaleY,
  };
}

function getCornerHit(px, py) {
  const { x, y, w, h } = cropRect;
  const HIT = 20;
  const corners = [
    { cx: x,     cy: y,     dx: -1, dy: -1 },
    { cx: x + w, cy: y,     dx:  1, dy: -1 },
    { cx: x,     cy: y + h, dx: -1, dy:  1 },
    { cx: x + w, cy: y + h, dx:  1, dy:  1 },
  ];
  return corners.find(c => Math.abs(px - c.cx) < HIT && Math.abs(py - c.cy) < HIT) || null;
}

cropCanvas.addEventListener('mousedown',  startDrag);
cropCanvas.addEventListener('touchstart', startDrag, { passive: false });

function startDrag(e) {
  e.preventDefault();
  const { x: px, y: py } = getCropPos(e);
  const corner = getCornerHit(px, py);
  if (corner) {
    dragState = { type: 'corner', corner, startX: px, startY: py, rect: { ...cropRect } };
  } else if (px >= cropRect.x && px <= cropRect.x + cropRect.w &&
             py >= cropRect.y && py <= cropRect.y + cropRect.h) {
    dragState = { type: 'move', startX: px, startY: py, rect: { ...cropRect } };
  }
}

document.addEventListener('mousemove',  onDrag);
document.addEventListener('touchmove',  onDrag, { passive: false });

function onDrag(e) {
  if (!dragState) return;
  e.preventDefault();
  const { x: px, y: py } = getCropPos(e);
  const dx = px - dragState.startX;
  const dy = py - dragState.startY;
  const r  = dragState.rect;
  const cw = cropCanvas.width;
  const ch = cropCanvas.height;
  const MIN = 20;

  if (dragState.type === 'move') {
    cropRect.x = Math.max(0, Math.min(r.x + dx, cw - r.w));
    cropRect.y = Math.max(0, Math.min(r.y + dy, ch - r.h));
  } else {
    const c = dragState.corner;
    let nx = r.x, ny = r.y, nw = r.w, nh = r.h;
    if (c.dx > 0) { nw = Math.max(MIN, r.w + dx); } else { nx = Math.min(r.x + r.w - MIN, r.x + dx); nw = r.w - (nx - r.x); }
    if (c.dy > 0) { nh = Math.max(MIN, r.h + dy); } else { ny = Math.min(r.y + r.h - MIN, r.y + dy); nh = r.h - (ny - r.y); }
    const clampedX = Math.max(0, nx);
    const clampedY = Math.max(0, ny);
    cropRect = {
      x: clampedX,
      y: clampedY,
      w: Math.min(nw - (clampedX - nx), cw - clampedX),
      h: Math.min(nh - (clampedY - ny), ch - clampedY),
    };
  }
  drawCrop();
}

document.addEventListener('mouseup',  () => { dragState = null; });
document.addEventListener('touchend', () => { dragState = null; });

function closeCropModal() {
  cropModal.classList.remove('is-open');
  activeCropImg = null;
  dragState = null;
}

function confirmCrop() {
  if (!activeCropImg) return;
  const imgEl = activeCropImg._element;
  const sx = cropRect.x / cropScale;
  const sy = cropRect.y / cropScale;
  const sw = cropRect.w / cropScale;
  const sh = cropRect.h / cropScale;

  const tmp = document.createElement('canvas');
  tmp.width  = Math.round(sw);
  tmp.height = Math.round(sh);
  tmp.getContext('2d').drawImage(imgEl, sx, sy, sw, sh, 0, 0, tmp.width, tmp.height);

  const croppedURL = tmp.toDataURL('image/png');
  const oldLeft  = activeCropImg.left;
  const oldTop   = activeCropImg.top;
  const oldScale = activeCropImg.scaleX;

  const idx = history.indexOf(activeCropImg);
  if (idx !== -1) history.splice(idx, 1);
  canvas.remove(activeCropImg);

  fabric.Image.fromURL(croppedURL, function (newImg) {
    newImg.scale(oldScale);
    newImg.set({ left: oldLeft, top: oldTop });
    addToCanvas(newImg);
  });

  closeCropModal();
}

cropBtn.addEventListener('click', openCropModal);
document.getElementById('cropConfirm').addEventListener('click', confirmCrop);
document.getElementById('cropCancel').addEventListener('click', closeCropModal);
cropModal.addEventListener('click', function (e) { if (e.target === cropModal) closeCropModal(); });

// ─── DESKTOP BUTTON WIRING ────────────────────────────────────────────────────
function wireDesktop(id, fn) {
  const el = document.getElementById(id);
  if (el) el.addEventListener('click', fn);
}
wireDesktop('uploadBtnD',   () => imageUploadEl.click());
wireDesktop('cropBtnD',     openCropModal);
wireDesktop('textBtnD',     openTextModal);
wireDesktop('undoBtnD',     doUndo);
wireDesktop('redoBtnD',     doRedo);
wireDesktop('deleteBtnD',   deleteSelected);
wireDesktop('downloadBtnD',  downloadDesign);
wireDesktop('whatsappBtnD',  sendWhatsApp);
wireDesktop('resetZoomBtnD', resetZoom);
document.getElementById('zoomIndicator').addEventListener('click', resetZoom);
