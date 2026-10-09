// Reading a file the dashboard owns (accounts.json, passkeys.json). A broken one is reported as
// APP_DATA_FILE_INVALID and never treated as empty: "empty" would be saved back over it and lose
// every account or passkey it still holds.
import { DomainError } from '../../domain/shared/domain-error.ts';
import { InvalidJsonFileError, readJsonIfExists } from './json-file.ts';

/** Parsed content, undefined when missing; APP_DATA_FILE_INVALID when unparsable. */
export function readAppDataFile(file: string): unknown {
  try {
    return readJsonIfExists(file);
  } catch (err) {
    if (err instanceof InvalidJsonFileError) throw new DomainError('APP_DATA_FILE_INVALID', { file }, { cause: err });
    throw err;
  }
}
