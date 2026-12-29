// The only file in this folder that differs between this project and the copy inside the Stanford Berkswell site
// (src/flowpulse/app there). Change the others here, then run `npm run copy:site`.
export { PWAInstallPrompt as InstallPrompt } from "@/components/PWAInstallPrompt";
export { PushBridge } from "@/components/notifications/PushBridge";
/** What every address starts with. */
export const BASE: string | undefined = undefined;
/** Shown inside another site, which has its own header. */
export const EMBEDDED: boolean = false;
export const LOGO = "/icons/icon-192.png";
/** Whether this site can send notifications itself. */
export const WEB_PUSH: boolean = true;
/** The page that explains how to put FlowPulse on a device. */
export const INSTALL_PAGE: string | null = "/install";
/** Keeps the surrounding site's address bar in step. There is none here. */
export const HostBridge = () => null;
