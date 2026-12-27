import { Component } from 'react';
import Button from '../components/Button.jsx';
import Notice from '../components/Notice.jsx';
import Workspace from '../components/Workspace.jsx';
import { isAllSaved } from '../lib/savedWork.js';

const AGAIN = "This part didn't load. Refresh the page to try again.";

// In the place of a page that didn't load, with the sidebar. hadWork: the visitor was
// working on this page. Then it says that the work is saved, but only when it is.
export function NotLoaded({ hadWork = false }) {
  const isSaved = hadWork && isAllSaved();
  return (
    <Workspace
      notice={
        <Notice message={isSaved ? `Your work is saved. ${AGAIN}` : AGAIN}>
          <Button variant="quiet" onClick={() => window.location.reload()}>
            Refresh the page
          </Button>
        </Notice>
      }
    />
  );
}

// Around a page, so that a fault in it is not a white page.
export class Boundary extends Component {
  state = { hasFailed: false };

  static getDerivedStateFromError() {
    return { hasFailed: true };
  }

  render() {
    return this.state.hasFailed ? (
      <NotLoaded hadWork={this.props.hasWork} />
    ) : (
      this.props.children
    );
  }
}
