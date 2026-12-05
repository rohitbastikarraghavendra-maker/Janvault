/** Downloads text as a .txt file named after the request. */
export function downloadText(fileName: string, text: string): void {
  const blob = new Blob([text], { type: 'text/plain;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = fileName;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

export function appealFileName(request: { id: number; registrationNumber?: string }): string {
  const slug = (request.registrationNumber ?? `request-${request.id}`).replace(/\//g, '-');
  return `first-appeal-${slug}.txt`;
}
