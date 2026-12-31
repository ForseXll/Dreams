import type { paths } from './generated/openapi';
import { apiClient } from './client';

type Authorization = paths['/api/uploads/authorize']['post']['responses'][200]['content']['application/json'];
type Completed = paths['/api/uploads/complete']['post']['responses'][200]['content']['application/json'];

export async function uploadCatalogImage(file: File): Promise<Completed> {
  const auth = await apiClient.post<Authorization>('/api/uploads/authorize', {
    size: file.size, contentType: file.type,
  });
  if (!auth) throw new Error('Unable to authorize upload');
  if (!auth.uploadUrl || !auth.uploadId) throw new Error('Missing upload destination');
  const response = await fetch(auth.uploadUrl, {
    method: 'PUT', body: file, headers: { 'Content-Type': file.type },
    credentials: 'omit', redirect: 'error', referrerPolicy: 'no-referrer',
  });
  if (!response.ok) throw new Error('Image upload failed. Please try again.');
  const completed = await apiClient.post<Completed>('/api/uploads/complete', { uploadId: auth.uploadId });
  if (!completed) throw new Error('Could not verify the uploaded image');
  return completed;
}
