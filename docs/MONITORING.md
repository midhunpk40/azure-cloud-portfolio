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
- **Root cause of the 2 failures:** Two isolated **HTTP 499** (client-cancelled) responses recorded on **December 1**.
- **7-day investigation:** Across the 7-day window, there was **one HTTP 499 each** for `track` and `publicContent`.
- **Dependency health:** **No correlated dependency failures** (Azure Cosmos DB, Azure Blob Storage, and Microsoft Entra JWKS calls showed zero correlated failures).

### Interpretation
HTTP 499 indicates the client browser closed the HTTP connection before the server finished sending the response (for example, quick page navigation or tab close). Because there are no correlated dependency failures or 5xx server exceptions, backend health is normal.

## 3. Recommended Operational Checks

- Review `portfolio-exception-alert` notifications if any 5xx spikes occur.
- Use Application Insights **Transaction Search** filtered by `resultCode == 499` vs `resultCode >= 500` to distinguish client-side cancellations from actual backend errors.
