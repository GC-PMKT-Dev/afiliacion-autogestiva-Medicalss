// ─── Card de cotización (PNG) para el Cober Flow ─────────────────────────────
//
// Genera un HTML con la cotización y saca screenshot con Puppeteer. Formato
// vertical 1080×1920 (9:16, ocupa todo el alto del teléfono) a 2x de densidad
// → PNG nítido de 2160×3840. Se guarda en backend/uploads/whatsapp/plan-cards/
// y se sirve como estático en /api/uploads/whatsapp/... (Twilio necesita URL
// pública en mediaUrl, no acepta buffers).

const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

// Lienzo del render (CSS px). El deviceScaleFactor lo multiplica en el output.
const CARD_W = 1080;
const CARD_H = 1920;
const SCALE = Number(process.env.COBER_FLOW_CARD_SCALE || 2);

function formatMoney(value) {
  return new Intl.NumberFormat('es-AR', {
    style: 'currency',
    currency: 'ARS',
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  })
    .format(Math.round(Number(value || 0)))
    .replace(/ /g, ' ');
}

function escapeHtml(value) {
  return String(value ?? '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#039;');
}

function renderBonificacionesRows(bonificaciones) {
  if (!bonificaciones || bonificaciones.length === 0) {
    return `
      <div class="empty-discount-box">
        <div class="empty-discount-title">Precio final sin bonificaciones adicionales</div>
        <div class="empty-discount-text">Podés mejorar tu cuota activando medios de pago con descuento.</div>
      </div>`;
  }
  return bonificaciones
    .map(
      (bono) => `
        <div class="bonus-row">
          <div class="bonus-left">
            <span class="bonus-icon">%</span>
            <div>
              <div class="bonus-title">${escapeHtml(bono.descripcion)}</div>
              <div class="bonus-subtitle">Bonificación del ${escapeHtml(bono.porcentaje)}%</div>
            </div>
          </div>
          <div class="bonus-amount">-${formatMoney(bono.monto)}</div>
        </div>`
    )
    .join('');
}

