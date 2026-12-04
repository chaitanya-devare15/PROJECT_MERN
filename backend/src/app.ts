import fs from 'node:fs';
import path from 'node:path';
import express, { type Express, type Request, type Response } from 'express';
import { createDatabase, type DbClient } from './config/database.js';
import type { AppConfig } from './config/env.js';
import { seedDatabase } from './config/seed.js';
import { LogVerificationDeliveryAdapter } from './integrations/notificationDelivery.js';
import { AdminController } from './controllers/admin.controller.js';
import { AuthController } from './controllers/auth.controller.js';
import { ListingController } from './controllers/listing.controller.js';
import { RequestController } from './controllers/request.controller.js';
import { UserController } from './controllers/user.controller.js';
import { createAuthMiddlewares } from './middlewares/auth.middleware.js';
import {
  createErrorMiddleware,
  notFoundMiddleware,
} from './middlewares/error.middleware.js';
import {
  corsMiddleware,
  requestLoggerMiddleware,
  securityHeadersMiddleware,
} from './middlewares/security.middleware.js';
import { AuditRepository } from './repositories/audit.repository.js';
import { CategoryRepository } from './repositories/category.repository.js';
import { CollegeRepository } from './repositories/college.repository.js';
import { CompletionRepository } from './repositories/completion.repository.js';
import { ListingRepository } from './repositories/listing.repository.js';
import { NotificationRepository } from './repositories/notification.repository.js';
import { ReportRepository } from './repositories/report.repository.js';
import { RequestRepository } from './repositories/request.repository.js';
import { SavedRepository } from './repositories/saved.repository.js';
import { TokenRepository } from './repositories/token.repository.js';
import { UserRepository } from './repositories/user.repository.js';
import { createAdminRouter } from './routes/admin.routes.js';
import { createAuthRouter } from './routes/auth.routes.js';
import { createCategoryRouter } from './routes/category.routes.js';
import { createCollegeRouter } from './routes/college.routes.js';
import { createListingRouter } from './routes/listing.routes.js';
import { createNotificationRouter } from './routes/notification.routes.js';
import { createReportRouter } from './routes/report.routes.js';
import { createRequestRouter } from './routes/request.routes.js';
import { createSavedRouter } from './routes/saved.routes.js';
import { createUploadRouter } from './routes/upload.routes.js';
import { createUserRouter } from './routes/user.routes.js';
import { AdminService } from './services/admin.service.js';
import { AuthService } from './services/auth.service.js';
import { ListingService } from './services/listing.service.js';
import { ReportService } from './services/report.service.js';
import { RequestService } from './services/request.service.js';
import { UserService } from './services/user.service.js';

export interface AppInstance {
  app: Express;
  db: DbClient;
  close: () => void;
}

