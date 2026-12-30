import { useRef } from 'react';
import { decodeFile } from '../lib/readFile.js';
import Button from './Button.jsx';

// A button that asks for a file. onRead gets { status, name }: ok (with
// text), large (over limit, in bytes) or failed. name: of the file. read: how it is
// read, such as readBytes for a file that isn't text.
export default function FileButton({
  accept,
  limit = Infinity,
  variant = 'quiet',
  read = decodeFile,
  onRead,
  children,
}) {
  const inputRef = useRef(null);

  async function handleChange(event) {
    const input = event.target;
    const [file] = input.files;
    if (!file) return;
    const result = await read(file, limit);
    input.value = ''; // So the same file can be chosen again.
    onRead(result);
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
