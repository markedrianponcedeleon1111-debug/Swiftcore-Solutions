import { useEffect, useState } from 'react';
import Button from '@/components/Button';
import Pagination from '@/components/Pagination';
import { Spinner } from '@/components/Loading';
import { apiRequest, API_URL } from '@/lib/api';
import { useToast } from '@/lib/toastContext';

const LIMIT = 15;

function formatFileSize(bytes) {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export default function AdminFiles() {
  const { showToast } = useToast();
  const [files, setFiles] = useState(null);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [busyId, setBusyId] = useState(null);

  function load() {
    apiRequest(`/admin/files?page=${page}&limit=${LIMIT}`)
      .then((data) => {
        setFiles(data.files);
        setTotal(data.total);
      })
      .catch((err) => showToast(err.message, 'error'));
  }

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [page]);

  async function handleDelete(file) {
    if (!confirm(`Delete "${file.file_name}"? This cannot be undone.`)) return;
    setBusyId(file.id);
    try {
      await apiRequest(`/admin/files/${file.id}`, { method: 'DELETE' });
      load();
      showToast('File deleted.', 'success');
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setBusyId(null);
    }
  }

  return (
    <div>
      <div className="bg-white rounded-xl border border-gray-100 shadow-sm overflow-hidden">
        {files === null ? (
          <div className="flex justify-center py-16">
            <Spinner />
          </div>
        ) : files.length === 0 ? (
          <p className="text-center text-sm text-gray-400 py-16">No files found.</p>
        ) : (
          <table className="w-full text-sm">
            <thead>
              <tr className="text-left text-xs text-gray-400 border-b border-gray-100">
                <th className="px-4 py-3 font-medium">File</th>
                <th className="px-4 py-3 font-medium">Category</th>
                <th className="px-4 py-3 font-medium">Size</th>
                <th className="px-4 py-3 font-medium hidden sm:table-cell">Uploaded by</th>
                <th className="px-4 py-3 font-medium hidden sm:table-cell">Date</th>
                <th className="px-4 py-3 font-medium text-right">Actions</th>
              </tr>
            </thead>
            <tbody>
              {files.map((f) => (
                <tr key={f.id} className="border-b border-gray-50 last:border-0">
                  <td className="px-4 py-3 text-gray-700 max-w-[180px] truncate">{f.file_name}</td>
                  <td className="px-4 py-3">
                    <span className="text-xs font-semibold uppercase text-gray-400">{f.file_category}</span>
                  </td>
                  <td className="px-4 py-3 text-gray-500">{formatFileSize(f.file_size)}</td>
                  <td className="px-4 py-3 text-gray-500 hidden sm:table-cell">{f.uploader_name}</td>
                  <td className="px-4 py-3 text-gray-500 hidden sm:table-cell">
                    {new Date(f.created_at).toLocaleDateString()}
                  </td>
                  <td className="px-4 py-3">
                    <div className="flex items-center justify-end gap-2">
                      <a
                        href={`${API_URL}/files/${f.id}/download`}
                        target="_blank"
                        rel="noreferrer"
                        className="text-xs text-brand hover:underline"
                      >
                        View
                      </a>
                      <Button size="sm" variant="danger" loading={busyId === f.id} onClick={() => handleDelete(f)}>
                        Delete
                      </Button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
      <Pagination page={page} totalPages={Math.ceil(total / LIMIT) || 1} onChange={setPage} />
    </div>
  );
}
