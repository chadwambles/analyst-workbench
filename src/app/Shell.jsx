import { Outlet } from 'react-router';
import ToolList from '../components/ToolList.jsx';
import { tools } from '../tools/registry.js';
import Header from './Header.jsx';
import styles from './Shell.module.css';

export default function Shell() {
  return (
    <div className={styles.shell}>
      <Header />
      <div className={styles.columns}>
        <ToolList tools={tools} />
        <Outlet />
      </div>
    </div>
  );
}
