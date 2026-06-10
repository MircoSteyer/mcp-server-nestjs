import { Provider } from '@nestjs/common';
import { CatalogService } from '@nestjs-mcp/domain';

/**
 * Expose the framework-agnostic domain service as a Nest provider. The class
 * itself is the DI token, so anything in the app can just inject CatalogService.
 * In a real app this factory is where you'd wire a repository / DB connection.
 */
export const catalogProvider: Provider = {
  provide: CatalogService,
  useFactory: () => new CatalogService(),
};
