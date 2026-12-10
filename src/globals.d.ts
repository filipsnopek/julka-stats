interface AppConfig { apiUrl?: string; clientId?: string }
interface GoogleCredentialResponse { credential: string }
interface Window {
  APP_CONFIG?: AppConfig;
  _rz?: number;
  google?: {
    accounts: {
      id: {
        initialize(o: { client_id: string; callback: (r: GoogleCredentialResponse) => void; auto_select?: boolean; use_fedcm_for_prompt?: boolean }): void;
        renderButton(el: HTMLElement, o: Record<string, unknown>): void;
      };
    };
  };
}
declare const google: NonNullable<Window['google']>;
