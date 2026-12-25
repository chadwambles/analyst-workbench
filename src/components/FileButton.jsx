import { useRef } from 'react';
import { decodeText } from '../lib/import.js';
import Button from './Button.jsx';

async function readFile(file, limit) {
  if (file.size > limit) return { status: 'large' };
  try {
    return { status: 'ok', text: decodeText(await file.arrayBuffer()) };
  } catch {
    return { status: 'failed' };
  }
}

// A button that asks for a file. onRead gets { status, name }: ok (with
// text), large (over limit, in bytes) or failed. name: of the file.
export default function FileButton({
  accept,
  limit = Infinity,
  variant = 'quiet',
  onRead,
  children,
}) {
  const inputRef = useRef(null);

  async function handleChange(event) {
    const input = event.target;
    const [file] = input.files;
    if (!file) return;
    const result = await readFile(file, limit);
    input.value = ''; // So the same file can be chosen again.
    onRead({ ...result, name: file.name });
  }

  return (
    <>
      <Button variant={variant} onClick={() => inputRef.current.click()}>
        {children}
      </Button>
      <input
        ref={inputRef}
        type="file"
        accept={accept}
        hidden
        onChange={handleChange}
      />
    </>
  );
}
