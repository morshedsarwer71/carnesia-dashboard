namespace Carnesia
{
    /// <summary>Pictures are stored with the API. This turns the path from the database into an address.</summary>
    public static class ApiFiles
    {
        public static string BaseUrl { get; set; } = "";

        public static string Url(string? path) => BaseUrl + path?.TrimStart('/');
    }
}
