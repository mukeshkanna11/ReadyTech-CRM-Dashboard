export const INTEGRATION_LAUNCHER_PATHS = [
  "/integrations/meta",
  "/integrations/whatsapp",
  "/integrations/instagram",
  "/integrations/email",
  "/integrations/shopify",
];

export const isIntegrationLauncherPath = (pathname) =>
  INTEGRATION_LAUNCHER_PATHS.includes(pathname);
