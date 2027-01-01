using Carnesia.Domain.Settings;

namespace Carnesia.Application.Settings
{
    public interface IBackup
    {
        Task<BackupDTO> Get();
        // Return what is wrong, or null when it is saved
        Task<string?> Save(BackupFormDTO form);
        Task<string?> Run();
    }
}