export function createApp(config: AppConfig): AppInstance {
  const db = createDatabase(config.dbPath);
  if (config.seedDemoData) {
    seedDatabase(db, config.demoPassword);
  }

  fs.mkdirSync(config.uploadDir, { recursive: true });

  // Repositories
  const userRepo = new UserRepository(db);
  const tokenRepo = new TokenRepository(db);
  const collegeRepo = new CollegeRepository(db);
  const categoryRepo = new CategoryRepository(db);
  const listingRepo = new ListingRepository(db);
  const savedRepo = new SavedRepository(db);
  const requestRepo = new RequestRepository(db);
  const completionRepo = new CompletionRepository(db);
  const notificationRepo = new NotificationRepository(db);
  const reportRepo = new ReportRepository(db);
  const auditRepo = new AuditRepository(db);

  // Services
  const deliveryAdapter = new LogVerificationDeliveryAdapter();
  const authService = new AuthService(
    db,
    config,
    userRepo,
    tokenRepo,
    collegeRepo,
    notificationRepo,
    auditRepo,
    deliveryAdapter
  );
  const userService = new UserService(userRepo);
  const listingService = new ListingService(
    db,
    listingRepo,
    categoryRepo,
    userRepo,
    savedRepo,
    requestRepo,
    reportRepo,
    notificationRepo,
    auditRepo
  );
  const requestService = new RequestService(
    db,
    requestRepo,
    listingRepo,
    completionRepo,
    userRepo,
    notificationRepo,
    auditRepo
  );
  const reportService = new ReportService(db, reportRepo, listingRepo, auditRepo);
  const adminService = new AdminService(
    db,
    userRepo,
    listingRepo,
    requestRepo,
    reportRepo,
    categoryRepo,
    completionRepo,
    notificationRepo,
    auditRepo
  );

  // Controllers
  const authController = new AuthController(authService);
  const userController = new UserController(userService);
  const listingController = new ListingController(listingService);
  const requestController = new RequestController(requestService);
  const adminController = new AdminController(adminService);

  // Middlewares
  const {
    optionalAuth,
    requireAuth,
    requireNotSuspended,
    requireVerifiedStudent,
    requireAdmin,
  } = createAuthMiddlewares(config, userRepo, tokenRepo);

  const app = express();
  app.disable('x-powered-by');
  app.use(securityHeadersMiddleware());
  app.use(corsMiddleware(config.corsOrigin));
  app.use(requestLoggerMiddleware());

  // Upload route handles its own raw/json body limits before global json middleware
  app.use(
    '/api/v1/uploads',
    createUploadRouter(config, requireVerifiedStudent)
  );

  app.use(express.json({ limit: '512kb' }));

  // Serve uploaded images safely
  app.use(
    '/uploads',
    (_req, res, next) => {
      res.setHeader('X-Content-Type-Options', 'nosniff');
      res.setHeader('Content-Security-Policy', "default-src 'none'");
      next();
    },
    express.static(config.uploadDir, { fallthrough: false })
  );

  // Health endpoint
  app.get('/api/v1/health', (_req: Request, res: Response) => {
    db.prepare('SELECT 1').get();
    res.status(200).json({
      success: true,
      data: {
        status: 'ok',
        db: 'ok',
        timestamp: new Date().toISOString(),
      },
    });
  });

  // API v1 Routes
  app.use(
    '/api/v1/auth',
    createAuthRouter(authController, requireAuth, requireNotSuspended, config.nodeEnv)
  );
  app.use('/api/v1/colleges', createCollegeRouter(collegeRepo));
  app.use('/api/v1/categories', createCategoryRouter(categoryRepo));
  app.use(
    '/api/v1/users',
    createUserRouter(userController, requireAuth, requireNotSuspended)
  );
  app.use(
    '/api/v1/listings',
    createListingRouter(listingController, optionalAuth, requireVerifiedStudent)
  );
  app.use(
    '/api/v1/saved',
    createSavedRouter(savedRepo, listingRepo, requireAuth, requireVerifiedStudent)
  );
  app.use(
    '/api/v1',
    createRequestRouter(requestController, requireAuth, requireVerifiedStudent, config.nodeEnv)
  );
  app.use(
    '/api/v1/notifications',
    createNotificationRouter(notificationRepo, requireAuth)
  );
  app.use(
    '/api/v1/reports',
    createReportRouter(reportService, requireAuth, requireVerifiedStudent, config.nodeEnv)
  );
  app.use('/api/v1/admin', createAdminRouter(adminController, requireAdmin));

  // Keep API 404s as JSON even when SPA static fallback is active
  app.use('/api', notFoundMiddleware);

  // Optional static serving of built Vite SPA in production
  if (config.serveStatic) {
    const distDir = path.resolve(process.cwd(), 'dist');
    if (fs.existsSync(distDir)) {
      app.use(express.static(distDir));
      app.get('*', (_req, res) => {
        res.sendFile(path.join(distDir, 'index.html'));
      });
    }
  }

  app.use(notFoundMiddleware);
  app.use(createErrorMiddleware(config.nodeEnv));

  return {
    app,
    db,
    close: () => {
      try {
        db.close();
      } catch {
        // Ignore if already closed
      }
    },
  };
}