function renderPlanCardHtml({ plan, tipo = 'INDIVIDUAL', categoria, precioFinal, valorLista, aportes, bonificaciones = [] }) {
  const totalBonificaciones = bonificaciones.reduce((acc, b) => acc + Number(b.monto || 0), 0);
  const ahorroTotal = Number(aportes || 0) + totalBonificaciones;
  const bonificacionesHtml = renderBonificacionesRows(bonificaciones);

  return `<!DOCTYPE html>
<html lang="es">
<head>
<meta charset="UTF-8" />
<style>
  * { box-sizing: border-box; margin: 0; padding: 0; }
  html, body { background: #ffffff; font-family: Arial, Helvetica, sans-serif; -webkit-font-smoothing: antialiased; }
  .plan-card {
    width: ${CARD_W}px; height: ${CARD_H}px; overflow: hidden;
    display: flex; flex-direction: column;
    background:
      radial-gradient(circle at 110% -5%, rgba(206,74,136,0.16), transparent 42%),
      linear-gradient(180deg, #ffffff 0%, #fdf3f8 100%);
    color: #1c1520;
  }

  /* ── Banda superior ── */
  .top-band {
    position: relative; overflow: hidden;
    flex: 0 0 auto;
    padding: 90px 76px 80px;
    background: linear-gradient(150deg, #ce4a88 0%, #8e2458 100%);
    color: #ffffff;
  }
  .top-band::after {
    content: ""; position: absolute; width: 620px; height: 620px;
    right: -260px; top: -300px; border-radius: 50%;
    background: rgba(255,255,255,0.10);
  }
  .badge {
    display: inline-flex; align-items: center; gap: 14px;
    padding: 16px 26px; border-radius: 999px;
    background: rgba(255,255,255,0.18);
    font-size: 22px; font-weight: 800; letter-spacing: 2.4px; text-transform: uppercase;
    margin-bottom: 44px;
  }
  .badge-dot { width: 14px; height: 14px; border-radius: 50%; background: #fff; box-shadow: 0 0 0 8px rgba(255,255,255,0.18); }
  .plan-title { font-size: 104px; line-height: 1; font-weight: 900; letter-spacing: -3px; }
  .plan-type { margin-top: 22px; font-size: 26px; font-weight: 800; letter-spacing: 5px; opacity: 0.9; text-transform: uppercase; }
  .price-wrap { margin-top: 56px; }
  .price-label { font-size: 24px; font-weight: 900; letter-spacing: 3px; text-transform: uppercase; opacity: 0.8; }
  .price { margin-top: 12px; font-size: 118px; line-height: 1.05; font-weight: 900; letter-spacing: -4px; }
  .per-month { margin-top: 14px; font-size: 27px; font-weight: 700; opacity: 0.85; }

  /* ── Cuerpo ── */
  .body { flex: 1 1 auto; min-height: 0; overflow: hidden; display: flex; flex-direction: column; padding: 52px 76px 0; }
  .summary-box { display: grid; grid-template-columns: 1fr 1fr; gap: 24px; margin-bottom: 40px; }
  .summary-item {
    border-radius: 30px; padding: 32px 34px;
    background: #ffffff; border: 2px solid rgba(206,74,136,0.14);
    box-shadow: 0 14px 36px rgba(142,36,88,0.08);
  }
  .summary-label { font-size: 21px; font-weight: 800; color: #7a6470; letter-spacing: 1px; text-transform: uppercase; margin-bottom: 12px; }
  .summary-value { font-size: 40px; font-weight: 900; color: #3e3040; letter-spacing: -1px; }
  .summary-value.highlight { color: #ce4a88; }

  .section-title { font-size: 28px; font-weight: 900; color: #3e3040; letter-spacing: -0.4px; margin-bottom: 20px; }
  .detail-list { display: flex; flex-direction: column; gap: 16px; margin-bottom: 40px; }
  .detail-row {
    display: flex; justify-content: space-between; align-items: center;
    padding: 28px 36px; border-radius: 26px;
    background: rgba(255,255,255,0.75); border: 2px solid rgba(28,21,32,0.06);
  }
  .detail-label { font-size: 27px; font-weight: 700; color: #76617b; }
  .detail-value { font-size: 28px; font-weight: 900; color: #3e3040; }
  .detail-value.negative { color: #d9304f; }

  .bonus-list { display: flex; flex-direction: column; gap: 16px; }
  .bonus-row {
    display: flex; justify-content: space-between; align-items: center; gap: 24px;
    padding: 30px 36px; border-radius: 30px;
    background: linear-gradient(135deg, rgba(206,74,136,0.12), rgba(206,74,136,0.04));
    border: 2px solid rgba(206,74,136,0.18);
  }
  .bonus-left { display: flex; align-items: center; gap: 22px; }
  .bonus-icon {
    width: 66px; height: 66px; border-radius: 50%; flex: 0 0 auto;
    display: inline-flex; align-items: center; justify-content: center;
    background: #ce4a88; color: #fff; font-size: 32px; font-weight: 900;
  }
  .bonus-title { font-size: 26px; font-weight: 900; color: #3e3040; line-height: 1.2; }
  .bonus-subtitle { margin-top: 6px; font-size: 22px; font-weight: 700; color: #8a6d91; }
  .bonus-amount { font-size: 30px; font-weight: 900; color: #ce4a88; white-space: nowrap; }

  .empty-discount-box { padding: 34px; border-radius: 30px; background: rgba(206,74,136,0.08); border: 3px dashed rgba(206,74,136,0.32); }
  .empty-discount-title { font-size: 27px; font-weight: 900; color: #3e3040; margin-bottom: 8px; }
  .empty-discount-text { font-size: 23px; font-weight: 700; color: #7a6470; line-height: 1.35; }

  .spacer { flex: 1 1 auto; min-height: 24px; }

  /* ── Cierre ── */
  .final-strip {
    flex: 0 0 auto;
    margin: 24px 72px 36px;
    padding: 44px 52px; border-radius: 40px;
    background: #1c1520; color: #ffffff;
    display: flex; justify-content: space-between; align-items: center; gap: 28px;
  }
  .final-strip-label { font-size: 22px; font-weight: 800; letter-spacing: 2px; text-transform: uppercase; opacity: 0.75; }
  .final-strip-title { margin-top: 8px; font-size: 31px; font-weight: 900; letter-spacing: -0.4px; }
  .final-strip-price { font-size: 60px; font-weight: 900; letter-spacing: -2px; white-space: nowrap; }
  .footer { flex: 0 0 auto; padding: 0 76px 56px; text-align: center; }
  .commercial-note { font-size: 20px; font-weight: 700; color: #8a6d91; line-height: 1.4; }
  .brand { margin-top: 18px; font-size: 28px; font-weight: 900; letter-spacing: 4px; color: #ce4a88; text-transform: uppercase; }
</style>
</head>
<body>
  <div class="plan-card" id="plan-card">
    <div class="top-band">
      <div class="badge"><span class="badge-dot"></span>Cotización especial</div>
      <div class="plan-title">${escapeHtml(plan)}</div>
      <div class="plan-type">${escapeHtml([tipo, categoria].filter(Boolean).join(' · '))}</div>
      <div class="price-wrap">
        <div class="price-label">Tu cuota final por mes</div>
        <div class="price">${formatMoney(precioFinal)}</div>
        <div class="per-month">valor mensual estimado</div>
      </div>
    </div>

    <div class="body">
      <div class="summary-box">
        <div class="summary-item">
          <div class="summary-label">Valor de lista</div>
          <div class="summary-value">${formatMoney(valorLista)}</div>
        </div>
        <div class="summary-item">
          <div class="summary-label">Ahorro aplicado</div>
          <div class="summary-value highlight">${formatMoney(ahorroTotal)}</div>
        </div>
      </div>

      <div class="section-title">Detalle de tu cotización</div>
      <div class="detail-list">
        <div class="detail-row">
          <span class="detail-label">Valor de lista</span>
          <span class="detail-value">${formatMoney(valorLista)}</span>
        </div>
        <div class="detail-row">
          <span class="detail-label">Aportes Titular/Cónyuge</span>
          <span class="detail-value negative">-${formatMoney(aportes)}</span>
        </div>
      </div>

      <div class="section-title">Beneficios aplicados</div>
      <div class="bonus-list">${bonificacionesHtml}</div>

      <div class="spacer"></div>
    </div>

    <div class="final-strip">
      <div>
        <div class="final-strip-label">Tu precio final</div>
        <div class="final-strip-title">Plan ${escapeHtml(plan)} listo para avanzar</div>
      </div>
      <div class="final-strip-price">${formatMoney(precioFinal)}</div>
    </div>

    <div class="footer">
      <div class="commercial-note">Cotización estimativa, sujeta a validación de datos y a las condiciones comerciales vigentes.</div>
      <div class="brand">Medical's</div>
    </div>
  </div>
</body>
</html>`;
}

