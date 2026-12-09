import { requireNativeModule } from 'expo';

type WebHostModule = {
  /** Démarre (ou relance après suspension) le serveur local et renvoie le port d'écoute. */
  start(preferredPort: number): Promise<number>;
  isRunning(): boolean;
  stop(): void;
};

export default requireNativeModule<WebHostModule>('WebHost');
