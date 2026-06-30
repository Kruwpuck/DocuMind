import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { TypeOrmModule } from '@nestjs/typeorm';
import { AuthModule } from './auth/auth.module';
import { DocumentsModule } from './documents/documents.module';
import { QaModule } from './qa/qa.module';
import { HealthController } from './health.controller';
import { User } from './auth/user.entity';
import { DocumentEntity } from './documents/document.entity';

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true }),
    TypeOrmModule.forRoot({
      type: 'postgres',
      host: process.env.DB_HOST,
      port: +(process.env.DB_PORT || 5432),
      username: process.env.DB_USER,
      password: process.env.DB_PASS,
      database: process.env.DB_NAME,
      entities: [User, DocumentEntity],
      synchronize: true, // DEV ONLY — production uses migrations
      ssl:
        process.env.DB_SSL === 'true'
          ? {
              rejectUnauthorized: true,
              ca: require('fs').readFileSync('/app/rds-ca-bundle.pem'),
            }
          : false,
    }),
    AuthModule,
    DocumentsModule,
    QaModule,
  ],
  controllers: [HealthController],
})
export class AppModule {}
