import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import { INestApplication } from '@nestjs/common';
import { writeFileSync } from 'fs';

import { setupAdminSwagger } from './admin/admin.swagger';
import { setupHRISSwagger } from './hris/hris.swagger';
import { setupManagerSwagger } from './manager/manager.swagger';
import { setupMasterSwagger } from './mastertable/mastertable.swagger';
import { AdministratorModule } from 'src/modules/administrator/administrator.module';
import { HrisModule } from 'src/modules/hris/hris.module';
import { ManagerModule } from 'src/modules/manager/manager.module';
import { MastertableModule } from 'src/modules/mastertable/mastertable.module';
import { setupUserSwagger } from './user-management/user-management.swagger';

import { AuthModule } from 'src/auth/auth.module';
import { setupEmployeeDashboardSwagger } from './employee-dashboard/employee-dashboard.swagger';
import { EmployeeDashboardModule } from 'src/modules/employee-dashboard/employee-dashboard.module';
import { SmsModule } from 'src/jobs/sms/sms.module';
import { setupSMSSwagger } from './sms/sms.swagger';
import { setupAttachmentUploadSwagger } from './attachment-upload/attachment-upload.swagger';
import { InboxModule } from 'src/modules/manager/inbox/inbox.module';
import { setupInboxSwagger } from './inbox/inbox.swagger';

function setupAppSwagger(app: INestApplication): void {
  // All APIs docs
  // const optionsV1 = new DocumentBuilder()
  //   .setTitle('ABAS v3 API v1')
  //   .setVersion('1.0')
  //   // .addCookieAuth('access-token')
  //   .build();

  // const documentV1 = SwaggerModule.createDocument(app, optionsV1, {
  //   include: [
  //     AdministratorV1Module,
  //     HrV1Module,
  //     ManagerV1Module,
  //     MasterV1Module,
  //   ],
  // });

  const optionsV2 = new DocumentBuilder()
    .setTitle('ABAS v3 API v2')
    .setVersion('1.0')
    .addCookieAuth('accessToken')
    .build();

  const documentV2 = SwaggerModule.createDocument(app, optionsV2, {
    include: [
      AuthModule,
      AdministratorModule,
      HrisModule,
      ManagerModule,
      MastertableModule,
      EmployeeDashboardModule,
      SmsModule,
      InboxModule,
    ],
  });

  // SwaggerModule.setup('docs/v1', app, documentV1);
  SwaggerModule.setup('docs/v2', app, documentV2);

  SwaggerModule.setup('docs', app, documentV2, {
    explorer: true, // enables the top bar
    swaggerOptions: {
      urls: [
        { name: 'v2', url: '/docs/v2-json' },
        // { name: 'v1', url: '/docs/v1-json' },
      ],
      persistAuthorization: true,
      filter: true,
    },
  });

  // writeFileSync(
  //   './API_documentation/swagger-spec-v1.json',
  //   JSON.stringify(documentV1, null, 2),
  // );
  writeFileSync(
    './API_documentation/swagger-spec-v2.json',
    JSON.stringify(documentV2, null, 2),
  );

  // API specific docs
  setupAdminSwagger(app);
  setupHRISSwagger(app);
  setupManagerSwagger(app);
  setupMasterSwagger(app);
  setupUserSwagger(app);
  setupEmployeeDashboardSwagger(app);
  setupSMSSwagger(app);
  setupAttachmentUploadSwagger(app);
  setupInboxSwagger(app);
}

export { setupAppSwagger };
