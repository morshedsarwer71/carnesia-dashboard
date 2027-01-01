using System.Net.Http.Json;
using System.Text.Json;
using Carnesia.Domain.Settings;

namespace Carnesia.Application.Settings
{
    public class BackupService : IBackup
    {
        private const string Address = "v1/admin/backup";
        private readonly HttpClient _httpClient;

        public BackupService(HttpClient httpClient)
        {
            _httpClient = httpClient;
        }

        public async Task<BackupDTO> Get() => (await _httpClient.GetFromJsonAsync<BackupDTO>(Address))!;

        public async Task<string?> Save(BackupFormDTO form) => await Problem(await _httpClient.PutAsJsonAsync(Address, form));

        public async Task<string?> Run() => await Problem(await _httpClient.PostAsync(Address + "/run", null));

        private static async Task<string?> Problem(HttpResponseMessage response)
        {
            using (response)
            {
                if (response.IsSuccessStatusCode) return null;
                try
                {
                    var answer = await response.Content.ReadFromJsonAsync<JsonElement>();
                    return answer.GetProperty("title").GetString() ?? "Something went wrong";
                }
                catch (Exception)
                {
                    return $"Something went wrong ({(int)response.StatusCode})";
                }
            }
        }
    }
}
