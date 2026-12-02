# Monitoring & Observability

## 1. Telemetry & Alerting Resources

Defined in `infra/main.bicep` (resource group `azurefinalprojectRG`):

- **Application Insights:** `portfolio-visitor-api-midhun` (`Microsoft.Insights/components@2020-02-02`), wired via `APPLICATIONINSIGHTS_CONNECTION_STRING` with adaptive sampling enabled in `backend/host.json`.
- **Action Groups:**
  - `Application Insights Smart Detection`
  - `portfolio-alerts`
- **Metric Alerts:**
  - `portfolio-alerts` (failed requests alert)
  - `portfolio-exception-alert` (unhandled exceptions alert)

## 2. Verified Application Insights Findings

Based on the production Application Insights telemetry review:

- **24-hour request volume:** **133 requests** in the last 24 hours.
- **24-hour failure count:** **2 failures** (~**1.5%** failure rate).
- **Failed request details:** Two isolated **HTTP 499** responses recorded on **December 1**.
- **7-day investigation:** Across the 7-day window, there was **one HTTP 499 each** for `track` and `publicContent`.
- **Dependency health:** **No correlated dependency failures** were observed (Azure Cosmos DB, Azure Blob Storage, and Microsoft Entra JWKS calls showed zero correlated failures).

### Interpretation
HTTP 499 typically indicates the client closed the connection before the server completed its response (for example, quick page navigation, tab closure, or request cancellation). While client-side cancellation is a plausible explanation, the underlying client-side cause cannot be proven from server-side telemetry alone. Because no correlated dependency failures or 5xx server exceptions were observed, backend service health appears normal.

## 3. Recommended Operational Checks

- Review `portfolio-exception-alert` notifications if any 5xx spikes occur.
- Use Application Insights **Transaction Search** filtered by `resultCode == 499` vs `resultCode >= 500` to distinguish client-side cancellations from actual backend errors.
