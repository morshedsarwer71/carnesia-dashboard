namespace Carnesia.Application.Common
{
    public static class ApiReply
    {
        // Throws when the API refused the request, so that a page never reports success for something that was not saved.
        public static async Task EnsureSaved(this Task<HttpResponseMessage> request)
        {
            using var response = await request;
            response.EnsureSuccessStatusCode();
        }
    }
}
