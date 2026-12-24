import { type ChannelCapability, type Result } from '../../domain/models';
import { type CapabilityProvider } from '../../domain/repositories';

/**
 * Reports actual runtime capabilities truthfully: all live monitoring is
 * unavailable in this frontend-only demo.
 */
export class DemoCapabilityProvider implements CapabilityProvider {
  async getCapabilities(): Promise<Result<readonly ChannelCapability[]>> {
    return {
      ok: true,
      data: [
        {
          channel: 'sms',
          role: 'core',
          actualCapability: 'unavailable_in_demo',
          simulatedPermission: 'not_set',
          userPaused: false,
          summary: 'Explains short synthetic SMS previews only.',
          limitation:
            'No READ_SMS or RECEIVE_SMS permission is requested. Real SMS messages are never read or deleted.',
        },
        {
          channel: 'email',
          role: 'secondary',
          actualCapability: 'unavailable_in_demo',
          simulatedPermission: 'not_set',
          userPaused: false,
          summary: 'Shows secondary synthetic email preview summaries.',
          limitation:
            'No mail account, inbox access or header authentication server is connected.',
        },
        {
          channel: 'call',
          role: 'conditional',
          actualCapability: 'conditional_unavailable',
          simulatedPermission: 'not_set',
          userPaused: false,
          summary: 'Displays reserved demo call metadata only (no audio or transcripts).',
          limitation:
            'No READ_CALL_LOG or READ_CONTACTS permission is requested. Caller identity is never claimed from metadata alone.',
        },
      ],
    };
  }
}
