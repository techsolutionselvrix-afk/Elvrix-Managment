export const types = {
  pdf: "application/pdf",
  xls: "application/vnd.ms-excel",
  xlsx: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  csv: "text/csv",
};
export function fileError(files: File[]) {
  if (files.length > 5) return "Attach up to 5 files.";
  for (const file of files) {
    const ext = file.name.match(/\.([^.]+)$/)?.[1].toLowerCase();
    if (!ext || !Object.hasOwn(types, ext))
      return "Choose a PDF, XLS, XLSX or CSV file.";
    if (file.size > 10 * 1024 * 1024)
      return "Each file must be 10 MB or smaller.";
  }
}
