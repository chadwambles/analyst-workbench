import { Route, Routes } from 'react-router';
import HomePage from './HomePage.jsx';
import NotFoundPage from './NotFoundPage.jsx';

export default function App() {
  return (
    <Routes>
      <Route path="/" element={<HomePage />} />
      <Route path="*" element={<NotFoundPage />} />
    </Routes>
  );
}
