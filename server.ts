import 'dotenv/config';
import express from 'express';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const PORT = Number(process.env.PORT || 3000);
const isProduction = process.env.NODE_ENV === 'production';

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '1mb' }));

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true, service: 'maintenax-api' });
  });

  app.get('/api/notifications/status', (_req, res) => {
    res.json({
      ok: true,
      provider: 'Resend',
      resendConfigured: Boolean(process.env.RESEND_API_KEY),
      fromEmail: process.env.RESEND_FROM_EMAIL || 'notifications@maintenax.africa',
    });
  });

  app.post('/api/notifications/email', async (req, res) => {
    const body = req.body as {
      to?: unknown;
      subject?: unknown;
      html?: unknown;
      fromName?: unknown;
      fromEmail?: unknown;
    };

    const to = typeof body?.to === 'string' ? body.to.trim() : '';
    const subject = typeof body?.subject === 'string' ? body.subject.trim() : '';
    const html = typeof body?.html === 'string' ? body.html : '';
    const fromName =
      typeof body?.fromName === 'string' && body.fromName.trim()
        ? body.fromName.trim().slice(0, 80)
        : 'MaintenaX Notifications';
    const rawFromEmail =
      typeof body?.fromEmail === 'string' && body.fromEmail.includes('@')
        ? body.fromEmail.trim()
        : process.env.RESEND_FROM_EMAIL || 'notifications@maintenax.africa';

    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(to)) {
      res.status(400).json({
        ok: false,
        detail: 'Adresse e-mail destinataire invalide.',
      });
      return;
    }

    if (!subject || subject.length > 200 || !html) {
      res.status(400).json({
        ok: false,
        detail: 'Objet et contenu HTML requis.',
      });
      return;
    }

    const resendApiKey = process.env.RESEND_API_KEY;
    if (!resendApiKey) {
      res.json({
        ok: true,
        mode: 'resend_ready_preview',
        provider: 'Resend',
        detail:
          'RESEND_API_KEY non défini — e-mail prêt pour Resend et enregistré dans le journal.',
      });
      return;
    }

    try {
      const resendRes = await fetch('https://api.resend.com/emails', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${resendApiKey}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          from: `${fromName} <${rawFromEmail}>`,
          to: [to],
          subject,
          html,
        }),
      });

      if (!resendRes.ok) {
        const errPayload = await resendRes.text();
        res.status(502).json({
          ok: false,
          mode: 'resend_ready_preview',
          detail: `Erreur passerelle Resend (${resendRes.status}): ${errPayload.slice(0, 140)}`,
        });
        return;
      }

      const data = (await resendRes.json()) as { id?: string };
      res.json({
        ok: true,
        mode: 'resend_live',
        provider: 'Resend',
        id: data.id,
        detail: `E-mail transmis via Resend (${data.id ?? 'OK'}).`,
      });
    } catch {
      res.status(502).json({
        ok: false,
        mode: 'resend_ready_preview',
        detail: 'Impossible de joindre api.resend.com pour le moment.',
      });
    }
  });

  if (!isProduction) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      const indexHtml = path.join(distDir, 'index.html');
      if (fs.existsSync(indexHtml)) {
        res.sendFile(indexHtml);
      } else {
        res.status(404).send('Build not found.');
      }
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`MaintenaX server listening on port ${PORT}`);
  });
}

startServer();
