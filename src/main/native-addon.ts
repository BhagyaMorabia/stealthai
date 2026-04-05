/**
 * Resolves the overlay native addon path for dev vs packaged builds.
 * Packaged: extraResources copy to resources/native/overlay.node
 */

import { app } from 'electron';
import { join } from 'path';

export function getOverlayAddonPath(): string {
  if (app.isPackaged) {
    return join(process.resourcesPath, 'native', 'overlay.node');
  }
  return join(__dirname, '../../native/build/Release/overlay.node');
}
