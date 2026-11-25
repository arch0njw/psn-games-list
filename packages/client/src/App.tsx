import { Routes, Route } from 'react-router-dom';
import Layout from './components/Layout';
import LibraryView from './features/library/LibraryView';
import ConfigGamesPage from './features/config/ConfigGamesPage';
import ConfigTransactionsPage from './features/config/ConfigTransactionsPage';
import GraveyardPage from './features/graveyard/GraveyardPage';
import ImportHistoryPage from './features/importHistory/ImportHistoryPage';

export default function App() {
  return (
    <Routes>
      <Route element={<Layout />}>
        <Route path="/" element={<LibraryView />} />
        <Route path="/config/games" element={<ConfigGamesPage />} />
        <Route path="/config/transactions" element={<ConfigTransactionsPage />} />
        <Route path="/graveyard" element={<GraveyardPage />} />
        <Route path="/import-history" element={<ImportHistoryPage />} />
      </Route>
    </Routes>
  );
}
