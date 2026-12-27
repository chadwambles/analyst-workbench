import { useLocation, useNavigate } from 'react-router';
import { isPhoneNow } from './useIsPhone.js';

// As lib/useEditorScreen.js, and it keeps what is after the ? in the address:
// on a phone the item covers the list, and the phone's own back button returns.
export function useEditorPlace() {
  const { state, search } = useLocation();
  const navigate = useNavigate();
  const editor = state?.editor;
  const here = { pathname: '.', search };
  return {
    isEditorOpen: Boolean(editor),
    openEditor() {
      if (editor) return;
      const added = isPhoneNow();
      navigate(here, {
        replace: !added,
        state: { editor: added ? 'added' : 'replaced' },
      });
    },
    closeEditor() {
      if (editor === 'added') navigate(-1);
      if (editor === 'replaced') navigate(here, { replace: true });
    },
  };
}
