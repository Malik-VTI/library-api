import { ClassSerializerInterceptor, ValidationPipe } from '@nestjs/common';
import { HttpAdapterHost, NestFactory, Reflector } from '@nestjs/core';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import { AppModule } from './app.module';
import { PrismaClientExceptionFilter } from './prisma-client-exception/prisma-client-exception.filter';
import { dynatraceIsActive } from './dynatrace/dynatrace.sdk';

async function bootstrap() {
  // Initialize Dynatrace SDK early so it can emit helpful warnings if it's not ACTIVE.
  // (This does not require OneAgent to be present; it becomes a no-op in that case.)
  dynatraceIsActive();

  const app = await NestFactory.create(AppModule);

  // Swagger API
  const config = new DocumentBuilder()
    .setTitle('Library API')
    .setDescription('The Library API documentation')
    .setVersion('1.0')
    .addBearerAuth()
    .build();
  const document = SwaggerModule.createDocument(app, config);
  SwaggerModule.setup('api', app, document);

  // Validation
  app.useGlobalPipes(new ValidationPipe());

  // Prisma Error Exception
  const { httpAdapter } = app.get(HttpAdapterHost);
  app.useGlobalFilters(new PrismaClientExceptionFilter(httpAdapter));

  // Serializer
  app.useGlobalInterceptors(new ClassSerializerInterceptor(app.get(Reflector)));
  await app.listen(3000);
}
bootstrap();
