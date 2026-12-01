import * as XLSX from 'xlsx';

export type ExcelCell = string | number | Date | null;
export type ExcelSheet = {
  name: string;
  rows: Record<string, ExcelCell>[];
};

export function exportSheetsToExcel(filename: string, sheets: ExcelSheet[]) {
  const wb = XLSX.utils.book_new();
  for (const sheet of sheets) {
    const ws = XLSX.utils.json_to_sheet(sheet.rows, { cellDates: true });
    XLSX.utils.book_append_sheet(wb, ws, sheet.name.slice(0, 31));
  }
  XLSX.writeFile(wb, filename);
}

export function exportRowsToExcel(
  filename: string,
  sheetName: string,
  rows: Record<string, ExcelCell>[],
) {
  exportSheetsToExcel(filename, [{ name: sheetName, rows }]);
}
