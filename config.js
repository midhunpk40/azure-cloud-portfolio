// Azure Functions API
const PROD_API_BASE =
  "https://portfolio-visitor-api-midhun-exend4hwerexe2cd.centralindia-01.azurewebsites.net";
const IS_LOCAL_HOST = ["localhost", "127.0.0.1"].includes(
  window.location.hostname
);

window.APP_CONFIG = {
  API_BASE: PROD_API_BASE,
  CMS_API_BASE: IS_LOCAL_HOST ? "http://localhost:7073" : PROD_API_BASE
};
