import { TranslationProvider } from "./contexts/TranslationContext";
import App from "./App.tsx";

/** The full website, as opposed to the phone app in ./app. */
export default function WebApp() {
  return <TranslationProvider><App /></TranslationProvider>;
}
