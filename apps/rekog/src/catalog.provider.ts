import { Provider } from '@nestjs/common';
import { CatalogService } from '@nestjs-mcp/domain';

/** Same domain service as the raw-sdk app, wired as a Nest provider. */
export const catalogProvider: Provider = {
  provide: CatalogService,
  useFactory: () => new CatalogService(),
};
