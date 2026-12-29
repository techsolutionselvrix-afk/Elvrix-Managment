export function DataTable<T>({
  rows,
  columns,
  rowKey,
}: {
  rows: T[];
  columns: { label: string; render: (row: T) => React.ReactNode }[];
  rowKey: (row: T) => string;
}) {
  return (
    <table className="w-full text-left max-sm:block">
      <thead className="max-sm:sr-only text-quiet">
        <tr>
          {columns.map((c) => (
            <th className="py-3 font-medium" key={c.label}>
              {c.label}
            </th>
          ))}
        </tr>
      </thead>
      <tbody className="max-sm:grid max-sm:gap-3">
        {rows.map((row, i) => (
          <tr
            key={rowKey(row)}
            className="row-enter border-t border-raised max-sm:block max-sm:border max-sm:rounded-control max-sm:px-3"
            style={
              i < 8
                ? { animation: "reveal .2s ease " + i * 30 + "ms backwards" }
                : undefined
            }
          >
            {columns.map((c) => (
              <td
                key={c.label}
                className="py-3 max-sm:flex max-sm:justify-between gap-2 items-center"
              >
                <span aria-hidden className="sm:hidden text-quiet">
                  {c.label}
                </span>
                {c.render(row)}
              </td>
            ))}
          </tr>
        ))}
      </tbody>
    </table>
  );
}
