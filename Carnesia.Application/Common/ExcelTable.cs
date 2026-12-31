using System.Data;
using Microsoft.AspNetCore.Components.Forms;
using NPOI.XSSF.UserModel;

namespace Carnesia.Application.Common
{
    public static class ExcelTable
    {
        // Reads the first sheet with the names of the first row as columns.
        // An empty cell becomes null and stays in its own column; an empty row is left out.
        public static async Task<DataTable> ReadAsync(IBrowserFile file)
        {
            using var stream = new MemoryStream();
            await using (var upload = file.OpenReadStream(10 * 1024 * 1024))
                await upload.CopyToAsync(stream);
            stream.Position = 0;

            var sheet = new XSSFWorkbook(stream).GetSheetAt(0);
            var table = new DataTable();
            var header = sheet.GetRow(0) ?? throw new InvalidDataException("The first row of the file is empty.");
            var columns = 0;
            for (; columns < header.LastCellNum; columns++)
            {
                var name = header.GetCell(columns)?.ToString()?.Trim();
                if (string.IsNullOrEmpty(name)) break;
                table.Columns.Add(name);
            }

            for (var i = 1; i <= sheet.LastRowNum; i++)
            {
                var row = sheet.GetRow(i);
                if (row == null) continue;
                var values = new object[columns];
                for (var j = 0; j < columns; j++)
                {
                    var text = row.GetCell(j)?.ToString();
                    values[j] = string.IsNullOrWhiteSpace(text) ? null : text;
                }
                if (values.Any(x => x != null)) table.Rows.Add(values);
            }
            return table;
        }
    }
}
