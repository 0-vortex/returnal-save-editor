import { bytes } from '~/lib/format'
import { FILE_ROLE, type LoadedFile } from '~/lib/save/files'
import { saveClassName } from '~/lib/save/names'

export function FilesTable({ files }: { files: LoadedFile[] }) {
  return (
    <table className="stack files">
      <thead>
        <tr>
          <th>File</th>
          <th>Holds</th>
          <th>Size</th>
          <th>Save class</th>
          <th>Rewrites byte for byte</th>
          <th>Schema</th>
        </tr>
      </thead>
      <tbody>
        {files.map((f) => (
          <tr key={f.name}>
            <td>
              <code>{f.name}</code>
            </td>
            <td>{FILE_ROLE[f.name]}</td>
            <td>{bytes(f.bytes.length)}</td>
            <td>{f.save ? saveClassName(f.save).split('.').pop() : '–'}</td>
            <td className={f.roundTrip ? 'ok' : f.repaired.length && !f.error ? '' : 'bad'}>
              {f.error ??
                (f.roundTrip
                  ? 'yes'
                  : f.repaired.length
                    ? `no, it was edited by hand. Writing fixes: ${f.repaired.join('; ')}`
                    : 'no')}
            </td>
            <td>
              {f.issues.length ? (
                <details>
                  <summary>{f.issues.length} unknown to the schema</summary>
                  <ul className="small">
                    {f.issues.slice(0, 50).map((i) => (
                      <li key={i}>{i}</li>
                    ))}
                  </ul>
                </details>
              ) : f.save ? (
                'every field known'
              ) : (
                '–'
              )}
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  )
}
