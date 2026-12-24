import {
  type AssessmentRequest,
  type AssessmentResult,
  type Result,
  createAppError,
} from '../../domain/models';
import { type AssessmentProvider } from '../../domain/repositories';

/**
 * Demo-safe implementation of the future remote assessment seam.
 * Always returns `unavailable` without making any network call.
 */
export class UnavailableAssessmentProvider implements AssessmentProvider {
  async assess(_request: AssessmentRequest): Promise<Result<AssessmentResult>> {
    return {
      ok: false,
      error: createAppError(
        'unavailable',
        'Remote assessment checks are off and unavailable in this frontend demo.',
        false,
      ),
    };
  }
}
