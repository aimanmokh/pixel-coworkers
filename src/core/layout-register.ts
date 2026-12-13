import { setLayoutValidator } from './configs';
import { readLayout, validateLayout } from './layout-file';

/**
 * Import for its effect: teaches the config store what a valid layout document is. Both the
 * server (config-api, used by the CLI and the editor extension) and the page import it.
 */
setLayoutValidator(validateLayout, readLayout);
