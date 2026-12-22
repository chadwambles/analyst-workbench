import { useLocation, useNavigate } from 'react-router';

// The same width as in Workspace.module.css.
const ONE_COLUMN = '(max-width: 699.98px)';

// Whether the editor covers the list under 700px. The browser remembers it
// with the page, so the back button returns to the list and a refresh keeps
// the editor open. Wider screens show both, so nothing is added to go back to.
export function useEditorScreen() {
  const { state } = useLocation();
  const navigate = useNavigate();
  const editor = state?.editor;

  return {
    editorOpen: Boolean(editor),

    openEditor() {
      if (editor) return;
      const added = window.matchMedia(ONE_COLUMN).matches;
      navigate('.', {
        replace: !added,
        state: { editor: added ? 'added' : 'replaced' },
      });
    },

    closeEditor() {
      if (editor === 'added') navigate(-1);
      if (editor === 'replaced') navigate('.', { replace: true });
    },
  };
}
