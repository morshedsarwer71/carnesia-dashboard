using System.Net;
using System.Text.Json;

namespace Carnesia
{
    // Handlers live in their own service scope, so the layout listens here instead of the handler using ISnackbar itself.
    public class ApiErrors
    {
        public event Action<string> Refused;
        public void Report(string message) => Refused?.Invoke(message);
    }

    // Tells the user why the API refused to save, change or delete something.
    public class ApiErrorHandler : DelegatingHandler
    {
        private readonly ApiErrors _errors;
        public ApiErrorHandler(ApiErrors errors) => _errors = errors;

        protected override async Task<HttpResponseMessage> SendAsync(HttpRequestMessage request, CancellationToken cancellationToken)
        {
            var saving = request.Method != HttpMethod.Get;
            HttpResponseMessage response;
            try
            {
                response = await base.SendAsync(request, cancellationToken);
            }
            catch (HttpRequestException) when (saving)
            {
                _errors.Report("The server could not be reached. Nothing was saved.");
                throw;
            }

            // Some addresses that change something use GET, so a refusal with a reason is shown for those too.
            if (!response.IsSuccessStatusCode && (saving || response.StatusCode == HttpStatusCode.BadRequest))
            {
                // The page still reads the body itself.
                await response.Content.LoadIntoBufferAsync();
                var message = Explain(response.StatusCode, await response.Content.ReadAsStringAsync(cancellationToken));
                if (message != null) _errors.Report(message);
            }
            return response;
        }

        // null: there is nothing to add to the message of the page.
        public static string Explain(HttpStatusCode status, string body)
        {
            if (status == HttpStatusCode.Unauthorized) return "Your session has ended. Please sign in again.";
            if (status == HttpStatusCode.Forbidden) return "Your role is not allowed to do this.";
            if ((int)status >= 500) return "The server had an error. Nothing was saved.";

            body = (body ?? "").Trim();
            if (body.StartsWith("{") || body.StartsWith("\""))
            {
                try
                {
                    using var json = JsonDocument.Parse(body);
                    var root = json.RootElement;
                    if (root.ValueKind == JsonValueKind.String) body = root.GetString();
                    else if (root.TryGetProperty("errors", out var errors) && errors.ValueKind == JsonValueKind.Object)
                    {
                        var fields = errors.EnumerateObject().Select(x => x.Name.Split('.').Last().TrimStart('$')).Where(x => x != "").Distinct().ToList();
                        return fields.Count == 0 ? null : "Please check: " + string.Join(", ", fields);
                    }
                    else if (root.TryGetProperty("message", out var text) && text.ValueKind == JsonValueKind.String) body = text.GetString();
                    else return null;
                }
                catch (JsonException) { return null; }
            }
            // Texts such as "failed" or "Error" say nothing, and long ones are not meant for the user.
            if (!body.Contains(' ') || body.Length > 200 || body.Contains("inner exception")) return null;
            return body;
        }
    }
}
