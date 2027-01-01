# Carnesia dashboard

Blazor WebAssembly (.NET 6) dashboard for the retail suite. The API is in `carnesia-api`.

The new panel that replaces it module by module is in [`admin`](admin/README.md) (Angular).

## Settings

`Carnesia/wwwroot/appsettings.json` holds:

| Setting | Meaning |
|---|---|
| `ApiUrl` | Address of the API, without `api/` at the end |
| `SyncfusionLicenseKey` | Key for the Syncfusion components. Without it they show a licence notice |

Put the values for one machine in `appsettings.Development.json` (local) or `appsettings.Production.json` (server)
in the same folder. Git ignores both.

The browser downloads everything in this project, so a password must never be put here. Whatever needs a
password, such as sending SMS, belongs in the API.

## Run

```
dotnet run --project Carnesia
```
