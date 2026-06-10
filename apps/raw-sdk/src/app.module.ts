import { Module } from '@nestjs/common';
import { AppController } from './app.controller.js';
import { catalogProvider } from './catalog/catalog.provider.js';
import { McpController } from './mcp/mcp.controller.js';
import { McpService } from './mcp/mcp.service.js';

@Module({
  controllers: [AppController, McpController],
  providers: [catalogProvider, McpService],
})
export class AppModule {}
