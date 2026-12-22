import { useRef } from 'react';
import Button from './Button.jsx';

// A quiet button that asks for a file. onText gets the text in it, or null if
// the browser could not read it.
export default function FileButton({ accept, onText, children }) {
  const inputRef = useRef(null);

  async function handleChange(event) {
    const input = event.target;
    const [file] = input.files;
    if (!file) return;
    const text = await file.text().catch(() => null);
    input.value = ''; // So the same file can be chosen again.
    onText(text);
  }

  return (
    <>
      <Button variant="quiet" onClick={() => inputRef.current.click()}>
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
