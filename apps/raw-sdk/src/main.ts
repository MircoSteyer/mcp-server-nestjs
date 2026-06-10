import 'reflect-metadata';
import { Logger } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module.js';

const PORT = Number(process.env.PORT ?? 3001);

async function bootstrap() {
  const app = await NestFactory.create(AppModule);
  await app.listen(PORT);
  new Logger('Bootstrap').log(
    `raw-sdk MCP server listening on http://localhost:${PORT}/mcp`,
  );
}

void bootstrap();
