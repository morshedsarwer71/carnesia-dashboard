namespace Carnesia.Domain.Settings
{
    // What the page sends. The two keys stay as they are on the server when they are null.
    public class BackupFormDTO
    {
        public string place { get; set; } = "none";
        public string? folder { get; set; }
        public string? serverHost { get; set; }
        public int serverPort { get; set; } = 22;
        public string? serverUser { get; set; }
        public string? serviceAddress { get; set; }
        public string? bucket { get; set; }
        public string? region { get; set; }
        public bool bucketInPath { get; set; } = true;
        public string? accessKey { get; set; }
        public string? secretKey { get; set; }
        public List<string> times { get; set; } = new();
        public int keepDays { get; set; } = 30;
        public string? telegramToken { get; set; }
        public string? telegramChatId { get; set; }
        public string? heartbeatUrl { get; set; }
    }

    public class BackupDTO : BackupFormDTO
    {
        public bool hasSecretKey { get; set; }
        public bool hasTelegramToken { get; set; }
        public BackupStateDTO state { get; set; } = new();
    }

    public class BackupStateDTO
    {
        public bool scriptRuns { get; set; }
        public bool waiting { get; set; }
        public bool runWaiting { get; set; }
        public string? applyError { get; set; }
        public string? warning { get; set; }
        public string? publicKey { get; set; }
        public DateTime? lastBackupAt { get; set; }
        public string? backupError { get; set; }
        public DateTime? lastCheckAt { get; set; }
        public string? checkError { get; set; }
        public DateTime? lastTestAt { get; set; }
        public string? testError { get; set; }
    }
}