const OUTPUT_DIR = path.resolve(__dirname, '../../uploads/whatsapp/plan-cards');

function publicBaseUrl() {
  return (process.env.BASE_URL || `http://localhost:${process.env.PORT || 4007}`).replace(/\/+$/, '');
}

/**
 * Renderiza la card y devuelve su URL pública. Nunca se llama en el camino
 * crítico sin try/catch: si Puppeteer falla, el caller manda texto plano.
 */
async function generarImagenCotizacion(telefono, cardData) {
  // eslint-disable-next-line global-require
  const puppeteer = require('puppeteer');
  const html = renderPlanCardHtml(cardData);

  const launchOpts = {
    headless: 'new',
    args: [
      '--no-sandbox',
      '--disable-setuid-sandbox',
      '--disable-dev-shm-usage',
      '--disable-gpu',
      '--no-first-run',
      '--no-zygote',
      '--font-render-hinting=none',
    ],
    timeout: 30_000,
  };
  if (process.env.PUPPETEER_EXECUTABLE_PATH) {
    launchOpts.executablePath = process.env.PUPPETEER_EXECUTABLE_PATH;
  }

  const browser = await puppeteer.launch(launchOpts);
  try {
    const page = await browser.newPage();
    // Alto de teléfono + densidad 2x → imagen nítida de 2160×3840.
    await page.setViewport({ width: CARD_W, height: CARD_H, deviceScaleFactor: SCALE });
    await page.setContent(html, { waitUntil: 'load', timeout: 15_000 });

    fs.mkdirSync(OUTPUT_DIR, { recursive: true });
    const filename = `plan-${String(telefono).replace(/[^0-9]/g, '')}-${Date.now()}-${crypto
      .randomBytes(3)
      .toString('hex')}.png`;
    const filePath = path.join(OUTPUT_DIR, filename);

    // Clip fijo al lienzo completo: siempre 1080×1920 (× SCALE en el output),
    // independiente de cuánto contenido tenga la card.
    await page.screenshot({
      path: filePath,
      type: 'png',
      clip: { x: 0, y: 0, width: CARD_W, height: CARD_H },
    });

    return `${publicBaseUrl()}/api/uploads/whatsapp/plan-cards/${filename}`;
  } finally {
    await browser.close();
  }
}

function getPlanCardsDir() {
  return OUTPUT_DIR;
}

module.exports = { renderPlanCardHtml, generarImagenCotizacion, getPlanCardsDir, OUTPUT_DIR };
