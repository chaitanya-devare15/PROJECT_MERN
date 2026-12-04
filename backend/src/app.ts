import fs from 'node:fs';
import path from 'node:path';
import express, { type Express, type Request, type Response } from 'express';
import type { Connection } from 'mongoose';
import { createDatabase } from './config/database.js';
import type { AppConfig } from './config/env.js';
import { seedDatabase } from './config/seed.js';
import { AdminController } from './controllers/admin.controller.js';
import { AuthController } from './controllers/auth.controller.js';
import { ListingController } from './controllers/listing.controller.js';
import { RequestController } from './controllers/request.controller.js';
import { UserController } from './controllers/user.controller.js';
import { LogVerificationDeliveryAdapter } from './integrations/notificationDelivery.js';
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
import type { DbModels } from './models/mongoose.js';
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
import { asyncHandler } from './utils/asyncHandler.js';

export interface AppInstance {
  app: Express;
  connection: Connection;
  models: DbModels;
  close: () => Promise<void>;
}

export async function createApp(config: AppConfig): Promise<AppInstance> {
  const { connection, models } = await createDatabase(config.mongoUri);
  if (config.seedDemoData) {
    await seedDatabase(models, config.demoPassword);
  }

  fs.mkdirSync(config.uploadDir, { recursive: true });

  // Repositories
  const userRepo = new UserRepository(models);
  const tokenRepo = new TokenRepository(models);
  const collegeRepo = new CollegeRepository(models);
  const categoryRepo = new CategoryRepository(models);
  const listingRepo = new ListingRepository(models);
  const savedRepo = new SavedRepository(models);
  const requestRepo = new RequestRepository(models);
  const completionRepo = new CompletionRepository(models);
  const notificationRepo = new NotificationRepository(models);
  const reportRepo = new ReportRepository(models);
  const auditRepo = new AuditRepository(models);

  // Services
  const deliveryAdapter = new LogVerificationDeliveryAdapter();
  const authService = new AuthService(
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
    requestRepo,
    listingRepo,
    completionRepo,
    userRepo,
    notificationRepo,
    auditRepo
  );
  const reportService = new ReportService(reportRepo, listingRepo, auditRepo);
  const adminService = new AdminService(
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

  app.use('/api/v1/uploads', createUploadRouter(config, requireVerifiedStudent));

  app.use(express.json({ limit: '512kb' }));

  app.use(
    '/uploads',
    (_req, res, next) => {
      res.setHeader('X-Content-Type-Options', 'nosniff');
      res.setHeader('Content-Security-Policy', "default-src 'none'");
      next();
    },
    express.static(config.uploadDir, { fallthrough: false })
  );

  app.get(
    '/api/v1/health',
    asyncHandler(async (_req: Request, res: Response) => {
      const dbOk = connection.readyState === 1;
      if (dbOk && connection.db) {
        await connection.db.admin().ping();
      }
      res.status(200).json({
        success: true,
        data: {
          status: 'ok',
          db: dbOk ? 'ok' : 'disconnected',
          timestamp: new Date().toISOString(),
        },
      });
    })
  );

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

  app.use('/api', notFoundMiddleware);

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
    connection,
    models,
    close: async () => {
      await connection.close();
    },
  };
}
