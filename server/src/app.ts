import cookieParser from 'cookie-parser';
import cors from 'cors';
import express from 'express';
import fs from 'fs';
import mongoSanitize from 'express-mongo-sanitize';
import helmet from 'helmet';
import path from 'path';
import pinoHttp from 'pino-http';
import { env } from './config/env';
import { errorHandler, notFoundHandler } from './middleware/error';
import { globalRateLimiter } from './middleware/rateLimit';
import adminRoutes from './routes/admin';
import authRoutes from './routes/auth';
import branchRoutes from './routes/branches';
import cartRoutes from './routes/cart';
import catalogRoutes from './routes/catalog';
import orderRoutes from './routes/orders';
import paymentRoutes from './routes/payments';
import { readProductImage } from './services/storageService';
import { logger } from './utils/logger';

export function createApp() {
  const app = express();

  app.set('trust proxy', 1);

  app.use(
    helmet({
      crossOriginResourcePolicy: { policy: 'cross-origin' },
      contentSecurityPolicy: {
        directives: {
          defaultSrc: ["'self'"],
          scriptSrc: ["'self'"],
          styleSrc: ["'self'", 'https:', "'unsafe-inline'"],
          fontSrc: ["'self'", 'https:', 'data:'],
          imgSrc: ["'self'", 'data:', 'blob:'],
          connectSrc: ["'self'", `http://localhost:${env.PORT}`, 'http://localhost:5173'],
          upgradeInsecureRequests: env.NODE_ENV === 'production' ? [] : null
        }
      }
    })
  );

  const allowedOrigins = new Set(
    [
      ...env.CLIENT_URL.split(',').map((o) => o.trim()),
      `http://localhost:${env.PORT}`,
      `http://127.0.0.1:${env.PORT}`,
      ...(env.NODE_ENV !== 'production'
        ? ['http://localhost:5173', 'http://127.0.0.1:5173']
        : [])
    ].filter(Boolean)
  );
  app.use(
    cors({
      origin: (origin, callback) => {
        if (!origin || allowedOrigins.has(origin)) {
          callback(null, true);
        } else {
          callback(null, false);
        }
      },
      credentials: true
    })
  );

  if (env.NODE_ENV !== 'test') {
    app.use(pinoHttp({ logger }));
  }

  app.use(globalRateLimiter);
  app.use(express.json({ limit: '100kb' }));
  app.use(express.urlencoded({ extended: true, limit: '100kb' }));
  app.use(cookieParser());
  app.use(mongoSanitize());

  app.get('/api/v1/health', (_req, res) => {
    res.json({ data: { status: 'ok', time: new Date().toISOString() } });
  });

  // Public product images only (proofs are strictly private in /admin/payment-proofs/:id/image)
  app.get('/api/v1/uploads/products/:filename', async (req, res, next) => {
    try {
      const buffer = await readProductImage(req.params.filename);
      res.setHeader('Content-Type', 'image/webp');
      res.setHeader('Cache-Control', 'public, max-age=604800');
      res.send(buffer);
    } catch (err) {
      next(err);
    }
  });

  app.use('/api/v1/auth', authRoutes);
  app.use('/api/v1', catalogRoutes);
  app.use('/api/v1/branches', branchRoutes);
  app.use('/api/v1/cart', cartRoutes);
  app.use('/api/v1/orders', orderRoutes);
  app.use('/api/v1', paymentRoutes);
  app.use('/api/v1/admin', adminRoutes);

  // Serve built client bundle for non-API routes when available
  const clientDistDir = path.resolve(__dirname, '..', '..', 'client', 'dist');
  const clientIndexHtml = path.join(clientDistDir, 'index.html');
  if (fs.existsSync(clientIndexHtml)) {
    app.use(express.static(clientDistDir));
    app.get('*', (req, res, next) => {
      if (req.path.startsWith('/api/')) return next();
      res.sendFile(clientIndexHtml);
    });
  } else {
    app.get('/', (_req, res) => {
      res.json({
        data: {
          service: 'MSD Bakes and Sweets API',
          status: 'running',
          storefrontUrl: env.CLIENT_URL,
          health: '/api/v1/health'
        }
      });
    });
  }

  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}
